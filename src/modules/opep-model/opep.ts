/**
 * OPEP plant-pathogen impact model, ported from the reference Excel workbook.
 *
 * Deterministic part  = `Impact Potential` column H + `Result - *` sheets.
 * Uncertainty part    = `unc1.1` (label → confidence, alternates) and
 *                       `unc2.1` (5,000-iteration Monte Carlo).
 *
 * The goal is to reproduce the workbook, not to improve it. Known workbook
 * quirks are reproduced and listed in MC_QUIRKS so the UI can disclose them.
 */
import {
  CATEGORY_NAMES,
  COEFFICIENT,
  CONFIDENCE,
  D6_ENVIRONMENTAL,
  ITERATIONS,
  MAX_UNIFORM,
  PEST_DAMAGE,
  RESEARCH_MGMT,
  RM3_MC_TABLE,
  SCORED_QUESTIONS,
  SCORING,
  US_CONDITIONS,
  ZETA1,
  ZETA2,
  type UncertaintyLabel,
} from './tables';

export interface QuestionInput {
  answer: string | null;
  uncertainty: UncertaintyLabel | null;
  altI: string | null;
  altII: string | null;
}

export type ModelInputs = Record<string, QuestionInput>;

export interface ModelOptions {
  /** Summary 1b: "Is this organism primarily a pest of environmental hosts?" = yes */
  environmentalPest?: boolean;
  iterations?: number;
  seed?: number;
  /**
   * Reproduce the workbook's Monte Carlo exactly, including the RM3 point-table
   * error (unc2.1!BI scores RM3 with the D9a table). Default false: RM3 is
   * scored with its own table, as approved by the project lead on 2026-12-08.
   */
  workbookCompat?: boolean;
}

/** Differences between this port and the workbook, shown in the app. */
export const MODEL_NOTES = [
  {
    kind: 'fixed',
    text: 'RM3 (CABI datasheet): the workbook Monte Carlo (unc2.1, column BI) scores RM3 with the D9a point table (a=12, b=2, c=0). This app uses the RM3 table (a=4, b=0, c=−8), as approved on 2026-12-08. The deterministic score and probabilities are unaffected; only simulation percentiles and the 95% CI change.',
  },
  {
    kind: 'kept',
    text: 'D6: inside the Monte Carlo the workbook always uses the standard D6 point table, even when Summary 1b marks the pest as environmental. Kept as in the workbook.',
  },
  {
    kind: 'kept',
    text: 'Confidence is set to 0 for D3/RM2 when the answer is N/A, for D9a when the answer equals Alternate II, and for D9b/D9c when the answer equals Alternate I. Kept as in the workbook.',
  },
  {
    kind: 'blocked',
    text: "Uncertainty 'max' on a multiple-choice question is only valid with answer '?' (the workbook Monte Carlo returns #N/A otherwise). The app flags this and blocks approval.",
  },
] as const;

// ---------------------------------------------------------------- helpers

export function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

export function probabilities(riskScore: number) {
  const low = sigmoid(ZETA1 - riskScore);
  const lowOrMod = sigmoid(ZETA2 - riskScore);
  return { low, moderate: lowOrMod - low, high: 1 - lowOrMod };
}

export type Category = keyof typeof CATEGORY_NAMES;

export function category(p: { low: number; moderate: number; high: number }): Category {
  if (p.high > Math.max(p.low, p.moderate)) return 'high';
  if (p.low > Math.max(p.moderate, p.high)) return 'low';
  return 'moderate';
}

/** Excel PERCENTILE / PERCENTILE.INC on a sorted array. */
export function percentileInc(sorted: number[], k: number): number {
  const n = sorted.length;
  const h = (n - 1) * k;
  const lo = Math.floor(h);
  const hi = Math.min(lo + 1, n - 1);
  return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
}

/** Small seeded PRNG so Monte Carlo runs are reproducible. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- deterministic

export function questionScore(id: string, answer: string | null, opts: ModelOptions = {}): number | null {
  if (answer == null) return null;
  const table = id === 'D6' && opts.environmentalPest ? D6_ENVIRONMENTAL : SCORING[id];
  const v = table?.[answer];
  return v === undefined ? null : v;
}

/** unc1.1 row 2 cells: confidence actually used for each question, including workbook special cases. */
export function confidenceUsed(id: string, q: QuestionInput): number | null {
  if (!q.uncertainty) return null;
  const base = CONFIDENCE[q.uncertainty];
  if ((id === 'D3' || id === 'RM2') && q.answer === 'na') return 0;
  if (id === 'D9a' && q.answer === q.altII) return 0;
  if ((id === 'D9b' || id === 'D9c') && q.answer === q.altI) return 0;
  return base;
}

export function assessmentUncertaintyName(meanConfidence: number): string {
  if (meanConfidence <= 0.5) return 'Max';
  if (meanConfidence <= 0.75) return 'High';
  if (meanConfidence <= 0.9) return 'Moderate';
  if (meanConfidence <= 0.99) return 'Low';
  return 'Negligible';
}

