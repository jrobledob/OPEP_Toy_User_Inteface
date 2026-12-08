# Module 1b: evidence evaluation and weighting

- `rubric.ts`: every number that turns evidence into colours (quality, directness, bands, quantity factor). Change the method here only.
- `weights.ts`: `linkWeight()` per reference-question link; `questionStrength()` per question.
- `linking.ts`: v1 heuristic that links citations in evidence text to references, with stance and directness.
- `types.ts`: `EvidenceLink`, `WeightBreakdown`, `QuestionStrength`.

See docs/EVIDENCE_AND_UNCERTAINTY.md.
