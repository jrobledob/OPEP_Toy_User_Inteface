import { ASSESSMENT, type SummaryRow } from '../data/assessment';
import { useStore } from '../modules/review/store';

const S = ASSESSMENT.summary;

function Select({ k, value, options }: { k: string; value: string | null; options: string[] }) {
  const { state, dispatch } = useStore();
  const cur = state.summary[k] ?? value ?? '';
  return (
    <select
      value={cur}
      onChange={(e) => dispatch({ type: 'summary', key: k, value: e.target.value, from: cur })}
      style={{ border: 'none', background: state.summary[k] != null ? 'var(--mod-bg)' : 'transparent', width: '100%' }}
    >
      {!options.includes(cur) && <option value={cur}>{cur}</option>}
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

const Q = ({ text, guidance }: { text: string; guidance?: string }) => (
  <>
    <div style={{ whiteSpace: 'pre-wrap' }}>{text}</div>
    {guidance && <div className="guidance">{guidance}</div>}
  </>
);

export function SummarySheet() {
  const { state } = useStore();
  const val = (k: string, orig: string | null) => state.summary[k] ?? orig;
  const next = (id: string, ans: string | null) => {
    const stop = id === 'C1' || id === 'C5' ? ans === 'no' : ans === 'yes';
    return stop ? 'see OPEP team lead or AD before completing assessment' : 'continue with assessment';
  };
  const row = (r: SummaryRow, key: string, withSelect: boolean) => (
    <tr key={key}>
      <td className="center">{r.num}</td>
      <td><Q text={r.text} guidance={r.guidance} /></td>
      <td>{withSelect && <Select k={key} value={r.answer} options={['yes', 'no', '?']} />}</td>
      <td className="center">{r.uncertainty}</td>
      <td style={{ fontSize: 13 }}>{r.evidence}</td>
      <td className="small">{r.reviewer}</td>
    </tr>
  );
  return (
    <div className="sheet">
      <div className="note">
        The Summary sheet is shown as in the workbook and its answers can be edited (changes are logged). AI suggestions for this sheet are
        planned for a later phase. Summary 1b feeds the OPEP model: it switches D6 to the environmental point table.
      </div>
      <table className="xl" style={{ width: 1540 }}>
        <colgroup>
          <col style={{ width: 60 }} />
          <col style={{ width: 520 }} />
          <col style={{ width: 110 }} />
          <col style={{ width: 70 }} />
          <col style={{ width: 520 }} />
          <col style={{ width: 260 }} />
        </colgroup>
        <tbody>
          <tr className="bar"><td className="barcell" colSpan={6}>Pest identity</td></tr>
          <tr><td colSpan={2} style={{ fontWeight: 700 }}>Scientific name of organism:</td><td colSpan={4}><i>{S.pest.scientificName}</i></td></tr>
          <tr><td colSpan={2} style={{ fontWeight: 700 }}>Taxonomy:</td><td colSpan={4}>{S.pest.taxonomy}</td></tr>
          <tr><td colSpan={2} style={{ fontWeight: 700 }}>Common name(s):</td><td colSpan={4}>{S.pest.commonNames}</td></tr>
          <tr><td colSpan={2} style={{ fontWeight: 700 }}>Important Synonyms:</td><td colSpan={4}>{S.pest.synonyms}</td></tr>

          <tr className="bar"><td className="barcell" colSpan={6}>Considerations</td></tr>
          <tr className="subhdr"><td /><td /><td>select one:</td><td colSpan={2}>Comments/Evidence</td><td>Next Steps</td></tr>
          {S.considerations.map((c) => {
            const a = val(c.id, c.answer);
            const n = next(c.id, a);
            return (
              <tr key={c.id}>
                <td className="center">{c.id}</td>
                <td><Q text={c.text} guidance={c.guidance} /></td>
                <td><Select k={c.id} value={c.answer} options={['yes', 'no']} /></td>
                <td colSpan={2} style={{ fontSize: 13 }}>{c.evidence}</td>
                <td style={{ color: n.startsWith('see') ? 'var(--guidance)' : undefined, fontWeight: n.startsWith('see') ? 700 : 400 }}>{n}</td>
              </tr>
            );
          })}

          <tr className="bar"><td className="barcell" colSpan={6}>Pest Summary</td></tr>
          <tr className="subhdr"><td /><td /><td>select one:</td><td>Uncert.</td><td>Comments/ Evidence</td><td>Reviewer</td></tr>
          {S.pestSummary.map((r, i) => row(r, i === 1 ? '1b' : `PS${i}`, i === 1))}
          <tr>
            <td className="center">5</td>
            <td colSpan={5} style={{ fontWeight: 700 }}>Is the pest found in the following cold hardiness zones? (Answer "yes," "no," or "?" for each zone)</td>
          </tr>
          {S.zones.map((r, i) => row(r, `Z${i + 1}`, true))}
          {S.endangered.map((r, i) => row(r, `E${i}`, false))}

          <tr className="bar"><td className="barcell" colSpan={6}>Risk Modifier: Relative Likelihood of Introduction</td></tr>
          <tr>
            <td className="center">9</td>
            <td>
              <Q text={S.introduction.text} />
              <ul className="opts">{S.introduction.options.map((o) => <li key={o.code}>[{o.code}] {o.label}</li>)}</ul>
            </td>
            <td><Select k="intro" value={S.introduction.answer} options={['Greatest', 'Elevated', 'Standard', 'Reduced']} /></td>
            <td />
            <td style={{ fontSize: 13 }}>{S.introduction.evidence}</td>
            <td className="small">{S.introduction.reviewer}</td>
          </tr>
          <tr className="bar"><td className="barcell" colSpan={6}>Pertinent Information</td></tr>
          <tr>
            <td className="center">10</td>
            <td><Q text={S.seed.text} guidance={S.seed.guidance} /></td>
            <td><Select k="seed" value={S.seed.answer} options={['Yes', 'No', '?']} /></td>
            <td />
            <td style={{ fontSize: 13 }}>{S.seed.evidence}</td>
            <td className="small">{S.seed.reviewer}</td>
          </tr>
          <tr><td colSpan={6} /></tr>
          <tr><td colSpan={2} style={{ fontWeight: 700 }}>Analyst:</td><td colSpan={4}>{S.admin.analyst}</td></tr>
          <tr><td colSpan={2} style={{ fontWeight: 700 }}>Review Dates:</td><td colSpan={4}>{S.admin.reviewDates}</td></tr>
          <tr><td colSpan={2} style={{ fontWeight: 700 }}>Customer Review:</td><td colSpan={4}>{S.admin.customerReview}</td></tr>
          <tr><td colSpan={2} style={{ fontWeight: 700 }}>Clearance Date:</td><td colSpan={4}>{S.admin.clearanceDate?.slice(0, 10)}</td></tr>
          <tr><td colSpan={2} style={{ fontWeight: 700 }}>Version:</td><td colSpan={4} style={{ whiteSpace: 'pre-wrap' }}>{S.admin.version}</td></tr>
        </tbody>
      </table>
    </div>
  );
}
