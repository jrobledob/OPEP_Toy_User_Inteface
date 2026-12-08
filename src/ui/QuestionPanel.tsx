import { useEffect, useState } from 'react';
import { answerChoices, FIXED_ALTERNATES, optionLabel, QUESTION_BY_ID, QUESTIONS } from '../data/assessment';
import { DIRECTNESS, QUALITY, RUBRIC_TEXT } from '../modules/evidence/rubric';
import type { Directness, Stance } from '../modules/evidence/types';
import { MAX_UNIFORM, UNCERTAINTY_LABELS, UNCERTAINTY_NAMES, type UncertaintyLabel } from '../modules/opep-model/tables';
import { questionScore } from '../modules/opep-model/opep';
import { REFERENCE_BY_ID } from '../modules/retrieval/workbookSource';
import { effectiveValues, SUGGESTIONS, useStore, type AnswerValues } from '../modules/review/store';
import { CONSENSUS_RULE } from '../modules/uncertainty/consensus';
import { EvidenceChip, labelName, pct, questionEvidence, StatusTag, StrengthChip } from './common';

const STANCES: Record<Stance, string> = {
  supports: 'Supports the answer',
  qualifies: 'Qualifies (raises uncertainty / points to an alternate)',
  contradicts: 'Contradicts the answer',
};

