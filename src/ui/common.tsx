import type { Distribution } from '../modules/uncertainty/consensus';
import { band } from '../modules/evidence/rubric';
import type { EvidenceLink, QuestionStrength, Stance, WeightBreakdown } from '../modules/evidence/types';
import { linkWeight, questionStrength } from '../modules/evidence/weights';
import { SUGGESTIONS, type QuestionReview, type ReviewStatus } from '../modules/review/store';
import { UNCERTAINTY_LABELS, UNCERTAINTY_NAMES, type UncertaintyLabel } from '../modules/opep-model/tables';

export function bandClass(w: number | null): string {
  const b = band(w);
  return b ? `ev-${b.key}` : 'ev-none';
}

export function EvidenceChip({ weight, label }: { weight: number | null; label?: string }) {
  const b = band(weight);
  return (
    <span className={`chip ${bandClass(weight)}`} title="Evidence weight (0–100) from the rubric on the References & Evidence sheet">
      {label ?? (b ? b.label : 'None')}
      {weight != null && ` ${weight}`}
    </span>
  );
}

export function StatusTag({ status }: { status: ReviewStatus }) {
  if (status === 'accepted') return <span className="tag ok" title="Analyst accepted the AI suggestion">ANALYST ✓</span>;
  if (status === 'modified') return <span className="tag mod" title="Analyst changed the AI suggestion">ANALYST EDIT</span>;
  return <span className="tag ai" title="AI suggestion, not yet reviewed">AI · SIMULATED</span>;
}

export function LabelBar({ labels }: { labels: Distribution<UncertaintyLabel>[] }) {
  const ordered = UNCERTAINTY_LABELS.map((l) => labels.find((x) => x.value === l)).filter(Boolean) as Distribution<UncertaintyLabel>[];
  return (
    <div className="stackbar" title={ordered.map((l) => `${l.value}: ${Math.round(l.share * 100)}%`).join('  ')}>
      {ordered.map((l) => (
        <span key={l.value} className={`lbl-${l.value}`} style={{ width: `${l.share * 100}%` }} />
      ))}
    </div>
  );
}

export function LabelLegend() {
  return (
    <span className="legend">
      {UNCERTAINTY_LABELS.map((l) => (
        <span key={l} className="row" style={{ gap: 3 }}>
          <span className={`dot lbl-${l}`} style={{ borderRadius: 0 }} /> {l}
        </span>
      ))}
    </span>
  );
}

export const pct = (x: number, d = 0) => `${(x * 100).toFixed(d)}%`;

export const labelName = (l: string | null) => (l ? `${l} (${UNCERTAINTY_NAMES[l as UncertaintyLabel] ?? l})` : '—');

/** Evidence links for a question with the analyst's per-reference review applied. */
export interface ReviewedLink {
  link: EvidenceLink;
  breakdown: WeightBreakdown;
  weight: number;
  excluded: boolean;
  stance: Stance;
  overridden: boolean;
  comment: string;
}

export function reviewedLinks(questionId: string, review: QuestionReview | undefined): ReviewedLink[] {
  const cites = SUGGESTIONS[questionId]?.consensus.citations ?? [];
  return cites.map((c) => {
    const link: EvidenceLink = { questionId, ...c };
    const rr = review?.refReviews[c.refId] ?? {};
    const breakdown = linkWeight(link, rr.directness);
    return {
      link,
      breakdown,
      weight: breakdown.total,
      excluded: !!rr.excluded,
      stance: rr.stance ?? c.stance,
      overridden: !!(rr.directness || rr.stance || rr.excluded),
      comment: rr.comment ?? '',
    };
  });
}

export interface QuestionEvidence extends QuestionStrength {
  links: ReviewedLink[];
}

export function questionEvidence(questionId: string, review: QuestionReview | undefined, evidenceText: string): QuestionEvidence {
  const links = reviewedLinks(questionId, review);
  return { ...questionStrength(links, evidenceText), links };
}

export function StrengthChip({ ev }: { ev: QuestionEvidence }) {
  if (ev.score == null) {
    return ev.absence ? (
      <span className="chip ev-none" title="The answer rests on absence of evidence, which OPEP accepts. There is no reference to weigh.">No evidence found</span>
    ) : (
      <span className="chip ev-weak" title="No supporting reference: expert judgement suggested">No support</span>
    );
  }
  return (
    <span className="row" style={{ gap: 3 }}>
      <EvidenceChip weight={ev.score} />
      {ev.conflicting && (
        <span className="chip mixed" title={`${ev.qualifying} reference(s) qualify or contradict the answer`}>
          mixed
        </span>
      )}
    </span>
  );
}

/** Simple SVG histogram of Monte Carlo risk scores with the OLR class boundaries. */
export function Histogram({ values, marks, width = 520, height = 180 }: { values: number[]; marks: { x: number; label: string; color: string }[]; width?: number; height?: number }) {
  const min = Math.min(...values, ...marks.map((m) => m.x)) - 0.2;
  const max = Math.max(...values, ...marks.map((m) => m.x)) + 0.2;
  const bins = 40;
  const w = (max - min) / bins;
  const counts = Array(bins).fill(0);
  values.forEach((v) => counts[Math.min(bins - 1, Math.floor((v - min) / w))]++);
  const top = Math.max(...counts);
  const pad = { l: 34, r: 10, t: 10, b: 28 };
  const iw = width - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const sx = (v: number) => pad.l + ((v - min) / (max - min)) * iw;
  const ticks = [];
  for (let t = Math.ceil(min); t <= Math.floor(max); t++) ticks.push(t);
  return (
    <svg width={width} height={height} role="img" aria-label="Distribution of simulated risk scores">
      {counts.map((c, i) => (
        <rect key={i} x={pad.l + (i * iw) / bins + 0.5} width={iw / bins - 1} y={pad.t + ih - (c / top) * ih} height={(c / top) * ih} fill="#4472c4" />
      ))}
      <line x1={pad.l} x2={pad.l + iw} y1={pad.t + ih} y2={pad.t + ih} stroke="#333" />
      {ticks.map((t) => (
        <g key={t}>
          <line x1={sx(t)} x2={sx(t)} y1={pad.t + ih} y2={pad.t + ih + 4} stroke="#333" />
          <text x={sx(t)} y={pad.t + ih + 16} fontSize="11" textAnchor="middle">{t}</text>
        </g>
      ))}
      {marks.map((m, i) => (
        <g key={m.label}>
          <line x1={sx(m.x)} x2={sx(m.x)} y1={pad.t} y2={pad.t + ih} stroke={m.color} strokeWidth="2" strokeDasharray="4 3" />
          <text x={sx(m.x) + (sx(m.x) > width - 140 ? -4 : 4)} y={pad.t + 10 + i * 14} fontSize="11" fill={m.color} textAnchor={sx(m.x) > width - 140 ? 'end' : 'start'} style={{ paintOrder: 'stroke' }} stroke="#fff" strokeWidth={3}>{m.label}</text>
        </g>
      ))}
      <text x={pad.l + iw / 2} y={height - 2} fontSize="11" textAnchor="middle" fill="#555">Composite risk score (5,000 simulations)</text>
    </svg>
  );
}
