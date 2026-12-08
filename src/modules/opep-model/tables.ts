/**
 * Constants of the OPEP plant-pathogen model, transcribed from the hidden
 * `scoring`, `unc1.1` and `Result - *` sheets of the reference workbook
 * (Dickeya_fangzhongdai_OPEP_IA_20260820.xlsx). Do not edit these values
 * without a matching change to the official model.
 */

export type UncertaintyLabel = 'negl' | 'low' | 'mod' | 'high' | 'max';

export const UNCERTAINTY_LABELS: UncertaintyLabel[] = ['negl', 'low', 'mod', 'high', 'max'];

/** unc1.1: probability that the selected answer is correct, for each label. */
export const CONFIDENCE: Record<UncertaintyLabel, number> = {
  negl: 0.999,
  low: 0.99,
  mod: 0.9,
  high: 0.75,
  max: 0.5,
};

export const UNCERTAINTY_NAMES: Record<UncertaintyLabel, string> = {
  negl: 'Negligible',
  low: 'Low',
  mod: 'Moderate',
  high: 'High',
  max: 'Max',
};

/** Ordinal logistic regression constants (Result sheets, C9:C11). */
export const ZETA1 = 1.50967;
export const ZETA2 = 4.307016;
export const COEFFICIENT = 0.06680423;
export const ITERATIONS = 5000;

/** Points per answer (`scoring` sheet). */
export const SCORING: Record<string, Record<string, number>> = {
  D1: { '?': 0, no: -2, yes: 4 },
  D2: { a: 6, b: 2, c: -6, '?': 0, na: 0 },
  D3: { '?': 0, no: -1, yes: 3, na: 0 },
  D4: { a: 14, b: 7, c: -9, d: -14, '?': 0 },
  D5: { a: 12, b: 6, c: -9, d: 2, e: -12, '?': 0 },
  D6: { a: 7, b: 4, c: 0, d: -7, '?': -4 },
  D7: { a: 8, b: 4, c: 0, '?': 0 },
  D8: { '?': 0, no: 0, yes: 10 },
  D9a: { a: 12, b: 2, c: 0, na: 0, '?': 0 },
  D9b: { a: 13, b: 3, c: -3, '?': 0 },
  D9c: { a: 6, b: 2, c: -4, '?': 0 },
  D9d: { a: 6, b: 1, c: 0, '?': 0 },
  RM1: { a: 10, b: 3, c: -7, d: -10, e: 5, '?': 0 },
  RM2: { yes: 3, no: -3, na: 0, '?': 0 },
  RM3: { a: 4, b: 0, c: -8 },
  RM4: { '?': 0, no: -7, yes: 7 },
  US1: { '?': 0, no: 5, yes: -5 },
  US2: { a: -5, b: -2, c: -1, d: 0, e: 0, '?': 0 },
  US3: { a: 0, b: -5, c: -5, d1: -10, d2: -25, e: -30, '?': 0 },
};

/** D6 uses this table instead when the pest is primarily environmental (Summary 1b = yes). */
export const D6_ENVIRONMENTAL: Record<string, number> = { a: 7, b: 4, c: 0, d: -7, '?': 0 };

/**
 * The workbook's Monte Carlo (unc2.1, column BI) scores RM3 with the D9a table
 * (scoring!A13:B15). Used only with `workbookCompat: true`; see MODEL_NOTES.
 */
export const RM3_MC_TABLE: Record<string, number> = { a: 12, b: 2, c: 0 };

export const PEST_DAMAGE = ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9a', 'D9b', 'D9c', 'D9d'];
export const RESEARCH_MGMT = ['RM1', 'RM2', 'RM3', 'RM4'];
export const US_CONDITIONS = ['US1', 'US2', 'US3'];
export const SCORED_QUESTIONS = [...PEST_DAMAGE, ...RESEARCH_MGMT, ...US_CONDITIONS];

/** Options sampled uniformly when uncertainty is 'max' and the answer is '?' (unc1.1). */
export const MAX_UNIFORM: Record<string, string[]> = {
  D2: ['a', 'b', 'c'],
  D4: ['a', 'b', 'c', 'd'],
  D6: ['a', 'b', 'c', 'd'],
  D7: ['a', 'b', 'c'],
  D9a: ['a', 'b', 'c'],
  D9b: ['a', 'b', 'c'],
  D9c: ['a', 'b', 'c'],
  D9d: ['a', 'b', 'c'],
  RM1: ['a', 'b', 'c', 'd', 'e'],
  US2: ['a', 'b', 'c', 'd', 'e'],
  US3: ['a', 'b', 'c', 'd1', 'd2', 'e'],
};

/** Questions answered yes/no/? whose alternates are fixed by the model (not chosen by the analyst). */
export const BINARY_QUESTIONS = ['D1', 'D3', 'D8', 'RM2', 'RM4', 'US1'];
/** RM3 has fixed alternates too (cyclic a→b→c). */
export const FIXED_ALTERNATE_QUESTIONS = [...BINARY_QUESTIONS, 'RM3'];

export const CATEGORY_NAMES = {
  low: 'Low Impact Pest',
  moderate: 'Moderate Impact Pest',
  high: 'High Impact Pest',
} as const;
