import { useMemo, useState } from 'react';
import { MODEL_NOTES, runModel, validateInputs, type ScenarioResult } from '../modules/opep-model/opep';
import { COEFFICIENT, ZETA1, ZETA2 } from '../modules/opep-model/tables';
import { modelInputs, reviewProgress, useStore } from '../modules/review/store';
import { Histogram, pct } from './common';

const f = (x: number, d = 6) => x.toFixed(d).replace(/\.?0+$/, '') || '0';

export function useModel() {
  const { state } = useStore();
  const env = (state.summary['1b'] ?? 'no') === 'yes';
  return useMemo(() => {
    const final = runModel(modelInputs(state), { environmentalPest: env });
    const ai = runModel(modelInputs(state, 'ai'), { environmentalPest: env });
    return { final, ai, issues: validateInputs(modelInputs(state)) };
  }, [state, env]);
}

export function ResultsSheet({ scenario }: { scenario: 'mitigated' | 'unmitigated' }) {
  const { state, dispatch } = useStore();
  const { final, ai, issues } = useModel();
  const [preview, setPreview] = useState(false);
  const prog = reviewProgress(state);
  const r: ScenarioResult = final[scenario];
  const a: ScenarioResult = ai[scenario];
  const approved = !!state.approved;

  if (!approved && !preview) {
    return (
      <div className="sheet">
        <div className="note warn" style={{ maxWidth: 720 }}>
          <b>The OPEP model runs on the analyst-approved assessment.</b>
          <p style={{ margin: '6px 0' }}>
            {prog.reviewed} of {prog.total} questions reviewed.{' '}
            {issues.length > 0 && `${issues.length} input issue(s) must be fixed first: ${issues.map((i) => i.id).join(', ')}.`}
          </p>
          <div className="row">
            <button className="btn primary" disabled={!prog.done || issues.length > 0} onClick={() => dispatch({ type: 'approve' })}>
              Approve assessment and run model
            </button>
            <button className="btn" onClick={() => setPreview(true)}>Show draft preview</button>
          </div>
        </div>
      </div>
    );
  }

  const max = Math.max(r.probs.low, r.probs.moderate, r.probs.high);
  return (
    <div className="sheet" style={{ position: 'relative' }}>
      {!approved && (
        <div className="note warn" style={{ maxWidth: 900 }}>
          <b>DRAFT PREVIEW. Not approved.</b> Unreviewed questions use the AI suggestion (simulated). <button className="btn link" onClick={() => setPreview(false)}>hide</button>
        </div>
      )}
      {approved && (
        <div className="note ok" style={{ maxWidth: 900 }}>
          Approved by <b>{state.approved!.by}</b> on {new Date(state.approved!.at).toLocaleString()}. Results use only analyst-approved inputs.
        </div>
      )}
      {r.label === 'Unmitigated' && (
        <div className="small" style={{ marginBottom: 6 }}>Unmitigated scenario: Impact of Current US Conditions (US1–US3) is not included.</div>
      )}
      <div className="grid-2" style={{ opacity: approved ? 1 : 0.85 }}>
        <table className="res">
          <tbody>
            <tr className="title"><td colSpan={2}>Risk Rating and Probabilities</td></tr>
            <tr><td>Pest Damage</td><td className="v">{r.pestDamage}</td></tr>
            <tr><td>Research and Management</td><td className="v">{r.researchManagement}</td></tr>
            <tr><td>raw score sum</td><td className="v">{r.rawScoreSum}</td></tr>
            {r.usConditions != null && <tr><td>Impact of Current US Conditions</td><td className="v">{r.usConditions}</td></tr>}
            <tr><td>zeta1 (Low | Moderate)</td><td className="v">{ZETA1}</td></tr>
            <tr><td>zeta2 (Moderate | High)</td><td className="v">{ZETA2}</td></tr>
            <tr><td>coefficient</td><td className="v">{COEFFICIENT}</td></tr>
            <tr className="blue"><td>Risk Score - OLR fitting</td><td className="v">{f(r.riskScore)}</td></tr>
            <tr><td>Logit1</td><td className="v">{f(r.logit1)}</td></tr>
            <tr><td>Logit2</td><td className="v">{f(r.logit2)}</td></tr>
            <tr className="green"><td>Probability (Low)</td><td className="v" style={{ fontWeight: r.probs.low === max ? 700 : 400 }}>{pct(r.probs.low, 3)}</td></tr>
            <tr className="green"><td>Probability (Moderate)</td><td className="v" style={{ fontWeight: r.probs.moderate === max ? 700 : 400 }}>{pct(r.probs.moderate, 3)}</td></tr>
            <tr className="green"><td>Probability (High)</td><td className="v" style={{ fontWeight: r.probs.high === max ? 700 : 400 }}>{pct(r.probs.high, 3)}</td></tr>
            <tr><td>sum</td><td className="v">{f(r.probs.low + r.probs.moderate + r.probs.high, 3)}</td></tr>
            {r.highProbCI && <tr><td>95% CI for the high prob</td><td className="v">{pct(r.highProbCI.low, 3)} ~ {pct(r.highProbCI.high, 3)}</td></tr>}
            <tr className="red"><td>Predicted Pest Category</td><td className="v">{r.categoryName}</td></tr>
          </tbody>
        </table>
        <table className="res">
          <tbody>
            <tr className="title"><td colSpan={2}>Uncertainty Simulation</td></tr>
            <tr><td>Overall uncertainty</td><td className="v">{f(r.overallUncertainty, 4)}</td></tr>
            <tr><td>Assessment uncertainty</td><td className="v">{r.assessmentUncertainty}</td></tr>
            <tr><td>mean (raw score sum{r.usConditions != null ? ' + Impact of Current US Conditions' : ''})</td><td className="v">{f(r.simulation.meanSum, 2)}</td></tr>
            <tr><td>Max</td><td className="v">{f(r.simulation.max, 4)}</td></tr>
            <tr><td>Min</td><td className="v">{f(r.simulation.min, 4)}</td></tr>
            <tr><td>Median</td><td className="v">{f(r.simulation.median, 4)}</td></tr>
            <tr><td>Standard Deviation</td><td className="v">{f(r.simulation.sd, 4)}</td></tr>
            <tr><td>mean (Risk Score - OLR fitting)</td><td className="v">{f(r.simulation.meanRisk, 4)}</td></tr>
            {r.simulation.percentiles.map((p) => (
              <tr key={p.p}><td>{p.p * 100}th percentile</td><td className="v">{f(p.value, 4)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 style={{ margin: '16px 0 4px' }}>Distribution of simulated risk scores</h3>
      <Histogram
        values={r.simulation.riskScores}
        marks={[
          { x: ZETA1, label: 'ζ1 Low | Moderate', color: '#b07d00' },
          { x: ZETA2, label: 'ζ2 Moderate | High', color: '#c00000' },
          { x: r.riskScore, label: 'assessment', color: '#000' },
        ]}
        width={720}
      />

      <h3 style={{ margin: '16px 0 4px' }}>AI suggestion vs analyst-approved inputs</h3>
      <table className="mini" style={{ width: 640 }}>
        <thead><tr><th /><th>All AI suggestions (simulated)</th><th>Analyst-approved</th></tr></thead>
        <tbody>
          <tr><td>Raw score sum{r.usConditions != null ? ' + US' : ''}</td><td>{a.rawScoreSum + (a.usConditions ?? 0)}</td><td>{r.rawScoreSum + (r.usConditions ?? 0)}</td></tr>
          <tr><td>P(Low) / P(Moderate) / P(High)</td><td>{pct(a.probs.low, 1)} / {pct(a.probs.moderate, 1)} / {pct(a.probs.high, 1)}</td><td>{pct(r.probs.low, 1)} / {pct(r.probs.moderate, 1)} / {pct(r.probs.high, 1)}</td></tr>
          <tr><td>Category</td><td>{a.categoryName}</td><td><b>{r.categoryName}</b></td></tr>
          <tr><td>Assessment uncertainty</td><td>{a.assessmentUncertainty}</td><td>{r.assessmentUncertainty}</td></tr>
        </tbody>
      </table>

      <h3 style={{ margin: '16px 0 4px' }}>Model notes</h3>
      <ul style={{ fontSize: 13, maxWidth: 900 }}>
        <li>Monte Carlo: 5,000 iterations with a fixed random seed, so results are reproducible. Excel uses RAND(), so its percentiles vary slightly between recalculations.</li>
        {MODEL_NOTES.map((n) => (
          <li key={n.text}><b>{n.kind === 'fixed' ? 'Fixed' : n.kind === 'kept' ? 'Kept as workbook' : 'Blocked'}:</b> {n.text}</li>
        ))}
        {final.warnings.map((w) => <li key={w} style={{ color: 'var(--guidance)' }}>{w}</li>)}
      </ul>
    </div>
  );
}
