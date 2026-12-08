import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import { AGENT_OUTPUTS } from '../agent/outputs';
import type { AgentQuestionOutput } from '../agent/types';
import { summariseRuns, type Consensus } from '../uncertainty/consensus';
import { QUESTIONS } from '../../data/assessment';
import type { Directness, Stance } from '../evidence/types';
import type { ModelInputs } from '../opep-model/opep';
import { SCORED_QUESTIONS, type UncertaintyLabel } from '../opep-model/tables';

export interface AnswerValues {
  answer: string | null;
  uncertainty: UncertaintyLabel | null;
  altI: string | null;
  altII: string | null;
  explanation: string;
}

export interface RefReview {
  excluded?: boolean;
  directness?: Directness;
  stance?: Stance;
  comment?: string;
}

export type ReviewStatus = 'pending' | 'accepted' | 'modified';

export interface QuestionReview {
  status: ReviewStatus;
  values: AnswerValues | null;
  comment: string;
  refReviews: Record<string, RefReview>;
}

export interface AuditEntry {
  ts: string;
  by: string;
  target: string;
  action: string;
  from?: string;
  to?: string;
}

export interface State {
  analyst: string;
  reviews: Record<string, QuestionReview>;
  summary: Record<string, string>;
  approved: { by: string; at: string } | null;
  audit: AuditEntry[];
}

type Field = keyof AnswerValues;

export type Action =
  | { type: 'accept'; id: string }
  | { type: 'acceptAll' }
  | { type: 'set'; id: string; field: Field; value: string | null }
  | { type: 'comment'; id: string; text: string }
  | { type: 'revert'; id: string }
  | { type: 'refReview'; id: string; refId: string; patch: RefReview; describe: string }
  | { type: 'summary'; key: string; value: string; from: string }
  | { type: 'approve' }
  | { type: 'unapprove' }
  | { type: 'analyst'; name: string }
  | { type: 'reset' };

// ------------------------------------------------------------ AI suggestion

export interface Suggestion extends AnswerValues {
  consensus: Consensus;
  output: AgentQuestionOutput;
}

export const SUGGESTIONS: Record<string, Suggestion> = Object.fromEntries(
  QUESTIONS.map((q) => {
    const output = AGENT_OUTPUTS[q.id];
    const c = summariseRuns(output);
    return [q.id, { answer: c.answer, uncertainty: c.label, altI: c.altI, altII: c.altII, explanation: c.explanation, consensus: c, output }];
  }),
);

// ------------------------------------------------------------ reducer

const STORAGE_KEY = 'opep-prototype-v1';

function initial(): State {
  return {
    analyst: 'Analyst',
    reviews: Object.fromEntries(QUESTIONS.map((q) => [q.id, { status: 'pending', values: null, comment: '', refReviews: {} }])),
    summary: {},
    approved: null,
    audit: [],
  };
}

function load(): State {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...initial(), ...JSON.parse(raw) };
  } catch {
    /* ignore */
  }
  return initial();
}

const show = (v: string | null | undefined) => (v == null || v === '' ? '—' : v.length > 80 ? v.slice(0, 77) + '…' : v);

function aiValues(id: string): AnswerValues {
  const s = SUGGESTIONS[id];
  return { answer: s.answer, uncertainty: s.uncertainty, altI: s.altI, altII: s.altII, explanation: s.explanation };
}

