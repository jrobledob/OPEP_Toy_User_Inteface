import { describe, expect, it } from 'vitest';
import type { AgentQuestionOutput, AgentRun } from '../agent/types';
import { summariseRuns } from './consensus';

const run = (i: number, answer: string, uncertainty: AgentRun['uncertainty']): AgentRun => ({
  run: i, answer, uncertainty, altI: 'b', altII: 'c', explanation: `run ${i}`, citations: [],
});
const out = (runs: AgentRun[]): AgentQuestionOutput => ({
  questionId: 'D4', runs, provenance: { mode: 'simulated', agent: 't', model: 't', generatedAt: '' },
});

describe('consensus rule', () => {
  it('takes the modal answer and label and reports the distribution', () => {
    const c = summariseRuns(out([run(1, 'a', 'mod'), run(2, 'a', 'mod'), run(3, 'a', 'high'), run(4, 'b', 'mod'), run(5, 'a', 'mod')]));
    expect(c.answer).toBe('a');
    expect(c.answerAgreement).toBe(0.8);
    expect(c.label).toBe('mod');
    expect(c.labels.map((l) => [l.value, l.count])).toEqual([['mod', 4], ['high', 1]]);
    expect(c.agreement).toBe('strong');
  });

  it('breaks label ties toward the more uncertain label', () => {
    const c = summariseRuns(out([run(1, 'a', 'low'), run(2, 'a', 'high'), run(3, 'a', 'low'), run(4, 'a', 'high')]));
    expect(c.label).toBe('high');
    expect(c.tieBroken).toBe(true);
    expect(c.agreement).toBe('weak');
  });
});
