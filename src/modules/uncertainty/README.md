# Module 2b: independent runs and uncertainty quantification

- `config.ts`: `RUNS_PER_QUESTION` (10).
- `ensemble.ts`: `runEnsemble()` (async, for live agents) and `runEnsembleSync()` (simulated agent).
- `consensus.ts`: `summariseRuns()` → label and answer distributions, suggested answer and label, agreement level, and the reasoning text. `CONSENSUS_RULE` is shown in the UI.

This module measures AI consistency. It does not measure evidence strength.
