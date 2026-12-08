# OPEP AI-assisted assessment prototype

A browser prototype of an AI-assisted workflow for **OPEP (Objective Prioritization of Exotic Pests) plant-pathogen impact assessments**.
It looks and works like the current OPEP Excel workbook. It adds AI-drafted answers, uncertainty measured across independent AI runs, colour-coded
evidence weights and a full human review and approval step. Then it runs the existing OPEP model on the analyst-approved inputs.

> **The AI does not replace the analyst.** AI gathers evidence and quantifies uncertainty. The analyst interprets the evidence and makes
> the final assessment. Every change is logged against the AI suggestion.

The prototype is populated with the real, cleared ***Dickeya fangzhongdai*** assessment (OPEP IA, version 5, cleared 2026-08-20), which is open data.

## Status: what is real and what is simulated

| Part | Status |
| --- | --- |
| Questions, options, guidance, cleared answers, references | **Real**, extracted from the Dickeya workbook by `scripts/extract_workbook.py` |
| OPEP model (scores, ordinal logistic probabilities, 5,000-iteration Monte Carlo, 95% CI) | **Real**, ported from the workbook and tested against its cached results |
| Evidence-weight rubric and question evidence strength | **Real rules** (`src/modules/evidence/rubric.ts`); inputs come from parsing the cleared evidence text and can be corrected by the analyst |
| AI answers, explanations, and the spread across independent runs | **Simulated** and labelled as such everywhere in the UI. No model is called. |
| Review, approval, audit log, exports | **Real** (saved in the browser; JSON/CSV export) |

## Run it

```bash
npm install --legacy-peer-deps
npm run dev        # http://localhost:5173
npm test           # model, consensus and evidence tests
npm run build      # static site in dist/
```

## Using the prototype

1. **References & Evidence** (Module 1): references, their weights per question, and an evidence-strength strip across all questions.
2. **Impact Potential** (Module 2): the workbook's questions with AI suggestions (purple, *AI · SIMULATED*). Click a row to open the panel. It shows
   the AI suggestion, the distribution of uncertainty labels across the 10 independent runs, the evidence with weights, and the analyst decision
   controls. Accept or change values, review individual references, and comment.
3. **Approve assessment** once all 20 questions are reviewed.
4. **Result - US mitigation / Result - Unmitigated** (Module 3): the OPEP model on the approved inputs, laid out like the workbook, with a
   histogram of the Monte Carlo and a comparison with the all-AI result.
5. **Table for Word**: printable table and JSON/CSV exports. **Audit log**: every change.

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): modules, data structures and interfaces
- [docs/OPEP_MODEL.md](docs/OPEP_MODEL.md): the OPEP model as ported, with workbook cell references and known quirks
- [docs/EVIDENCE_AND_UNCERTAINTY.md](docs/EVIDENCE_AND_UNCERTAINTY.md): evidence-weight rubric and the consensus rule for independent runs
- [docs/TASKS.md](docs/TASKS.md): remaining development tasks
- Each module folder under `src/modules/` has its own `README.md`.
