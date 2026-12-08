import { useState } from 'react';
import { QUESTIONS } from '../data/assessment';
import { BANDS, DIRECTNESS, QUALITY, RUBRIC_TEXT } from '../modules/evidence/rubric';
import { WORKBOOK_REFERENCES } from '../modules/retrieval/workbookSource';
import { effectiveValues, useStore } from '../modules/review/store';
import { bandClass, EvidenceChip, questionEvidence, type QuestionEvidence } from './common';

export function EvidenceSheet({ onOpenQuestion }: { onOpenQuestion: (id: string) => void }) {
  const { state } = useStore();
  const [filter, setFilter] = useState<string | null>(null);

  const evs: Record<string, QuestionEvidence> = Object.fromEntries(
    QUESTIONS.map((q) => [q.id, questionEvidence(q.id, state.reviews[q.id], effectiveValues(state, q.id).explanation)]),
  );

  const byRef = new Map<string, { qid: string; weight: number; excluded: boolean; stance: string; directness: string }[]>();
  for (const q of QUESTIONS)
    for (const l of evs[q.id].links)
      byRef.set(l.link.refId, [
        ...(byRef.get(l.link.refId) ?? []),
        { qid: q.id, weight: l.weight, excluded: l.excluded, stance: l.stance, directness: state.reviews[q.id].refReviews[l.link.refId]?.directness ?? l.link.directness },
      ]);

  const refs = WORKBOOK_REFERENCES.filter((r) => !filter || byRef.get(r.id)?.some((x) => x.qid === filter))
    .map((r) => ({ r, links: byRef.get(r.id) ?? [] }))
    .sort((a, b) => Math.max(0, ...b.links.map((l) => l.weight)) - Math.max(0, ...a.links.map((l) => l.weight)));

  return (
    <div className="sheet">
      <h1>References & Evidence</h1>
      <div className="note">
        <b>Module 1.</b> In this prototype the references come from the References sheet of the cleared Dickeya workbook. Each is linked to the
        questions whose evidence text cites it. A live retrieval agent will add sources from CrossRef, PubMed, EPPO and CABI. Weights follow
        the written rubric below. The analyst can exclude a reference or change its directness or stance from the question panel.
      </div>

      <h3 style={{ margin: '14px 0 6px' }}>Evidence strength by question</h3>
      <div className="heatstrip">
        {QUESTIONS.map((q) => {
          const ev = evs[q.id];
          const cls = ev.score == null ? (ev.absence ? 'ev-none' : 'ev-weak') : bandClass(ev.score);
          return (
            <button
              key={q.id}
              className={`${cls} ${filter === q.id ? 'sel' : ''}`}
              title={`${q.id}: ${ev.score == null ? (ev.absence ? 'no evidence found (absence answer)' : 'no supporting reference') : `strength ${ev.score}`}${ev.conflicting ? ', mixed evidence' : ''}${ev.expertSuggested ? ', expert judgement suggested' : ''}`}
              onClick={() => setFilter(filter === q.id ? null : q.id)}
            >
              {q.id}
              {ev.conflicting ? ' ⚑' : ''}
              <div style={{ fontSize: 11 }}>{ev.score ?? '—'}</div>
            </button>
          );
        })}
      </div>
      <div className="legend" style={{ marginTop: 6 }}>
        {BANDS.map((b) => (
          <span key={b.key} className="row" style={{ gap: 3 }}><span className={`dot ev-${b.key}`} /> {b.label} {b.key === 'strong' ? '≥ 75' : b.key === 'moderate' ? '50–74' : '< 50'}</span>
        ))}
        <span className="row" style={{ gap: 3 }}><span className="dot ev-none" /> No evidence found (OPEP absence answer)</span>
        <span>⚑ mixed: some references qualify or contradict</span>
        <span>Click a question to filter the references; double-click to open it.</span>
      </div>
      {filter && (
        <div className="row" style={{ marginTop: 6 }}>
          <span>Showing references for <b>{filter}</b>.</span>
          <button className="btn" onClick={() => onOpenQuestion(filter)}>Open {filter} in Impact Potential</button>
          <button className="btn link" onClick={() => setFilter(null)}>show all</button>
        </div>
      )}

      <table className="xl" style={{ width: 1218, marginTop: 10 }}>
        <colgroup>
          <col style={{ width: 46 }} />
          <col style={{ width: 520 }} />
          <col style={{ width: 170 }} />
          <col style={{ width: 52 }} />
          <col style={{ width: 360 }} />
          <col style={{ width: 70 }} />
        </colgroup>
        <tbody>
          <tr className="bar">
            <td className="barcell">ID</td>
            <td className="barcell">References cited</td>
            <td className="barcell">Source type (quality pts)</td>
            <td className="barcell">Year</td>
            <td className="barcell">Linked questions (weight per link)</td>
            <td className="barcell">Source</td>
          </tr>
          {refs.map(({ r, links }) => (
            <tr key={r.id}>
              <td className="small">{r.id}</td>
              <td style={{ fontSize: 13 }}>
                <b>{r.shortCite}</b>
                {!r.pestSpecific && <span className="small muted"> · {r.relatedOrganism ? 'related organism' : 'not pest-specific'}</span>}
                <div>{r.citation}</div>
              </td>
              <td className="small">{QUALITY[r.sourceType].label} ({QUALITY[r.sourceType].points})</td>
              <td className="num">{r.year}</td>
              <td>
                <div className="row" style={{ gap: 4 }}>
                  {links.length === 0 && <span className="small muted">Not cited in Impact Potential (used in the Summary sheet)</span>}
                  {links.map((l) => (
                    <button
                      key={l.qid}
                      className="btn link"
                      style={{ textDecoration: 'none' }}
                      onClick={() => onOpenQuestion(l.qid)}
                      title={`${l.qid}: ${DIRECTNESS[l.directness as keyof typeof DIRECTNESS].label}, ${l.stance}${l.excluded ? ', excluded by analyst' : ''}`}
                    >
                      <EvidenceChip weight={l.excluded ? null : l.weight} label={`${l.qid}${l.stance !== 'supports' ? ' ⚑' : ''}${l.excluded ? ' ✗' : ''}`} />
                    </button>
                  ))}
                </div>
              </td>
              <td><a href={r.url} target="_blank" rel="noreferrer">open ↗</a></td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3 style={{ margin: '18px 0 6px' }}>How evidence weights are calculated</h3>
      <div className="grid-2">
        <table className="mini" style={{ width: 420 }}>
          <thead><tr><th>Quality (source type)</th><th>Points</th></tr></thead>
          <tbody>{Object.values(QUALITY).map((x) => <tr key={x.label}><td>{x.label}<div className="small">{x.rule}</div></td><td>{x.points}</td></tr>)}</tbody>
        </table>
        <table className="mini" style={{ width: 420 }}>
          <thead><tr><th>Directness</th><th>Points</th></tr></thead>
          <tbody>{Object.values(DIRECTNESS).map((x) => <tr key={x.label}><td>{x.label}<div className="small">{x.rule}</div></td><td>{x.points}</td></tr>)}</tbody>
        </table>
      </div>
      <ul style={{ fontSize: 13 }}>{RUBRIC_TEXT.map((t) => <li key={t}>{t}</li>)}</ul>
    </div>
  );
}
