# Remaining development tasks

## Phase 2: live agent pilot
- [ ] Backend service (proposed: Python/FastAPI) exposing `POST /assess/{questionId}` → `AgentQuestionOutput`; keep API keys server-side.
- [ ] Live `AssessmentAgent` (Claude API) with independent runs (separate contexts, varied retrieval order); fill `citations` with real passages.
- [ ] Retrieval harvesters: CrossRef and PubMed first; EPPO and CABI depending on access. Rank primary research above compendia.
- [ ] Evidence Extractor: passage → question links with directness and stance assigned per passage.
- [ ] Compare live AI answers and labels with the cleared Dickeya assessment (the "Compare with cleared assessment" view is ready for this).

## Phase 3: scale and calibrate
- [ ] Support older workbook layouts (e.g. Alfalfa mosaic virus) in `scripts/extract_workbook.py`.
- [ ] Batch extraction across existing OPEP workbooks; calibrate AI labels against analyst labels.
- [ ] `uncertaintyType` (epistemic / aleatory) per run and per question.
- [ ] AI support for the Summary sheet (C1–C5, hardiness zones, likelihood of introduction, seed transmission).
- [ ] Export into the official Excel template; summary document generator.
- [ ] Server persistence, user accounts, multi-reviewer sign-off (reviewer initials as in the workbook).

## Phase 4: expert layer
- [ ] Triage the most epistemic questions to experts; structured elicitation; Bayesian update stored as a separate layer.

## Open model questions
- [ ] D6 environmental table inside the Monte Carlo (kept as workbook).
- [ ] Confidence-0 special cases for D9a/D9b/D9c (kept as workbook).
