/**
 * Turns N independent runs into a suggestion. The rule is fixed and shown
 * to analysts; the model does not pick its own "final" answer.
 */
import { UNCERTAINTY_LABELS, UNCERTAINTY_NAMES, type UncertaintyLabel } from '../opep-model/tables';
import type { AgentCitation, AgentQuestionOutput } from '../agent/types';

export interface Distribution<T extends string> {
  value: T;
  count: number;
  share: number;
}

export type Agreement = 'strong' | 'moderate' | 'weak';

export interface Consensus {
  n: number;
  answers: Distribution<string>[];
  labels: Distribution<UncertaintyLabel>[];
  answer: string;
  answerAgreement: number;
  label: UncertaintyLabel;
  labelAgreement: number;
  tieBroken: boolean;
  agreement: Agreement;
  altI: string | null;
  altII: string | null;
  explanation: string;
  citations: AgentCitation[];
  /** Plain-language reasoning about the final label and the agreement between runs. */
  reasoning: string;
}

export const CONSENSUS_RULE = [
  'Suggested answer = the answer given by the most runs.',
  'Suggested uncertainty label = the label given by the most runs; ties go to the more uncertain label.',
  'Alternates and explanation come from the runs that gave the suggested answer.',
  'Agreement is Strong when ≥ 80% of runs share both the answer and the label, Weak when either share is below 60%, otherwise Moderate.',
];

function distribution<T extends string>(values: T[], order?: readonly T[]): Distribution<T>[] {
  const counts = new Map<T, number>();
  values.forEach((v) => counts.set(v, (counts.get(v) ?? 0) + 1));
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count, share: count / values.length }))
    .sort((a, b) => b.count - a.count || (order ? order.indexOf(a.value) - order.indexOf(b.value) : 0));
}

const mode = <T,>(xs: T[]): T | undefined => {
  const m = new Map<T, number>();
  xs.forEach((x) => m.set(x, (m.get(x) ?? 0) + 1));
  return [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
};

export function summariseRuns(output: AgentQuestionOutput): Consensus {
  const runs = output.runs;
  const n = runs.length;
  const answers = distribution(runs.map((r) => r.answer));
  const labels = distribution(
    runs.map((r) => r.uncertainty),
    UNCERTAINTY_LABELS,
  );
  const topCount = labels[0].count;
  const tied = labels.filter((l) => l.count === topCount).map((l) => l.value);
  const label = [...tied].sort((a, b) => UNCERTAINTY_LABELS.indexOf(b) - UNCERTAINTY_LABELS.indexOf(a))[0];
  const answer = answers[0].value;
  const answerAgreement = answers[0].share;
  const labelAgreement = topCount / n;
  const agreement: Agreement =
    answerAgreement >= 0.8 && labelAgreement >= 0.8 ? 'strong' : answerAgreement < 0.6 || labelAgreement < 0.6 ? 'weak' : 'moderate';

  const agreeing = runs.filter((r) => r.answer === answer);
  const citations = new Map<string, AgentCitation>();
  agreeing.forEach((r) => r.citations.forEach((c) => citations.has(c.refId) || citations.set(c.refId, c)));

  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const parts: string[] = [];
  parts.push(
    answers.length === 1
      ? `All ${n} runs chose answer "${answer}".`
      : `${answers[0].count} of ${n} runs (${pct(answerAgreement)}) chose "${answer}"; ` +
          answers.slice(1).map((a) => `${a.count} chose "${a.value}"`).join(', ') + '.',
  );
  parts.push(
    labels.length === 1
      ? `Every run rated uncertainty "${label}" (${UNCERTAINTY_NAMES[label]}), so "${label}" is suggested.`
      : `Labels were split (${labels.map((l) => `${l.value} ${pct(l.share)}`).join(', ')}). ` +
          (tied.length > 1
            ? `Runs tied between ${tied.join(' and ')}, so the more uncertain label "${label}" is suggested.`
            : `"${label}" (${UNCERTAINTY_NAMES[label]}) was given most often and is suggested.`),
  );
  parts.push(
    agreement === 'strong'
      ? 'The runs are consistent.'
      : agreement === 'moderate'
        ? 'The runs mostly agree, with some spread in how uncertain the evidence is judged to be.'
        : 'The runs disagree substantially. Look closely at the evidence and consider expert input for this question.',
  );

  return {
    n,
    answers,
    labels,
    answer,
    answerAgreement,
    label,
    labelAgreement,
    tieBroken: tied.length > 1,
    agreement,
    altI: mode(agreeing.map((r) => r.altI)) ?? null,
    altII: mode(agreeing.map((r) => r.altII)) ?? null,
    explanation: agreeing[0]?.explanation ?? '',
    citations: [...citations.values()],
    reasoning: parts.join(' '),
  };
}
