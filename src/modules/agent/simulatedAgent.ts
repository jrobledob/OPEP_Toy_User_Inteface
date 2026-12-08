/**
 * SIMULATED AGENT — stands in for the live agent so the full workflow can be
 * tried. It calls no model. It is deterministic (seeded per question) and
 * built from the cleared Dickeya assessment:
 *   - explanations reuse the cleared evidence text;
 *   - citations are the references cited in that text (evidence/linking.ts);
 *   - the spread of answers and labels across runs is SYNTHETIC: it widens
 *     with the analyst's recorded uncertainty.
 * The UI labels everything it produces as simulated.
 */
import { FIXED_ALTERNATES, type Question } from '../../data/assessment';
import { linkCitations } from '../evidence/linking';
import { mulberry32 } from '../opep-model/opep';
import type { UncertaintyLabel } from '../opep-model/tables';
import type { AgentQuestionInput, AgentRun, AssessmentAgent } from './types';

/** Synthetic label mix for each cleared label (shares). */
const LABEL_MIX: Record<UncertaintyLabel, [UncertaintyLabel, number][]> = {
  negl: [['negl', 0.8], ['low', 0.2]],
  low: [['low', 0.6], ['negl', 0.2], ['mod', 0.2]],
  mod: [['mod', 0.6], ['low', 0.2], ['high', 0.2]],
  high: [['high', 0.5], ['mod', 0.3], ['max', 0.2]],
  max: [['max', 0.6], ['high', 0.4]],
};

/** Synthetic share of runs giving the cleared answer. */
const ANSWER_SHARE: Record<UncertaintyLabel, number> = { negl: 1, low: 1, mod: 0.9, high: 0.7, max: 0.5 };

function hash(s: string) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Spread `n` items over weighted values with largest-remainder rounding. */
function allocate<T>(mix: [T, number][], n: number): T[] {
  const raw = mix.map(([v, w]) => ({ v, exact: w * n, k: Math.floor(w * n) }));
  let left = n - raw.reduce((s, r) => s + r.k, 0);
  [...raw].sort((a, b) => b.exact - b.k - (a.exact - a.k)).forEach((r) => {
    if (left > 0) {
      r.k++;
      left--;
    }
  });
  return raw.flatMap((r) => Array<T>(r.k).fill(r.v));
}

function otherAnswer(q: Question): string {
  const a = q.cleared.answer;
  if (q.cleared.altI && q.cleared.altI !== a && q.cleared.altI !== 'na') return q.cleared.altI;
  if (a === 'yes') return 'no';
  if (a === 'no') return 'yes';
  return '?';
}

const cache = new Map<string, { answers: string[]; labels: UncertaintyLabel[] }>();

function plan(q: Question, n: number) {
  const key = `${q.id}:${n}`;
  if (!cache.has(key)) {
    const rand = mulberry32(hash(q.id));
    const cleared = (q.cleared.uncertainty ?? 'mod') as UncertaintyLabel;
    const labels = shuffle(allocate(LABEL_MIX[cleared], n), rand);
    const share = ANSWER_SHARE[cleared];
    const answers = shuffle(allocate([[q.cleared.answer ?? '?', share], [otherAnswer(q), 1 - share]], n), rand);
    cache.set(key, { answers, labels });
  }
  return cache.get(key)!;
}

export const simulatedAgent: AssessmentAgent = {
  name: 'Simulated agent',
  provenance: {
    mode: 'simulated',
    agent: 'simulatedAgent',
    model: 'none (no model called)',
    note: 'Explanations and citations are seeded from the cleared Dickeya assessment. The spread across runs is synthetic.',
  },
  run(input: AgentQuestionInput, i: number, n: number): AgentRun {
    const q = input.question;
    const { answers, labels } = plan(q, n);
    const answer = answers[i];
    const agrees = answer === q.cleared.answer;
    return {
      run: i + 1,
      answer,
      uncertainty: labels[i],
      altI: FIXED_ALTERNATES.has(q.id) ? null : q.cleared.altI,
      altII: FIXED_ALTERNATES.has(q.id) ? null : q.cleared.altII,
      explanation: agrees
        ? q.cleared.evidence || 'No evidence text was found for this question.'
        : `[Simulated dissenting run] This run gave more weight to the reports noted under uncertainty and chose "${answer}".`,
      citations: linkCitations(q.id, q.cleared.evidence).map(({ refId, quote, stance, directness, rationale }) => ({
        refId,
        quote,
        stance,
        directness,
        rationale,
      })),
    };
  },
};
