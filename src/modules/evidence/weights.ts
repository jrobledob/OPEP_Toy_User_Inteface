import { REFERENCE_BY_ID } from '../retrieval/workbookSource';
import { DIRECTNESS, QUALITY, TOP_N, band, quantityFactor } from './rubric';
import type { Directness, EvidenceLink, QuestionStrength, Stance, WeightBreakdown } from './types';

export function linkWeight(link: EvidenceLink, directnessOverride?: Directness): WeightBreakdown {
  const r = REFERENCE_BY_ID[link.refId];
  const quality = r ? QUALITY[r.sourceType].points : 0;
  const directness = DIRECTNESS[directnessOverride ?? link.directness].points;
  return { quality, directness, total: quality + directness };
}

export function isAbsenceOfEvidence(text: string): boolean {
  return /^(we could find no|there is no evidence|no evidence)/i.test(text.trim());
}

export interface WeightedLink {
  weight: number;
  stance: Stance;
  excluded: boolean;
}

export function questionStrength(links: WeightedLink[], evidenceText = ''): QuestionStrength {
  const active = links.filter((l) => !l.excluded);
  const sup = active.filter((l) => l.stance === 'supports').map((l) => l.weight).sort((a, b) => b - a);
  const qualifying = active.length - sup.length;
  const top = sup.slice(0, TOP_N);
  const topMean = top.length ? top.reduce((a, b) => a + b, 0) / top.length : null;
  const qf = quantityFactor(sup.length);
  const score = topMean == null ? null : Math.round(topMean * qf);
  const absence = score == null && isAbsenceOfEvidence(evidenceText);
  const b = band(score);
  return {
    score,
    topMean: topMean == null ? null : Math.round(topMean),
    quantityFactor: qf,
    supporting: sup.length,
    qualifying,
    excluded: links.length - active.length,
    conflicting: qualifying > 0,
    absence,
    expertSuggested: !absence && (score == null || b?.key === 'weak' || qualifying > 0),
  };
}
