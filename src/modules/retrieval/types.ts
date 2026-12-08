/** Module 1a — reference retrieval. Public interface. */

export type SourceType = 'primary' | 'first-report' | 'review' | 'official' | 'grey';

export interface Reference {
  /** Stable id within an assessment, e.g. "R07". */
  id: string;
  /** Full citation as it should appear in References Cited. */
  citation: string;
  firstAuthor: string;
  year: number | null;
  /** In-text form, e.g. "Chen et al., 2020". */
  shortCite: string;
  sourceType: SourceType;
  /** True when the source is about the focal pest itself (not a congener or general topic). */
  pestSpecific: boolean;
  /** True when the source is about the pest's genus or a related organism. */
  relatedOrganism: boolean;
  /** Link the analyst can open: DOI, publisher page, or a Google Scholar search. */
  url: string;
  /** Where the reference came from. */
  origin: 'workbook' | 'retrieved' | 'analyst';
}

/**
 * Anything that can supply references for a pest: the workbook's References
 * sheet today; CrossRef / PubMed / EPPO / CABI harvesters later.
 */
export interface ReferenceSource {
  name: string;
  search(pest: { scientificName: string; synonyms?: string[] }): Promise<Reference[]>;
}
