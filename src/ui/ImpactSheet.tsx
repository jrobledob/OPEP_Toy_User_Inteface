import { Fragment, useEffect } from 'react';
import { ASSESSMENT, FIXED_ALTERNATES, QUESTIONS, SECTIONS, QUESTION_BY_ID, type Question } from '../data/assessment';
import { questionScore } from '../modules/opep-model/opep';
import { effectiveValues, SUGGESTIONS, useStore } from '../modules/review/store';
import { LabelBar, questionEvidence, StatusTag, StrengthChip } from './common';

const COLS = [
  { k: 'A', w: 44 }, { k: 'B', w: 44 }, { k: 'C', w: 430 }, { k: 'D', w: 74 }, { k: 'E', w: 64 }, { k: 'F', w: 74 },
  { k: 'G', w: 74 }, { k: 'H', w: 48 }, { k: 'I', w: 118 }, { k: 'J', w: 120 }, { k: 'K', w: 380 }, { k: 'L', w: 220 },
];

export function ImpactSheet({ selected, onSelect }: { selected: string | null; onSelect: (id: string) => void }) {
  const { state } = useStore();
  const env = (state.summary['1b'] ?? 'no') === 'yes';
  useEffect(() => {
    if (selected) document.getElementById(`row-${selected}`)?.scrollIntoView({ block: 'nearest' });
  }, [selected]);
  let excelRow = 3;

  const header = (title: string) => (
    <>
      <tr className="bar">
        <td className="rowhdr">{++excelRow}</td>
        <td className="barcell" colSpan={2}>{title}</td>
        <td className="barcell" colSpan={COLS.length - 2} />
      </tr>
      <tr className="subhdr">
        <td className="rowhdr">{++excelRow}</td>
        <td />
        <td />
        <td />
        <td>select one:</td>
        <td>Uncert.</td>
        <td>Alternate Choice I</td>
        <td>Alternate Choice II</td>
        <td>Score</td>
        <td style={{ color: 'var(--ai)' }}>AI runs: label spread</td>
        <td style={{ color: 'var(--ai)' }}>Evidence strength</td>
        <td>Comments/ Evidence</td>
        <td>
          Analyst comments
          <div className="guidance">Changes are logged against the AI suggestion.</div>
        </td>
      </tr>
    </>
  );

  const row = (q: Question) => {
    const review = state.reviews[q.id];
    const v = effectiveValues(state, q.id);
    const ai = SUGGESTIONS[q.id];
    const pending = review.status === 'pending';
    const fixedAlt = FIXED_ALTERNATES.has(q.id);
    const score = q.id === 'D9e' ? null : questionScore(q.id, v.answer, { environmentalPest: env });
    const ev = questionEvidence(q.id, review, v.explanation);
    const cellCls = (field: 'answer' | 'uncertainty' | 'altI' | 'altII') => {
      if (pending) return 'ai-cell center';
      return v[field] !== ai[field] ? 'human-cell changed-cell center' : 'human-cell center';
    };
    const tip = (field: 'answer' | 'uncertainty' | 'altI' | 'altII') =>
      !pending && v[field] !== ai[field] ? `AI suggested: ${ai[field] ?? '—'}` : undefined;
    const isSub = q.id.startsWith('D9');
    return (
      <tr key={q.id} id={`row-${q.id}`} className={`qrow ${selected === q.id ? 'selected' : ''}`} onClick={() => onSelect(q.id)}>
        <td className="rowhdr">{++excelRow}</td>
        <td className="small">{q.preId}</td>
        <td>{isSub ? '' : q.id}</td>
        <td>
          <div className="qtext">
            {q.text} <StatusTag status={review.status} />
          </div>
          {!isSub && (
            <ul className="opts">
              {q.options.map((o, i) => (
                <li key={i}>[{o.code === 'na' ? 'N/A' : o.code}] {o.label}</li>
              ))}
            </ul>
          )}
          <div className="guidance">{q.guidance}</div>
        </td>
        <td className={cellCls('answer')} title={tip('answer')}>{v.answer}</td>
        <td className={cellCls('uncertainty')} title={tip('uncertainty')}>{v.uncertainty}</td>
        {fixedAlt ? <td className="na center">N/A</td> : <td className={cellCls('altI')} title={tip('altI')}>{v.altI}</td>}
        {fixedAlt ? <td className="na center">N/A</td> : <td className={cellCls('altII')} title={tip('altII')}>{v.altII}</td>}
        <td className="num">{score ?? ''}</td>
        <td>
          <LabelBar labels={ai.consensus.labels} />
          <div className={`small agree-${ai.consensus.agreement}`} style={{ marginTop: 3 }}>
            {ai.consensus.agreement} agreement · {Math.round(ai.consensus.answerAgreement * 100)}% same answer
          </div>
        </td>
        <td>
          <StrengthChip ev={ev} />
          <div className="small" style={{ marginTop: 3 }}>{ev.links.length} ref{ev.links.length === 1 ? '' : 's'}</div>
        </td>
        <td>
          <div className={`ev-text ${pending ? 'ai' : ''}`}>{v.explanation}</div>
        </td>
        <td>
          <div className="reviewer">{review.comment}</div>
        </td>
      </tr>
    );
  };

  const d9 = QUESTION_BY_ID['D9a'].parent!;

  return (
    <div>
      <table className="xl" style={{ width: 34 + COLS.reduce((s, c) => s + c.w, 0) }}>
        <colgroup>
          <col style={{ width: 34 }} />
          {COLS.map((c) => (
            <col key={c.k} style={{ width: c.w }} />
          ))}
        </colgroup>
        <thead className="colhdr">
          <tr>
            <th />
            {COLS.map((c) => (
              <th key={c.k}>{c.k}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="rowhdr">1</td>
            <td />
            <td style={{ fontWeight: 700 }}>Pest:</td>
            <td colSpan={COLS.length - 2}>{ASSESSMENT.summary.pest.scientificName}</td>
          </tr>
          <tr>
            <td className="rowhdr">2</td>
            <td colSpan={COLS.length} />
          </tr>
          {SECTIONS.map((sec) => (
            <Fragment key={sec}>
              {header(sec)}
              {QUESTIONS.filter((q) => q.section === sec).map((q) => (
                <Fragment key={q.id}>
                  {q.id === 'D9a' && (
                    <tr>
                      <td className="rowhdr">{++excelRow}</td>
                      <td className="small">dp9</td>
                      <td>D9</td>
                      <td>
                        <div className="qtext">{d9.text}</div>
                        <ul className="opts">
                          {QUESTION_BY_ID['D9a'].options.map((o, i) => (
                            <li key={i}>[{o.code}] {o.label}</li>
                          ))}
                        </ul>
                        <div className="guidance">{d9.guidance}</div>
                      </td>
                      <td colSpan={COLS.length - 3} />
                    </tr>
                  )}
                  {row(q)}
                </Fragment>
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
