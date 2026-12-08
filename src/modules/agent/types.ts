/**
 * Module 3 — AI question answering. Public interface.
 *
 * An agent answers ONE OPEP question in ONE independent run. The
 * uncertainty module calls it N times and summarises (see
 * src/modules/uncertainty). The UI never trusts a single run.
 */
import type { Question } from '../../data/assessment';
import type { Directness, Stance } from '../evidence/types';
import type { Reference } from '../retrieval/types';
import type { UncertaintyLabel } from '../opep-model/tables';

export interface AgentCitation {
  refId: string;
  quote: string;
  stance: Stance;
  directness: Directness;
  rationale: string;
}

export interface AgentRun {
  run: number;
  answer: string;
  uncertainty: UncertaintyLabel;
  /** Proposed Monte Carlo alternates (multiple-choice questions only). */
  altI: string | null;
  altII: string | null;
  explanation: string;
  citations: AgentCitation[];
  /** Reserved for the epistemic/aleatory split (later phase). */
  uncertaintyType?: 'epistemic' | 'aleatory' | 'both';
}

export interface Provenance {
  mode: 'simulated' | 'live';
  agent: string;
  model: string;
  generatedAt: string;
  note?: string;
}

export interface AgentQuestionInput {
  question: Question;
  pest: { scientificName: string };
  references: Reference[];
}

export interface AssessmentAgent {
  name: string;
  provenance: Omit<Provenance, 'generatedAt'>;
  /** One independent run. Live agents will be async (backend call). */
  run(input: AgentQuestionInput, runIndex: number, totalRuns: number): AgentRun | Promise<AgentRun>;
}

/** What the UI consumes for one question: N runs plus their provenance. */
export interface AgentQuestionOutput {
  questionId: string;
  runs: AgentRun[];
  provenance: Provenance;
}
