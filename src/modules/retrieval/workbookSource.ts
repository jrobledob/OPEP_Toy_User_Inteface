/**
 * v1 reference source: the References sheet of an OPEP workbook, extracted
 * to src/data/*.json by scripts/extract_workbook.py.
 */
import { ASSESSMENT } from '../../data/assessment';
import type { Reference, ReferenceSource, SourceType } from './types';

export function classifySource(citation: string): SourceType {
  const t = citation.toLowerCase();
  if (/first (report|detection)|occurrence of/.test(t)) return 'first-report';
  if (/review|primer|in: |editor|plant health instructor/.test(t)) return 'review';
  if (/^(cdfa|nass|u\.s\. epa|usda|cabi|eppo)/.test(t) || /department of|agency/.test(t)) return 'official';
  if (/thesis|master|orchid-tree|promusa|university of california agriculture|michigan state university|safaris|https?:/.test(t))
    return 'grey';
  return 'primary';
}

export function parseCitation(citation: string, index: number, pestName: string): Reference {
  const [genus, epithet] = pestName.toLowerCase().split(' ');
  const firstAuthor = citation.split(',')[0].trim();
  const ym = citation.match(/\b(19|20)\d{2}\b/);
  const year = ym ? Number(ym[0]) : null;
  const authors = year ? citation.slice(0, citation.indexOf(String(year))) : citation;
  const nSep = (authors.match(/\.,|\band\b/g) || []).length;
  const second = authors.split(' and ')[1]?.split(',')[0]?.trim();
  const shortCite =
    nSep >= 2 ? `${firstAuthor} et al., ${year}` : nSep === 1 && second ? `${firstAuthor} and ${second}, ${year}` : `${firstAuthor}, ${year}`;
  const doi = citation.match(/10\.\d{4,9}\/[^\s,;]+/);
  const http = citation.match(/https?:\/\/[^\s,]+/);
  const title = citation.split(/\b(?:19|20)\d{2}[a-z]?\.\s*/)[1]?.split('. ')[0] ?? citation;
  const url = doi
    ? `https://doi.org/${doi[0].split(/\.10\.\d{4}/)[0].replace(/\.$/, '')}`
    : http
      ? http[0].replace(/\.$/, '')
      : `https://scholar.google.com/scholar?q=${encodeURIComponent(title)}`;
  const lc = citation.toLowerCase();
  const pestSpecific = !!epithet && lc.includes(epithet);
  return {
    id: `R${String(index + 1).padStart(2, '0')}`,
    citation,
    firstAuthor,
    year,
    shortCite,
    sourceType: classifySource(citation),
    pestSpecific,
    relatedOrganism: !pestSpecific && !!genus && lc.includes(genus),
    url,
    origin: 'workbook',
  };
}

export const WORKBOOK_REFERENCES: Reference[] = ASSESSMENT.references.map((c, i) =>
  parseCitation(c, i, ASSESSMENT.summary.pest.scientificName),
);

export const REFERENCE_BY_ID: Record<string, Reference> = Object.fromEntries(WORKBOOK_REFERENCES.map((r) => [r.id, r]));

export const workbookSource: ReferenceSource = {
  name: 'OPEP workbook — References sheet',
  search: async () => WORKBOOK_REFERENCES,
};
