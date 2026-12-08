import { useState } from 'react';
import { ASSESSMENT, QUESTION_BY_ID } from './data/assessment';
import { AGENT } from './modules/agent/outputs';
import { RUNS_PER_QUESTION } from './modules/uncertainty/config';
import { reviewProgress, useStore } from './modules/review/store';
import { AuditSheet } from './ui/AuditSheet';
import { LabelLegend } from './ui/common';
import { EvidenceSheet } from './ui/EvidenceSheet';
import { ImpactSheet } from './ui/ImpactSheet';
import { QuestionPanel } from './ui/QuestionPanel';
import { ResultsSheet, useModel } from './ui/ResultsSheet';
import { SummarySheet } from './ui/SummarySheet';
import { TableForWord } from './ui/TableForWord';

type Tab = 'summary' | 'evidence' | 'impact' | 'mitigated' | 'unmitigated' | 'word' | 'audit';

const TABS: { id: Tab; label: string; module?: string }[] = [
  { id: 'summary', label: 'Summary' },
  { id: 'evidence', label: 'References & Evidence', module: 'Module 1' },
  { id: 'impact', label: 'Impact Potential', module: 'Module 2' },
  { id: 'mitigated', label: 'Result - US mitigation', module: 'Module 3' },
  { id: 'unmitigated', label: 'Result - Unmitigated', module: 'Module 3' },
  { id: 'word', label: 'Table for Word' },
  { id: 'audit', label: 'Audit log' },
];

export default function App() {
  const { state, dispatch } = useStore();
  const [tab, setTab] = useState<Tab>('impact');
  const [selected, setSelected] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const prog = reviewProgress(state);
  const { issues } = useModel();
  const approved = !!state.approved;

  const openQuestion = (id: string) => {
    setTab('impact');
    setSelected(id);
  };

  const steps: { n: number; label: string; done: boolean; tab: Tab }[] = [
    { n: 1, label: 'Evidence', done: true, tab: 'evidence' },
    { n: 2, label: `AI assessment (${RUNS_PER_QUESTION} runs/question)`, done: true, tab: 'impact' },
    { n: 3, label: `Analyst review ${prog.reviewed}/${prog.total}`, done: prog.done, tab: 'impact' },
    { n: 4, label: approved ? 'Approved' : 'Approve', done: approved, tab: 'mitigated' },
    { n: 5, label: 'Model results', done: approved, tab: 'mitigated' },
  ];
  const q = selected ? QUESTION_BY_ID[selected] : null;

  return (
    <div className="app">
      <div className="titlebar">
        <span className="file">OPEP_IA — {ASSESSMENT.summary.pest.scientificName.split(' ').slice(0, 2).join(' ')}</span>
        <span>AI-assisted assessment prototype</span>
        <span className="spacer" />
        <label>
          Analyst{' '}
          <input value={state.analyst} onChange={(e) => dispatch({ type: 'analyst', name: e.target.value })} aria-label="Analyst name" />
        </label>
        <button
          title="Clears all review decisions and the audit log in this browser"
          onClick={() => {
            if (confirmReset) {
              dispatch({ type: 'reset' });
              setConfirmReset(false);
              setSelected(null);
            } else setConfirmReset(true);
          }}
          onBlur={() => setConfirmReset(false)}
        >
          {confirmReset ? 'Click again to clear all decisions' : 'Reset demo'}
        </button>
      </div>

      <div className="ribbon">
        <div className="steps">
          {steps.map((s) => (
            <button key={s.n} className={`step ${s.done ? 'done' : ''} ${TABS.find((t) => t.id === tab)?.id === s.tab ? 'active' : ''}`} onClick={() => setTab(s.tab)}>
              <span className="n">{s.done ? '✓' : s.n}</span>
              {s.label}
            </button>
          ))}
        </div>
        <div className="row">
          <button className="btn" disabled={prog.done} onClick={() => dispatch({ type: 'acceptAll' })} title="Accepts every unreviewed AI suggestion. Each acceptance is logged.">
            Accept all pending (demo shortcut)
          </button>
          {approved ? (
            <button className="btn" onClick={() => dispatch({ type: 'unapprove' })}>Withdraw approval</button>
          ) : (
            <button
              className="btn primary"
              disabled={!prog.done || issues.length > 0}
              title={!prog.done ? 'Review every question first' : issues.length ? issues.map((i) => `${i.id}: ${i.message}`).join('\n') : ''}
              onClick={() => {
                dispatch({ type: 'approve' });
                setTab('mitigated');
              }}
            >
              Approve assessment
            </button>
          )}
        </div>
        <span className="demo-flag" title={AGENT.provenance.note}>
          AI outputs are SIMULATED ({AGENT.name}); no model was called
        </span>
      </div>

      <div className="formula-bar">
        <div className="name">{selected ?? (TABS.find((t) => t.id === tab)?.module || '')}</div>
        <div className="fx">fx</div>
        <div className="content">{q ? q.text : TABS.find((t) => t.id === tab)?.label}</div>
      </div>

      <div className="legend" style={{ padding: '4px 14px', borderBottom: '1px solid var(--grid)' }}>
        <span className="row" style={{ gap: 4 }}><span className="tag ai">AI · SIMULATED</span> unreviewed AI suggestion</span>
        <span className="row" style={{ gap: 4 }}><span className="tag ok">ANALYST ✓</span> accepted</span>
        <span className="row" style={{ gap: 4 }}><span className="tag mod">ANALYST EDIT</span> changed by analyst (yellow cell = differs from AI)</span>
        <span>|</span>
        <span>Evidence:</span>
        <span className="row" style={{ gap: 3 }}><span className="dot ev-strong" />strong</span>
        <span className="row" style={{ gap: 3 }}><span className="dot ev-moderate" />moderate</span>
        <span className="row" style={{ gap: 3 }}><span className="dot ev-weak" />weak</span>
        <span>|</span>
        <span>AI run labels:</span>
        <LabelLegend />
      </div>

      <div className="workspace">
        <div className="sheet-scroll">
          {tab === 'summary' && <SummarySheet />}
          {tab === 'evidence' && <EvidenceSheet onOpenQuestion={openQuestion} />}
          {tab === 'impact' && <ImpactSheet selected={selected} onSelect={setSelected} />}
          {tab === 'mitigated' && <ResultsSheet key="m" scenario="mitigated" />}
          {tab === 'unmitigated' && <ResultsSheet key="u" scenario="unmitigated" />}
          {tab === 'word' && <TableForWord />}
          {tab === 'audit' && <AuditSheet />}
        </div>
        {tab === 'impact' && selected && <QuestionPanel id={selected} onClose={() => setSelected(null)} onNavigate={setSelected} />}
      </div>

      <div className="sheet-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={`sheet-tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            {t.label}
            {t.module && <span className="mod">{t.module}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
