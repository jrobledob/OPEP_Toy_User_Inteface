# Architecture

React + TypeScript single-page app (Vite, Vitest). v1 runs entirely in the browser. Live AI agents will need a small backend service
(API keys cannot live in a public browser app). Phase 2 plans a Python service, and the UI will fetch the same `AgentQuestionOutput` shape from it.

```
src/
  data/                  extracted workbook data (dickeya.json) + typed access (assessment.ts)
  modules/
    retrieval/           1. reference retrieval and evidence collection
    evidence/            2. reference evaluation and evidence weighting
    agent/               3. AI question answering (simulated agent in v1)
    uncertainty/         4. independent runs and uncertainty quantification
    review/              5. human review, approval and audit log (app state)
    opep-model/          6. OPEP model integration (port of the Excel model)
    report/              7. final record, exports
  ui/                    Excel-like sheets and the question panel (imports modules, owns no logic)
scripts/extract_workbook.py   workbook → src/data/*.json
```

## Workflow and data flow

```
Workbook ──extract──▶ Question[] + Reference[]
                              │
  retrieval ─ Reference[] ────┤
                              ▼
  evidence ─ EvidenceLink[] + WeightBreakdown ──────────────┐
                              │                             │
  agent.run() × N ─ AgentRun[] ─▶ uncertainty.summariseRuns ─▶ Consensus (suggestion)
                                                            │
  review (analyst accepts / edits / comments / approves) ◀──┘
                              │  ModelInputs (approved values only)
                              ▼
  opep-model.runModel ─ ModelResult ─▶ report.buildRecord ─▶ JSON / CSV / print
```

## Module interfaces

| Module | Main types / functions | v1 implementation | To replace for production |
| --- | --- | --- | --- |
| retrieval | `Reference`, `ReferenceSource.search(pest)` | `workbookSource` (References sheet) | Harvesters for CrossRef, PubMed, EPPO, CABI; PDF parsing; de-duplication |
| evidence | `EvidenceLink`, `WeightBreakdown`, `QuestionStrength`, `linkWeight`, `questionStrength`, rubric constants | Citation parsing of the cleared evidence text | Evidence Extractor that links retrieved passages to questions |
| agent | `AssessmentAgent.run(input, i, n) → AgentRun`, `AgentQuestionOutput`, `Provenance` | `simulatedAgent` (deterministic, labelled) | Live agent via backend; must keep each run independent |
| uncertainty | `runEnsemble`, `summariseRuns → Consensus`, `CONSENSUS_RULE`, `RUNS_PER_QUESTION` | Real consensus code | Calibration against analyst labels; epistemic/aleatory split |
| review | `State`, `QuestionReview`, `AuditEntry`, reducer actions, `modelInputs(state)` | React context + localStorage | Server persistence, user accounts, multi-reviewer sign-off |
| opep-model | `runModel(inputs, opts) → ModelResult`, `validateInputs`, `MODEL_NOTES` | Full port, tested | Arthropod model, other model versions |
| report | `buildRecord`, `toCsv`, `download` | JSON, CSV, print | Fill the official Excel template; summary document |

Rules that keep modules independent:

- Modules import each other only through their exported types and functions. The UI never calls an agent or the model directly. It goes through `review` and `report`.
- Every AI-produced object carries `provenance` (`mode: 'simulated' | 'live'`). The UI labels simulated content from that field.
- The analyst's values are stored next to the AI values (`QuestionReview.values` vs `SUGGESTIONS[id]`), never over them.

## Key data structures

```ts
Question        { id, section, text, options[], guidance, parent?, cleared{answer, uncertainty, altI, altII, evidence, reviewer} }
Reference       { id, citation, firstAuthor, year, shortCite, sourceType, pestSpecific, relatedOrganism, url, origin }
EvidenceLink    { questionId, refId, quote, directness: direct|partial|related|background, stance: supports|qualifies|contradicts, rationale }
AgentRun        { run, answer, uncertainty: negl|low|mod|high|max, altI, altII, explanation, citations[], uncertaintyType? }
AgentQuestionOutput { questionId, runs: AgentRun[], provenance{mode, agent, model, generatedAt, note} }
Consensus       { n, answers[], labels[], answer, label, agreement: strong|moderate|weak, altI, altII, explanation, citations[], reasoning }
QuestionReview  { status: pending|accepted|modified, values: AnswerValues|null, comment, refReviews{[refId]: {excluded, directness, stance, comment}} }
AuditEntry      { ts, by, target, action, from?, to? }
ModelInputs     { [questionId]: { answer, uncertainty, altI, altII } }
ModelResult     { questions[], missing[], warnings[], mitigated: ScenarioResult, unmitigated: ScenarioResult }
```

## Adding another pest

Run `python3 -I scripts/extract_workbook.py <workbook.xlsx> src/data/<pest>.json` on a workbook in the current (Dickeya, version 5) layout,
then point `src/data/assessment.ts` at it. Older layouts such as the Alfalfa mosaic virus workbook are not supported yet (see TASKS.md).
