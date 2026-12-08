# Module 1a: reference retrieval

Supplies `Reference[]` for a pest through the `ReferenceSource` interface (`types.ts`).

- v1: `workbookSource.ts` parses the workbook's References sheet, classifies source type, and builds a DOI / URL / Scholar link.
- Next: harvesters for CrossRef, PubMed, EPPO, CABI implementing `ReferenceSource.search()`; set `origin: 'retrieved'`.
