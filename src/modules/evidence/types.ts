/** Module 2 (evidence) — public interface. */

export type Directness = 'direct' | 'partial' | 'related' | 'background';
export type Stance = 'supports' | 'qualifies' | 'contradicts';

/** One reference used as evidence for one question. */
export interface EvidenceLink {
  questionId: string;
  refId: string;
  /** Passage from the source (or from the assessment text) the link rests on. */
  quote: string;
  directness: Directness;
  stance: Stance;
  /** Why this reference was selected for this question. */
  rationale: string;
}

export interface WeightBreakdown {
  quality: number;
  directness: number;
  total: number;
}

export interface QuestionStrength {
  /** 0–100, or null when no supporting reference remains. */
  score: number | null;
  /** Mean of the best three supporting weights, before the quantity factor. */
  topMean: number | null;
  quantityFactor: number;
  supporting: number;
  qualifying: number;
  excluded: number;
  /** Any qualifying/contradicting reference present (the consistency axis). */
  conflicting: boolean;
  /** "We could find no evidence…" answer: OPEP accepts these; shown grey, not red. */
  absence: boolean;
  expertSuggested: boolean;
}
