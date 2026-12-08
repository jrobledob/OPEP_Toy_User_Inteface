/**
 * Module 7 — reports and export. Builds the final, human-approved record that
 * keeps the AI recommendation and the analyst decision side by side.
 */
import { ASSESSMENT, QUESTIONS } from '../../data/assessment';
import { questionScore, runModel, type ModelResult } from '../opep-model/opep';
import { effectiveValues, modelInputs, SUGGESTIONS, type State } from '../review/store';

export interface ReviewedQuestion {
  id: string;
  question: string;
  status: string;
  ai: {
    answer: string | null;
    uncertainty: string;
    altI: string | null;
    altII: string | null;
    explanation: string;
    runs: number;
    answerDistribution: Record<string, number>;
    labelDistribution: Record<string, number>;
    agreement: string;
    provenance: string;
  };
  final: { answer: string | null; uncertainty: string | null; altI: string | null; altII: string | null; explanation: string; score: number | null };
  analystComment: string;
  referenceReviews: State['reviews'][string]['refReviews'];
}

export interface AssessmentRecord {
  pest: string;
  source: string;
  exportedAt: string;
  analyst: string;
  approved: State['approved'];
  summaryEdits: Record<string, string>;
  questions: ReviewedQuestion[];
  model: Omit<ModelResult, 'mitigated' | 'unmitigated'> & { mitigated: unknown; unmitigated: unknown };
  audit: State['audit'];
}

const stripSims = (s: ModelResult['mitigated']) => ({ ...s, simulation: { ...s.simulation, riskScores: undefined } });

export function buildRecord(state: State): AssessmentRecord {
  const env = (state.summary['1b'] ?? 'no') === 'yes';
  const model = runModel(modelInputs(state), { environmentalPest: env });
  return {
    pest: ASSESSMENT.summary.pest.scientificName,
    source: ASSESSMENT.source,
    exportedAt: new Date().toISOString(),
    analyst: state.analyst,
    approved: state.approved,
    summaryEdits: state.summary,
    questions: QUESTIONS.map((q) => {
      const s = SUGGESTIONS[q.id];
      const v = effectiveValues(state, q.id);
      const r = state.reviews[q.id];
      return {
        id: q.id,
        question: q.text,
        status: r.status,
        ai: {
          answer: s.answer,
          uncertainty: s.uncertainty ?? '',
          altI: s.altI,
          altII: s.altII,
          explanation: s.explanation,
          runs: s.consensus.n,
          answerDistribution: Object.fromEntries(s.consensus.answers.map((a) => [a.value, a.count])),
          labelDistribution: Object.fromEntries(s.consensus.labels.map((a) => [a.value, a.count])),
          agreement: s.consensus.agreement,
          provenance: `${s.output.provenance.mode}: ${s.output.provenance.agent}`,
        },
        final: { ...v, score: q.id === 'D9e' ? null : questionScore(q.id, v.answer, { environmentalPest: env }) },
        analystComment: r.comment,
        referenceReviews: r.refReviews,
      };
    }),
    model: { ...model, mitigated: stripSims(model.mitigated), unmitigated: stripSims(model.unmitigated) },
    audit: state.audit,
  };
}

const csvCell = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsv(record: AssessmentRecord): string {
  const head = ['#', 'Question', 'Status', 'AI answer', 'AI uncert.', 'AI agreement', 'Ans.', 'Uncert.', 'Alt. I', 'Alt. II', 'Score', 'Comments/ Evidence', 'Analyst comment'];
  const rows = record.questions.map((q) => [
    q.id, q.question, q.status, q.ai.answer, q.ai.uncertainty, q.ai.agreement,
    q.final.answer, q.final.uncertainty, q.final.altI ?? 'N/A', q.final.altII ?? 'N/A', q.final.score, q.final.explanation, q.analystComment,
  ]);
  return [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
}

export function download(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
