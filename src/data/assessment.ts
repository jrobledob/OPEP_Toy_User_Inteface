import raw from './dickeya.json';
import type { UncertaintyLabel } from '../modules/opep-model/tables';

export interface Option {
  code: string | null;
  label: string;
}

export interface Question {
  id: string;
  row: number;
  preId: string | null;
  section: string;
  text: string;
  options: Option[];
  guidance: string;
  parent: { text: string; guidance: string } | null;
  cleared: {
    answer: string | null;
    uncertainty: UncertaintyLabel | null;
    altI: string | null;
    altII: string | null;
    evidence: string;
    reviewer: string;
  };
}

export const ASSESSMENT = raw as unknown as {
  source: string;
  questions: Question[];
  summary: {
    pest: { scientificName: string; taxonomy: string; commonNames: string | null; synonyms: string | null };
    considerations: { id: string; text: string; guidance: string; answer: string; evidence: string }[];
    pestSummary: SummaryRow[];
    zones: SummaryRow[];
    endangered: SummaryRow[];
    introduction: SummaryRow;
    seed: SummaryRow;
    admin: Record<string, string | null>;
  };
  references: string[];
};

export interface SummaryRow {
  num: string | null;
  text: string;
  options: Option[];
  guidance: string;
  answer: string | null;
  uncertainty: string | null;
  evidence: string;
  reviewer: string;
}

export const QUESTIONS = ASSESSMENT.questions;
export const QUESTION_BY_ID = Object.fromEntries(QUESTIONS.map((q) => [q.id, q]));
export const SECTIONS = ['Pest Damage', 'Research and Management', 'Impact of Current US Conditions'];

/** Answer options a question accepts in the model (drop-down values in the workbook). */
export function answerChoices(q: Question): string[] {
  const codes = q.options.map((o) => o.code).filter((c): c is string => !!c);
  return [...new Set(codes)];
}

export function optionLabel(q: Question, code: string | null): string {
  if (code == null) return '';
  const o = q.options.find((x) => x.code === code);
  return o ? o.label : '';
}

/** Alternate choices are only chosen by the analyst for multiple-choice questions. */
export const FIXED_ALTERNATES = new Set(['D1', 'D3', 'D8', 'RM2', 'RM3', 'RM4', 'US1']);
