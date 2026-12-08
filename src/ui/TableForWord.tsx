import { Fragment } from 'react';
import { ASSESSMENT, FIXED_ALTERNATES, QUESTIONS, SECTIONS } from '../data/assessment';
import { questionScore } from '../modules/opep-model/opep';
import { buildRecord, download, toCsv } from '../modules/report/export';
import { effectiveValues, useStore } from '../modules/review/store';
import { StatusTag } from './common';

export function TableForWord() {
  const { state } = useStore();
  const env = (state.summary['1b'] ?? 'no') === 'yes';
  const slug = ASSESSMENT.summary.pest.scientificName.split(' ').slice(0, 2).join('_');
  return (
    <div className="sheet">
      <div className="row no-print" style={{ marginBottom: 8 }}>
        <button className="btn" onClick={() => download(`${slug}_OPEP_assessment.json`, JSON.stringify(buildRecord(state), null, 2), 'application/json')}>
          Export full record (JSON: AI + analyst + model + audit)
        </button>
        <button className="btn" onClick={() => download(`${slug}_OPEP_table.csv`, toCsv(buildRecord(state)), 'text/csv')}>Export table (CSV)</button>
        <button className="btn" onClick={() => window.print()}>Print / save as PDF</button>
        <button
          className="btn"
          title="For viewers where downloads are blocked"
          onClick={() => navigator.clipboard?.writeText(JSON.stringify(buildRecord(state), null, 2)).catch(() => undefined)}
        >
          Copy JSON
        </button>
        {!state.approved && <span className="small" style={{ color: 'var(--guidance)' }}>Not approved: this table is a draft.</span>}
      </div>
      <table className="xl print-table" style={{ width: 1198 }}>
        <colgroup>
          <col style={{ width: 50 }} />
          <col style={{ width: 360 }} />
          <col style={{ width: 52 }} />
          <col style={{ width: 60 }} />
          <col style={{ width: 52 }} />
          <col style={{ width: 52 }} />
          <col style={{ width: 52 }} />
          <col style={{ width: 520 }} />
        </colgroup>
        <tbody>
          <tr><td style={{ fontWeight: 700 }}>Pest:</td><td colSpan={7}><i>{ASSESSMENT.summary.pest.scientificName}</i></td></tr>
          {SECTIONS.map((sec) => (
            <Fragment key={sec}>
              <tr className="bar"><td className="barcell" colSpan={8}>{sec}</td></tr>
              <tr className="subhdr" key={`${sec}-h`}>
                <td>#</td><td>Question</td><td>Ans.</td><td>Uncert.</td><td>Alt. I</td><td>Alt. II</td><td>Score</td><td>Comments/ Evidence</td>
              </tr>
              {QUESTIONS.filter((q) => q.section === sec).map((q) => {
                const v = effectiveValues(state, q.id);
                const fixed = FIXED_ALTERNATES.has(q.id);
                return (
                  <tr key={q.id}>
                    <td>{q.id}</td>
                    <td style={{ fontSize: 13 }}>{q.text} <StatusTag status={state.reviews[q.id].status} /></td>
                    <td className="center">{v.answer}</td>
                    <td className="center">{v.uncertainty}</td>
                    <td className="center">{fixed ? 'N/A' : v.altI}</td>
                    <td className="center">{fixed ? 'N/A' : v.altII}</td>
                    <td className="num">{q.id === 'D9e' ? '' : questionScore(q.id, v.answer, { environmentalPest: env })}</td>
                    <td style={{ fontSize: 12.5 }}>{v.explanation}</td>
                  </tr>
                );
              })}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
