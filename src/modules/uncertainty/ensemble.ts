/**
 * Runs an agent N times per question. Each run is independent; the live
 * agent must not see other runs' outputs.
 */
import type { AgentQuestionInput, AgentQuestionOutput, AgentRun, AssessmentAgent } from '../agent/types';

export async function runEnsemble(agent: AssessmentAgent, input: AgentQuestionInput, n: number): Promise<AgentQuestionOutput> {
  const runs: AgentRun[] = await Promise.all(Array.from({ length: n }, (_, i) => agent.run(input, i, n)));
  return { questionId: input.question.id, runs, provenance: { ...agent.provenance, generatedAt: new Date().toISOString() } };
}

/** Synchronous variant for agents that answer synchronously (the simulated agent). */
export function runEnsembleSync(agent: AssessmentAgent, input: AgentQuestionInput, n: number, generatedAt: string): AgentQuestionOutput {
  const runs = Array.from({ length: n }, (_, i) => {
    const r = agent.run(input, i, n);
    if (r instanceof Promise) throw new Error(`${agent.name} is asynchronous; use runEnsemble`);
    return r;
  });
  return { questionId: input.question.id, runs, provenance: { ...agent.provenance, generatedAt } };
}