function reducer(state: State, action: Action): State {
  const now = new Date().toISOString();
  const log = (target: string, act: string, from?: string, to?: string): AuditEntry => ({ ts: now, by: state.analyst, target, action: act, from, to });
  const withdraw = (s: State): State =>
    s.approved ? { ...s, approved: null, audit: [...s.audit, log('Assessment', 'Approval withdrawn (assessment changed after approval)')] } : s;

  switch (action.type) {
    case 'accept': {
      const r = state.reviews[action.id];
      const s = SUGGESTIONS[action.id];
      return withdraw({
        ...state,
        reviews: { ...state.reviews, [action.id]: { ...r, status: 'accepted', values: aiValues(action.id) } },
        audit: [...state.audit, log(action.id, 'Accepted AI suggestion', undefined, `${s.answer} / ${s.uncertainty}`)],
      });
    }
    case 'acceptAll': {
      const reviews = { ...state.reviews };
      const audit = [...state.audit];
      for (const q of QUESTIONS) {
        if (reviews[q.id].status !== 'pending') continue;
        reviews[q.id] = { ...reviews[q.id], status: 'accepted', values: aiValues(q.id) };
        audit.push(log(q.id, 'Accepted AI suggestion (bulk)', undefined, `${SUGGESTIONS[q.id].answer} / ${SUGGESTIONS[q.id].uncertainty}`));
      }
      return withdraw({ ...state, reviews, audit });
    }
    case 'set': {
      const r = state.reviews[action.id];
      const base = r.values ?? aiValues(action.id);
      const from = base[action.field] as string | null;
      if (from === action.value) return state;
      const values = { ...base, [action.field]: action.value } as AnswerValues;
      return withdraw({
        ...state,
        reviews: { ...state.reviews, [action.id]: { ...r, status: 'modified', values } },
        audit: [...state.audit, log(action.id, `Changed ${FIELD_NAMES[action.field]}`, show(from), show(action.value))],
      });
    }
    case 'comment': {
      const r = state.reviews[action.id];
      if (r.comment === action.text) return state;
      return {
        ...state,
        reviews: { ...state.reviews, [action.id]: { ...r, comment: action.text } },
        audit: [...state.audit, log(action.id, 'Analyst comment', show(r.comment), show(action.text))],
      };
    }
    case 'revert': {
      const r = state.reviews[action.id];
      return withdraw({
        ...state,
        reviews: { ...state.reviews, [action.id]: { ...r, status: 'pending', values: null } },
        audit: [...state.audit, log(action.id, 'Reverted to AI suggestion (unreviewed)')],
      });
    }
    case 'refReview': {
      const r = state.reviews[action.id];
      const prev = r.refReviews[action.refId] ?? {};
      return withdraw({
        ...state,
        reviews: {
          ...state.reviews,
          [action.id]: { ...r, refReviews: { ...r.refReviews, [action.refId]: { ...prev, ...action.patch } } },
        },
        audit: [...state.audit, log(`${action.id} · ${action.refId}`, action.describe)],
      });
    }
    case 'summary':
      return withdraw({
        ...state,
        summary: { ...state.summary, [action.key]: action.value },
        audit: [...state.audit, log(`Summary ${action.key}`, 'Changed answer', show(action.from), show(action.value))],
      });
    case 'approve':
      return { ...state, approved: { by: state.analyst, at: now }, audit: [...state.audit, log('Assessment', 'Approved by analyst')] };
    case 'unapprove':
      return { ...state, approved: null, audit: [...state.audit, log('Assessment', 'Approval withdrawn')] };
    case 'analyst':
      return { ...state, analyst: action.name };
    case 'reset':
      return initial();
  }
}

export const FIELD_NAMES: Record<Field, string> = {
  answer: 'answer',
  uncertainty: 'uncertainty label',
  altI: 'Alternate Choice I',
  altII: 'Alternate Choice II',
  explanation: 'explanation',
};

// ------------------------------------------------------------ selectors

export function effectiveValues(state: State, id: string): AnswerValues {
  return state.reviews[id]?.values ?? aiValues(id);
}

export function modelInputs(state: State, source: 'effective' | 'ai' = 'effective'): ModelInputs {
  return Object.fromEntries(
    SCORED_QUESTIONS.map((id) => {
      const v = source === 'ai' ? aiValues(id) : effectiveValues(state, id);
      return [id, { answer: v.answer, uncertainty: v.uncertainty, altI: v.altI, altII: v.altII }];
    }),
  );
}

export function reviewProgress(state: State) {
  const reviewed = QUESTIONS.filter((q) => state.reviews[q.id].status !== 'pending').length;
  return { reviewed, total: QUESTIONS.length, done: reviewed === QUESTIONS.length };
}

// ------------------------------------------------------------ context

const Ctx = createContext<{ state: State; dispatch: (a: Action) => void } | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, load);
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage unavailable: state lives for this page view only */
    }
  }, [state]);
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error('StoreProvider missing');
  return v;
}
