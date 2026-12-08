/**
 * Builds the AI output for every question with the configured agent.
 * v1: the simulated agent, synchronously at start-up.
 * v2: replace with a fetch from the agent backend (same AgentQuestionOutput shape).
 */
import { ASSESSMENT, QUESTIONS } from '../../data/assessment';
import { WORKBOOK_REFERENCES } from '../retrieval/workbookSource';
import { RUNS_PER_QUESTION } from '../uncertainty/config';
import { runEnsembleSync } from '../uncertainty/ensemble';
import { simulatedAgent } from './simulatedAgent';
import type { AgentQuestionOutput } from './types';

export const AGENT = simulatedAgent;

export const AGENT_OUTPUTS: Record<string, AgentQuestionOutput> = Object.fromEntries(
  QUESTIONS.map((question) => [
    question.id,
    runEnsembleSync(
      AGENT,
      { question, pest: { scientificName: ASSESSMENT.summary.pest.scientificName }, references: WORKBOOK_REFERENCES },
      RUNS_PER_QUESTION,
      '2026-12-08T00:00:00Z',
    ),
  ]),
);
