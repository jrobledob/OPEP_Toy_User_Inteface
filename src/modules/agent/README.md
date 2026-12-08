# Module 2a: AI question answering

`AssessmentAgent.run(input, runIndex, totalRuns) → AgentRun` answers one question in one independent run.

- `simulatedAgent.ts`: v1 stand-in. It calls no model. Output is seeded from the cleared Dickeya assessment and labelled `mode: 'simulated'`.
- `outputs.ts`: builds outputs for all questions with the configured agent. Swap `AGENT` (or replace with a backend fetch) to go live.

A live agent must keep runs independent (no shared context between runs) and return real `citations` that point at retrieved references.
