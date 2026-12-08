import { describe, expect, it } from 'vitest';
import { linkCitations } from './linking';
import { questionStrength } from './weights';
import { REFERENCE_BY_ID } from '../retrieval/workbookSource';

describe('evidence linking and strength', () => {
  it('links citations in evidence text to workbook references', () => {
    const links = linkCitations('X', 'It kills pears (Tian et al., 2020). Uncertainty is increased because of mango reports (Han et al., 2025).');
    expect(links.map((l) => REFERENCE_BY_ID[l.refId].shortCite)).toEqual(['Tian et al., 2020', 'Han et al., 2025']);
    expect(links.map((l) => l.stance)).toEqual(['supports', 'qualifies']);
    expect(links[0].directness).toBe('direct');
  });

  it('applies the quantity factor and flags mixed evidence', () => {
    const s = questionStrength([
      { weight: 100, stance: 'supports', excluded: false },
      { weight: 80, stance: 'qualifies', excluded: false },
    ]);
    expect(s.score).toBe(60); // 100 × 0.6 (one supporting reference)
    expect(s.conflicting).toBe(true);
    expect(s.expertSuggested).toBe(true);
  });

  it('treats "we could find no evidence" as an absence answer, not weak evidence', () => {
    const s = questionStrength([], 'We could find no evidence of an eradication program.');
    expect(s.absence).toBe(true);
    expect(s.expertSuggested).toBe(false);
  });
});