export function QuestionPanel({ id, onClose, onNavigate }: { id: string; onClose: () => void; onNavigate: (id: string) => void }) {
  const { state, dispatch } = useStore();
  const q = QUESTION_BY_ID[id];
  const ai = SUGGESTIONS[id];
  const review = state.reviews[id];
  const v = effectiveValues(state, id);
  const env = (state.summary['1b'] ?? 'no') === 'yes';
  const ev = questionEvidence(id, review, v.explanation);
  const c = ai.consensus;
  const idx = QUESTIONS.findIndex((x) => x.id === id);
  const choices = answerChoices(q);
  const fixedAlt = FIXED_ALTERNATES.has(id);
  const history = state.audit.filter((a) => a.target === id || a.target.startsWith(`${id} ·`)).slice().reverse();

  const [explanation, setExplanation] = useState(v.explanation);
  const [comment, setComment] = useState(review.comment);
  useEffect(() => {
    setExplanation(v.explanation);
    setComment(review.comment);
  }, [id, v.explanation, review.comment]);

  const set = (field: keyof AnswerValues, value: string | null) => dispatch({ type: 'set', id, field, value });
  const maxIssue = v.uncertainty === 'max' && MAX_UNIFORM[id] && v.answer !== '?';

  const changed = (field: keyof AnswerValues) => review.status !== 'pending' && v[field] !== ai[field];

  return (
    <aside className="panel" aria-label={`Question ${id}`}>
      <header>
        <h2>
          {id}
          <StatusTag status={review.status} />
          <span className="small muted" style={{ fontWeight: 400 }}>{q.section}</span>
          <span className="row" style={{ marginLeft: 'auto', gap: 4 }}>
            <button className="btn" disabled={idx === 0} onClick={() => onNavigate(QUESTIONS[idx - 1].id)} aria-label="Previous question">‹</button>
            <button className="btn" disabled={idx === QUESTIONS.length - 1} onClick={() => onNavigate(QUESTIONS[idx + 1].id)} aria-label="Next question">›</button>
            <button className="close" onClick={onClose} aria-label="Close">×</button>
          </span>
        </h2>
      </header>

      <section>
        {q.parent && <div className="small" style={{ marginBottom: 4 }}><b>D9.</b> {q.parent.text}</div>}
        <div className="qtext">{q.text}</div>
        <ul className="opts">
          {q.options.map((o, i) => (
            <li key={i}>[{o.code === 'na' ? 'N/A' : o.code}] {o.label}</li>
          ))}
        </ul>
        <div className="guidance">{q.guidance}</div>
      </section>

      <section>
        <h3>AI suggestion <span className="tag ai">SIMULATED</span></h3>
        <div className="box-ai">
          <div className="who">Preliminary assessment, consensus of {c.n} independent runs</div>
          <div className="kv">
            <span className="k">Answer</span>
            <span><b>{ai.answer}</b> {optionLabel(q, ai.answer) && <span className="small">({optionLabel(q, ai.answer)})</span>}</span>
            <span className="k">Uncertainty</span>
            <span><b>{labelName(ai.uncertainty)}</b></span>
            {!fixedAlt && (
              <>
                <span className="k">Alternates I / II</span>
                <span>{ai.altI ?? '—'} / {ai.altII ?? '—'}</span>
              </>
            )}
            <span className="k">Score if accepted</span>
            <span>{id === 'D9e' ? 'not scored' : questionScore(id, ai.answer, { environmentalPest: env })}</span>
          </div>
          <div style={{ marginTop: 6, fontSize: 13, whiteSpace: 'pre-wrap' }}>{ai.explanation}</div>
          <div className="small" style={{ marginTop: 6 }}>{ai.output.provenance.note}</div>
          <div className="row" style={{ marginTop: 8 }}>
            <button className="btn primary" onClick={() => dispatch({ type: 'accept', id })} disabled={review.status === 'accepted'}>
              {review.status === 'accepted' ? 'Accepted' : 'Accept AI suggestion'}
            </button>
            {review.status !== 'pending' && (
              <button className="btn" onClick={() => dispatch({ type: 'revert', id })}>Revert to AI (unreviewed)</button>
            )}
          </div>
        </div>
      </section>

      <section>
        <h3>
          Consistency of the AI across runs <span className="hint">how often independent runs agreed. This is not evidence strength.</span>
        </h3>
        <div className="grid-2" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <table className="mini">
            <thead>
              <tr><th>Uncertainty label</th><th>Independent runs</th></tr>
            </thead>
            <tbody>
              {UNCERTAINTY_LABELS.map((l) => {
                const d = c.labels.find((x) => x.value === l);
                return (
                  <tr key={l} style={{ fontWeight: l === c.label ? 700 : 400 }}>
                    <td><span className={`dot lbl-${l}`} style={{ borderRadius: 0 }} /> {l} <span className="small">({UNCERTAINTY_NAMES[l]})</span></td>
                    <td>
                      <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                        <div style={{ width: 70, height: 10, border: '1px solid #ccc' }}>
                          <div className={`lbl-${l}`} style={{ width: `${(d?.share ?? 0) * 100}%`, height: '100%' }} />
                        </div>
                        {pct(d?.share ?? 0)}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <table className="mini">
            <thead>
              <tr><th>Answer</th><th>Independent runs</th></tr>
            </thead>
            <tbody>
              {c.answers.map((a) => (
                <tr key={a.value} style={{ fontWeight: a.value === c.answer ? 700 : 400 }}>
                  <td>{a.value}</td>
                  <td>{a.count} of {c.n} ({pct(a.share)})</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ marginTop: 8, fontSize: 13 }}>
          <b>Final suggested label: {labelName(c.label)}</b> · <span className={`agree-${c.agreement}`}><b>{c.agreement} agreement</b></span>
        </div>
        <div style={{ fontSize: 13, marginTop: 4 }}>{c.reasoning}</div>
        <details style={{ marginTop: 6 }}>
          <summary className="small">Each run</summary>
          <div className="runs-grid" style={{ marginTop: 4 }}>
            {ai.output.runs.map((r) => (
              <div key={r.run} title={r.explanation.slice(0, 200)}>
                #{r.run}
                <b>{r.answer}</b>
                <span className={`lbl-${r.uncertainty}`} style={{ color: '#fff', padding: '0 3px', fontSize: 10 }}>{r.uncertainty}</span>
              </div>
            ))}
          </div>
          <ul className="small" style={{ paddingLeft: 16 }}>
            {CONSENSUS_RULE.map((r) => <li key={r}>{r}</li>)}
          </ul>
        </details>
      </section>

      <section>
        <h3>
          Evidence strength <span className="hint">how well the references support the answer</span>
        </h3>
        <div className="row" style={{ marginBottom: 6 }}>
          <StrengthChip ev={ev} />
          <span className="small">
            {ev.topMean != null
              ? `mean of best ${Math.min(3, ev.supporting)} = ${ev.topMean} × quantity factor ${ev.quantityFactor} (${ev.supporting} supporting)`
              : 'no supporting reference'}
            {ev.qualifying > 0 && ` · ${ev.qualifying} qualifying`}
            {ev.excluded > 0 && ` · ${ev.excluded} excluded by analyst`}
          </span>
        </div>
        {ev.expertSuggested && (
          <div className="note warn" style={{ margin: '4px 0 8px' }}>Expert judgement suggested: the evidence is weak, mixed or missing.</div>
        )}
        {ev.links.length === 0 && <div className="small">The agent cited no references for this question.</div>}
        {[...ev.links]
          .sort((a, b) => Number(a.excluded) - Number(b.excluded) || b.weight - a.weight)
          .map((l) => {
            const r = REFERENCE_BY_ID[l.link.refId];
            const rr = review.refReviews[l.link.refId] ?? {};
            const dispatchRef = (patch: object, describe: string) =>
              dispatch({ type: 'refReview', id, refId: l.link.refId, patch, describe });
            return (
              <div key={l.link.refId} className={`ref-card ${l.excluded ? 'excluded' : ''}`}>
                <div className="head">
                  <EvidenceChip weight={l.excluded ? null : l.weight} label={l.excluded ? 'Excluded' : undefined} />
                  <b>{r.shortCite}</b>
                  <span className="small">{QUALITY[r.sourceType].label}</span>
                  {l.stance !== 'supports' && !l.excluded && <span className="chip mixed">{l.stance === 'qualifies' ? 'qualifies' : 'contradicts'}</span>}
                  {l.overridden && <span className="tag mod">ANALYST</span>}
                  <a href={r.url} target="_blank" rel="noreferrer" style={{ marginLeft: 'auto', fontSize: 12 }}>open source ↗</a>
                </div>
                <div className="quote">“{l.link.quote}”</div>
                <div className="small"><b>Why selected:</b> {l.link.rationale}</div>
                <div className="breakdown" style={{ marginTop: 4 }}>
                  <span>Quality {l.breakdown.quality}</span>
                  <span>+ Directness {l.breakdown.directness}</span>
                  <span>= {l.weight}</span>
                  <span className="muted">{STANCES[l.stance]}</span>
                  <span />
                </div>
                <details style={{ marginTop: 4 }}>
                  <summary className="small">Review this reference</summary>
                  <div className="row" style={{ marginTop: 4 }}>
                    <label className="row small">
                      <input
                        type="checkbox"
                        checked={!!rr.excluded}
                        onChange={(e) => dispatchRef({ excluded: e.target.checked }, e.target.checked ? 'Marked reference as NOT supporting the question' : 'Re-included reference')}
                      />
                      Does not support this question
                    </label>
                    <label className="field">
                      Directness
                      <select
                        value={rr.directness ?? l.link.directness}
                        onChange={(e) => dispatchRef({ directness: e.target.value as Directness }, `Changed directness to ${e.target.value}`)}
                      >
                        {Object.entries(DIRECTNESS).map(([k, d]) => (
                          <option key={k} value={k}>{d.label} ({d.points})</option>
                        ))}
                      </select>
                    </label>
                    <label className="field">
                      Stance
                      <select value={l.stance} onChange={(e) => dispatchRef({ stance: e.target.value as Stance }, `Changed stance to ${e.target.value}`)}>
                        {Object.entries(STANCES).map(([k, s]) => (
                          <option key={k} value={k}>{s}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <input
                    style={{ width: '100%', marginTop: 4 }}
                    placeholder="Comment on this reference…"
                    defaultValue={rr.comment ?? ''}
                    onBlur={(e) => e.target.value !== (rr.comment ?? '') && dispatchRef({ comment: e.target.value }, `Comment: ${e.target.value}`)}
                  />
                  <div className="small muted" style={{ marginTop: 4 }}>{r.citation}</div>
                </details>
                {l.comment && <div className="small" style={{ marginTop: 3 }}><b>Analyst:</b> {l.comment}</div>}
              </div>
            );
          })}
        <details>
          <summary className="small">How evidence weights are calculated</summary>
          <ul className="small" style={{ paddingLeft: 16 }}>
            {RUBRIC_TEXT.map((t) => <li key={t}>{t}</li>)}
          </ul>
        </details>
      </section>

      <section>
        <h3>Analyst decision <span className="hint">final values sent to the OPEP model</span></h3>
        <div className="box-human">
          <div className="who">{review.status === 'pending' ? 'Not reviewed yet: values below are the AI suggestion' : `Reviewed by ${state.analyst}`}</div>
          <div className="row">
            <label className="field">
              select one
              <select value={v.answer ?? ''} onChange={(e) => set('answer', e.target.value)} className={changed('answer') ? 'changed' : ''}>
                {choices.map((o) => <option key={o} value={o}>{o === 'na' ? 'N/A' : o}</option>)}
              </select>
            </label>
            <label className="field">
              Uncert.
              <select value={v.uncertainty ?? ''} onChange={(e) => set('uncertainty', e.target.value as UncertaintyLabel)}>
                {UNCERTAINTY_LABELS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </label>
            {!fixedAlt && (
              <>
                <label className="field">
                  Alternate Choice I
                  <select value={v.altI ?? ''} onChange={(e) => set('altI', e.target.value || null)}>
                    <option value="">—</option>
                    {choices.filter((o) => o !== '?').map((o) => <option key={o} value={o}>{o === 'na' ? 'N/A' : o}</option>)}
                  </select>
                </label>
                <label className="field">
                  Alternate Choice II
                  <select value={v.altII ?? ''} onChange={(e) => set('altII', e.target.value || null)}>
                    <option value="">—</option>
                    {choices.filter((o) => o !== '?').map((o) => <option key={o} value={o}>{o === 'na' ? 'N/A' : o}</option>)}
                  </select>
                </label>
              </>
            )}
            <span className="field">
              Score
              <b style={{ fontSize: 14, color: '#000' }}>{id === 'D9e' ? '—' : questionScore(id, v.answer, { environmentalPest: env }) ?? '—'}</b>
            </span>
          </div>
          {maxIssue && <div className="note warn">Uncertainty "max" is only valid with answer "?" for this question. The Excel model returns #N/A otherwise. Approval is blocked until this is changed.</div>}
          {(['answer', 'uncertainty', 'altI', 'altII'] as const).some(changed) && (
            <div className="small" style={{ marginTop: 4 }}>
              Changed from AI:{' '}
              {(['answer', 'uncertainty', 'altI', 'altII'] as const)
                .filter(changed)
                .map((f) => `${f} ${ai[f] ?? '—'} → ${v[f] ?? '—'}`)
                .join('; ')}
            </div>
          )}
          <label className="field" style={{ marginTop: 8 }}>
            Comments/ Evidence (your interpretation; edit freely)
            <textarea rows={6} value={explanation} onChange={(e) => setExplanation(e.target.value)} onBlur={() => set('explanation', explanation)} />
          </label>
          <label className="field" style={{ marginTop: 6 }}>
            Analyst comment (why you agree, disagree or changed something)
            <textarea rows={3} value={comment} onChange={(e) => setComment(e.target.value)} onBlur={() => dispatch({ type: 'comment', id, text: comment })} />
          </label>
        </div>
      </section>

      <section>
        <h3>History for {id}</h3>
        {history.length === 0 ? (
          <div className="small">No changes yet.</div>
        ) : (
          <table className="mini">
            <tbody>
              {history.map((h, i) => (
                <tr key={i}>
                  <td className="small" style={{ whiteSpace: 'nowrap' }}>{new Date(h.ts).toLocaleString()}</td>
                  <td className="small">{h.by}</td>
                  <td className="small">{h.action}{h.from || h.to ? `: ${h.from ?? ''} → ${h.to ?? ''}` : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section>
        <details>
          <summary className="small"><b>Compare with the cleared 2026 Dickeya assessment</b> (for validating the AI)</summary>
          <div className="kv" style={{ marginTop: 6 }}>
            <span className="k">Cleared answer</span>
            <span>{q.cleared.answer} / {q.cleared.uncertainty} {!fixedAlt && `(alt ${q.cleared.altI ?? '—'} / ${q.cleared.altII ?? '—'})`}</span>
            <span className="k">AI matches?</span>
            <span>
              {ai.answer === q.cleared.answer ? 'answer ✓' : 'answer ✗'} · {ai.uncertainty === q.cleared.uncertainty ? 'label ✓' : 'label ✗'}
            </span>
          </div>
          {q.cleared.reviewer && (
            <div className="small" style={{ marginTop: 6, whiteSpace: 'pre-wrap' }}>
              <b>Reviewer comments in the cleared workbook:</b>
              {'\n'}
              {q.cleared.reviewer}
            </div>
          )}
        </details>
      </section>
    </aside>
  );
}
