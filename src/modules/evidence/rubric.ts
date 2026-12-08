/**
 * Evidence-weight rubric. ALL numbers that turn evidence into colours live
 * here, so the method is visible and can be changed in one place.
 *
 * Reference weight (0–100) = Quality (0–50) + Directness (0–50).
 * Axes follow the OPEP project notes: quality, directness (per reference),
 * quantity and consistency (per question, see strength.ts).
 */
import type { SourceType } from '../retrieval/types';
import type { Directness } from './types';

export const QUALITY: Record<SourceType, { label: string; points: number; rule: string }> = {
  primary: { label: 'Peer-reviewed primary research', points: 50, rule: 'Original peer-reviewed research article' },
  'first-report': { label: 'First report / disease note', points: 40, rule: 'Peer-reviewed short report of a new host or location' },
  review: { label: 'Review / book chapter / compendium', points: 30, rule: 'Secondary synthesis (incl. CABI, EPPO datasheets)' },
  official: { label: 'Official agency source / database', points: 30, rule: 'APHIS, NASS, EPA, state agency profile, statistics' },
  grey: { label: 'Grey literature', points: 10, rule: 'Thesis, extension page, website' },
};

export const DIRECTNESS: Record<Directness, { label: string; points: number; rule: string }> = {
  direct: { label: 'Direct', points: 50, rule: 'Focal species, and the passage states the fact the answer depends on' },
  partial: { label: 'Partial', points: 30, rule: 'Focal species, but partial support (one host, one region, indirect)' },
  related: { label: 'Related organism', points: 15, rule: 'Congener or related species only' },
  background: { label: 'Background', points: 0, rule: 'Background only; does not by itself support the answer' },
};

export const BANDS = [
  { key: 'strong', label: 'Strong', min: 75 },
  { key: 'moderate', label: 'Moderate', min: 50 },
  { key: 'weak', label: 'Weak', min: 0 },
] as const;

export type BandKey = (typeof BANDS)[number]['key'];

export function band(weight: number | null) {
  if (weight == null) return null;
  return BANDS.find((b) => weight >= b.min)!;
}

/** Quantity factor applied to a question's strength, by number of supporting references. */
export function quantityFactor(n: number): number {
  if (n <= 0) return 0;
  if (n === 1) return 0.6;
  if (n === 2) return 0.8;
  return 1;
}

export const TOP_N = 3;

export const RUBRIC_TEXT = [
  'Reference weight (0–100) = Quality (0–50) + Directness (0–50).',
  'Bands: Strong ≥ 75 (green), Moderate 50–74 (yellow), Weak < 50 (red).',
  `Question strength = mean of the best ${TOP_N} supporting weights × quantity factor (1 ref 0.6, 2 refs 0.8, 3+ refs 1.0).`,
  'Consistency is shown separately: a question is "mixed" when any reference qualifies or contradicts the answer.',
  '"We could find no evidence" answers are shown grey ("No evidence found"), not red.',
  'Questions that are weak, mixed or have no supporting reference are flagged "expert judgement suggested".',
];
