# Module 3: OPEP model

Port of the Excel OPEP plant-pathogen model. `runModel(inputs, { environmentalPest, seed, iterations, workbookCompat })` returns
deterministic scores, OLR probabilities, the category, overall uncertainty and the 5,000-iteration Monte Carlo summary for the mitigated
and unmitigated scenarios. `validateInputs()` reports inputs the workbook cannot handle. See docs/OPEP_MODEL.md. Tests: `opep.test.ts`.