// ---------------------------------------------------------------- Monte Carlo sampling

const BINARY_OTHER: Record<string, [string, string]> = {
  '?': ['no', 'yes'],
  no: ['yes', 'yes'],
  yes: ['no', 'no'],
};

const RM3_CYCLE: Record<string, [string, string]> = { a: ['b', 'c'], b: ['c', 'a'], c: ['a', 'b'] };

function d5MaxOptions(ans: string | null): string[] {
  const d22 = ans === 'a' ? 'b' : 'a';
  const d23 = ans === 'b' || ans === 'a' ? 'c' : 'b';
  const d24 = ans === 'c' || ans === 'a' || ans === 'b' ? 'd' : 'c';
  const d25 = ans === 'd' || ans === 'a' || ans === 'b' || ans === 'c' ? 'e' : 'd';
  const d26 = ans === '?' ? 'e' : '?';
  return [d22, d23, d24, d25, d26];
}

export interface SampleResult {
  answer: string | null;
  /** true when the workbook itself would produce #N/A for this draw */
  workbookError?: boolean;
}

/** One draw of a question's answer, mirroring the formulas in unc2.1 row 11. */
export function sampleAnswer(id: string, q: QuestionInput, r: number): SampleResult {
  const p = confidenceUsed(id, q) ?? 0;
  const ans = q.answer;

  if (id === 'D1' || id === 'D8' || id === 'RM4' || id === 'US1') {
    const o = BINARY_OTHER[ans ?? ''] ?? [null, null];
    if (p === 0.5) return { answer: r < 0.5 ? o[0] : o[1] };
    return { answer: r < p ? ans : o[0] };
  }
  if (id === 'D3' || id === 'RM2') {
    const o = BINARY_OTHER[ans ?? ''] ?? [null, null];
    if (p === 0.5) return { answer: r < 0.5 ? o[0] : o[1] };
    if (p === 0) return { answer: 'na' };
    return { answer: r < p ? ans : o[0] };
  }
  if (id === 'RM3') {
    const o = RM3_CYCLE[ans ?? ''] ?? [null, null];
    if (r < p) return { answer: ans };
    return { answer: r < p + 0.5 * (1 - p) ? o[0] : o[1] };
  }
  if (p === 0.5) {
    if (id === 'D5') {
      const opts = d5MaxOptions(ans);
      return { answer: opts[Math.min(4, Math.floor(r * 5))] };
    }
    const opts = MAX_UNIFORM[id];
    if (opts && ans === '?') return { answer: opts[Math.min(opts.length - 1, Math.floor(r * opts.length))] };
    // Workbook returns "NA" here and the iteration errors; fall through to the normal split.
    const res = splitDraw(q, p, r);
    return { ...res, workbookError: true };
  }
  return splitDraw(q, p, r);
}

function splitDraw(q: QuestionInput, p: number, r: number): SampleResult {
  if (r < p) return { answer: q.answer };
  if (r < p + (2 * (1 - p)) / 3) return { answer: q.altI };
  return { answer: q.altII };
}

function mcScore(id: string, answer: string | null, compat: boolean): number {
  if (answer == null) return 0;
  if (id === 'RM3' && compat) return RM3_MC_TABLE[answer] ?? 0;
  return SCORING[id]?.[answer] ?? 0; // D6: standard table in MC (workbook behaviour)
}

// ---------------------------------------------------------------- full run

export interface QuestionResult {
  id: string;
  score: number | null;
  confidence: number | null;
}

export interface ScenarioResult {
  label: 'US mitigation' | 'Unmitigated';
  pestDamage: number;
  researchManagement: number;
  rawScoreSum: number;
  usConditions: number | null;
  riskScore: number;
  logit1: number;
  logit2: number;
  probs: { low: number; moderate: number; high: number };
  category: Category;
  categoryName: string;
  overallUncertainty: number;
  assessmentUncertainty: string;
  simulation: {
    meanSum: number;
    max: number;
    min: number;
    median: number;
    sd: number;
    meanRisk: number;
    percentiles: { p: number; value: number }[];
    riskScores: number[];
  };
  highProbCI?: { low: number; high: number };
}

export interface ModelResult {
  questions: QuestionResult[];
  missing: string[];
  warnings: string[];
  mitigated: ScenarioResult;
  unmitigated: ScenarioResult;
}

const PCTS = [0.005, 0.025, 0.05, 0.25, 0.5, 0.75, 0.95, 0.975, 0.995];

