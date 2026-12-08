# The OPEP model as ported

Source: `Dickeya_fangzhongdai_OPEP_IA_20260820.xlsx` (hidden sheets `scoring`, `unc1.1`, `unc2.1`, `95% CI for the high prob`, and the
`Result - *` sheets). Code: `src/modules/opep-model/`.

## Deterministic score

| Step | Workbook | Port |
| --- | --- | --- |
| Points per answer | `Impact Potential!H5:H29` (VLOOKUP into `scoring`) | `SCORING` in `tables.ts` |
| D6 with environmental pest (Summary 1b = yes) | `scoring!AE4` (table Y3:Z7) | `D6_ENVIRONMENTAL` |
| Pest Damage = D1–D8 + D9a–D9d (D9e unscored) | `Result!C5` | `pestDamage` |
| Research & Management = RM1–RM4 | `Result!C6` | `researchManagement` |
| Impact of Current US Conditions = US1–US3 (mitigated only) | `Result - US mitigation!C8` | `usConditions` |
| Risk score = sum × 0.06680423 | `Result!C12` | `riskScore` |
| P(Low) = σ(ζ1 − s), P(Mod) = σ(ζ2 − s) − P(Low), P(High) = 1 − σ(ζ2 − s); ζ1 = 1.50967, ζ2 = 4.307016 | `Result!C13:C17` | `probabilities()` |
| Category = the most probable class | `Result!C20` | `category()` |

## Uncertainty

| Label | Confidence that the answer is correct (`unc1.1`) |
| --- | --- |
| negl | 0.999 |
| low | 0.99 |
| mod | 0.9 |
| high | 0.75 |
| max | 0.5 |

- Overall uncertainty = 1 − mean confidence over 19 questions (mitigated) or 16 (unmitigated). The assessment uncertainty is Max when mean ≤ 0.5, High ≤ 0.75, Moderate ≤ 0.9, Low ≤ 0.99, and Negligible otherwise.
- Monte Carlo (`unc2.1`, 5,000 rows): per question, draw r ~ U(0,1). If r < p, use the answer. If r < p + 2/3·(1−p), use Alternate I. Otherwise use Alternate II.
  Yes/no questions (D1, D3, D8, RM2, RM4, US1) use the fixed "other" answer. RM3 uses a fixed cycle a→b→c, split 50/50.
  With `max` (p = 0.5), multiple-choice questions with answer `?` sample uniformly over their options. D5 has its own five-option rule.
- Percentiles use Excel `PERCENTILE` (inclusive). The 95% CI for P(High) converts the 2.5th and 97.5th percentile risk scores.
- The port uses a seeded PRNG, so results are reproducible. Excel's `RAND()` changes on every recalculation.

## Validation (src/modules/opep-model/opep.test.ts)

Dickeya: raw score 64, risk score 4.27547072, P(L/M/H) = 5.920% / 44.869% / 49.211%, High Impact Pest, overall uncertainty 0.0804 (Low).
All match the workbook to 12 decimal places. In workbook-compatible mode, the Monte Carlo percentiles and CI match the workbook's run within sampling error.

## Differences from the workbook

| Item | Decision |
| --- | --- |
| RM3 in the Monte Carlo is scored with the D9a table (`unc2.1!BI`) | **Fixed** (approved 2026-12-08). Use `workbookCompat: true` to reproduce. For Dickeya the simulated mean drops by 2 points. Deterministic results are unchanged. |
| D6 in the Monte Carlo always uses the standard table | Kept as in the workbook |
| Confidence 0 for D3/RM2 = N/A, D9a when answer = Alt II, D9b/D9c when answer = Alt I | Kept as in the workbook |
| `max` with an answer other than `?` on multiple-choice questions gives #N/A in Excel | Blocked by `validateInputs`; approval is disabled until it is fixed |
