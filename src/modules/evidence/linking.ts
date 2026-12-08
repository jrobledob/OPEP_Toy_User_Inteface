/**
 * v1 evidence linking: finds which workbook references an evidence text
 * cites, and in which sentence. A live Evidence Extractor will replace this
 * by linking retrieved passages to questions directly.
 *
 * Heuristics (all correctable by the analyst):
 *  - stance = "qualifies" for citations in or after a sentence that says
 *    uncertainty is increased / an alternate answer was chosen, or that
 *    starts a contrast ("However, …"); otherwise "supports".
 *  - directness: focal-species source cited in the opening statement = direct;
 *    other focal-species citations = partial; same-genus source = related;
 *    anything else = background.
 */
import { WORKBOOK_REFERENCES, REFERENCE_BY_ID } from '../retrieval/workbookSource';
import type { Directness, EvidenceLink } from './types';

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function sentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+(?=[A-Z‘'"])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function linkCitations(questionId: string, text: string): EvidenceLink[] {
  const links: EvidenceLink[] = [];
  const seen = new Set<string>();
  let uncertaintyMode = false;
  sentences(text).forEach((s, idx) => {
    if (/uncertainty is (increased|high)|alternate answer/i.test(s)) uncertaintyMode = true;
    for (const r of WORKBOOK_REFERENCES) {
      if (r.year == null || seen.has(r.id)) continue;
      const re = new RegExp(`${escapeRe(r.firstAuthor)}[^;()]{0,40}?\\(?${r.year}`);
      if (!re.test(s)) continue;
      seen.add(r.id);
      const qualifies = uncertaintyMode || /^however\b/i.test(s);
      const ref = REFERENCE_BY_ID[r.id];
      let directness: Directness;
      if (ref.pestSpecific) directness = idx === 0 && !qualifies && ref.sourceType !== 'grey' ? 'direct' : 'partial';
      else directness = ref.relatedOrganism ? 'related' : 'background';
      links.push({
        questionId,
        refId: r.id,
        quote: s,
        directness,
        stance: qualifies ? 'qualifies' : 'supports',
        rationale: qualifies
          ? 'Cited where the assessment discusses uncertainty or an alternate answer, so it weakens confidence rather than supporting the main answer.'
          : idx === 0
            ? 'Cited in the opening statement that justifies the answer.'
            : 'Cited as additional support for the answer.',
      });
    }
  });
  return links;
}