export function runModel(inputs: ModelInputs, opts: ModelOptions = {}): ModelResult {
  const iterations = opts.iterations ?? ITERATIONS;
  const rand = mulberry32(opts.seed ?? 20260820);
  const missing: string[] = [];
  const warnings = new Set<string>();

  const questions: QuestionResult[] = SCORED_QUESTIONS.map((id) => {
    const q = inputs[id];
    const score = q ? questionScore(id, q.answer, opts) : null;
    if (score == null || !q?.uncertainty) missing.push(id);
    return { id, score, confidence: q ? confidenceUsed(id, q) : null };
  });
  const byId = Object.fromEntries(questions.map((q) => [q.id, q]));
  const sum = (ids: string[]) => ids.reduce((s, id) => s + (byId[id].score ?? 0), 0);

  const pestDamage = sum(PEST_DAMAGE);
  const researchManagement = sum(RESEARCH_MGMT);
  const rawScoreSum = pestDamage + researchManagement;
  const usConditions = sum(US_CONDITIONS);

  // Monte Carlo
  const mitSums: number[] = [];
  const unmitSums: number[] = [];
  for (let i = 0; i < iterations; i++) {
    let s16 = 0;
    let s3 = 0;
    for (const id of SCORED_QUESTIONS) {
      const q = inputs[id];
      if (!q) continue;
      const draw = sampleAnswer(id, q, rand());
      if (draw.workbookError) warnings.add(`${id}: 'max' uncertainty with an answer other than '?' (Excel Monte Carlo would return #N/A).`);
      const v = mcScore(id, draw.answer, !!opts.workbookCompat);
      if (US_CONDITIONS.includes(id)) s3 += v;
      else s16 += v;
    }
    unmitSums.push(s16);
    mitSums.push(s16 + s3);
  }

  const conf = (ids: string[]) => ids.reduce((s, id) => s + (byId[id].confidence ?? 0), 0) / ids.length;

  const scenario = (
    label: ScenarioResult['label'],
    total: number,
    sums: number[],
    confIds: string[],
    us: number | null,
  ): ScenarioResult => {
    const riskScore = total * COEFFICIENT;
    const probs = probabilities(riskScore);
    const cat = category(probs);
    const risks = sums.map((s) => s * COEFFICIENT);
    const sorted = [...risks].sort((a, b) => a - b);
    const meanRisk = risks.reduce((a, b) => a + b, 0) / risks.length;
    const sd = Math.sqrt(risks.reduce((a, b) => a + (b - meanRisk) ** 2, 0) / risks.length);
    const meanConf = conf(confIds);
    return {
      label,
      pestDamage,
      researchManagement,
      rawScoreSum,
      usConditions: us,
      riskScore,
      logit1: ZETA1 - riskScore,
      logit2: ZETA2 - riskScore,
      probs,
      category: cat,
      categoryName: CATEGORY_NAMES[cat],
      overallUncertainty: 1 - meanConf,
      assessmentUncertainty: assessmentUncertaintyName(meanConf),
      simulation: {
        meanSum: sums.reduce((a, b) => a + b, 0) / sums.length,
        max: sorted[sorted.length - 1],
        min: sorted[0],
        median: percentileInc(sorted, 0.5),
        sd,
        meanRisk,
        percentiles: PCTS.map((p) => ({ p, value: percentileInc(sorted, p) })),
        riskScores: risks,
      },
    };
  };

  const mitigated = scenario('US mitigation', rawScoreSum + usConditions, mitSums, SCORED_QUESTIONS, usConditions);
  const lo = percentileInc([...mitigated.simulation.riskScores].sort((a, b) => a - b), 0.025);
  const hi = percentileInc([...mitigated.simulation.riskScores].sort((a, b) => a - b), 0.975);
  mitigated.highProbCI = { low: probabilities(lo).high, high: probabilities(hi).high };

  const unmitigated = scenario('Unmitigated', rawScoreSum, unmitSums, [...PEST_DAMAGE, ...RESEARCH_MGMT], null);

  return { questions, missing, warnings: [...warnings], mitigated, unmitigated };
}

// ---------------------------------------------------------------- validation

export interface InputIssue {
  id: string;
  message: string;
}

/** Problems that would make the workbook model fail or that the app does not allow. */
export function validateInputs(inputs: ModelInputs): InputIssue[] {
  const issues: InputIssue[] = [];
  for (const id of SCORED_QUESTIONS) {
    const q = inputs[id];
    if (!q || q.answer == null) {
      issues.push({ id, message: 'No answer.' });
      continue;
    }
    if (SCORING[id][q.answer] === undefined) issues.push({ id, message: `"${q.answer}" is not a valid answer for ${id}.` });
    if (!q.uncertainty) issues.push({ id, message: 'No uncertainty label.' });
    if (q.uncertainty === 'max' && MAX_UNIFORM[id] && q.answer !== '?')
      issues.push({ id, message: "Uncertainty 'max' is only valid with answer '?' for this question (the Excel model returns #N/A)." });
    if (MAX_UNIFORM[id] && q.uncertainty !== 'max' && (!q.altI || !q.altII))
      issues.push({ id, message: 'Alternate Choice I and II are required.' });
  }
  return issues;
}
