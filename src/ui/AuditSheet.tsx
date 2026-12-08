import { useStore } from '../modules/review/store';

export function AuditSheet() {
  const { state } = useStore();
  const rows = [...state.audit].reverse();
  return (
    <div className="sheet">
      <div className="note">
        Every analyst action is recorded here with the AI value it replaced, so the AI recommendation and the approved assessment stay
        distinguishable. The log is saved in this browser and included in the JSON export.
      </div>
      <table className="xl" style={{ width: 1240 }}>
        <colgroup>
          <col style={{ width: 180 }} />
          <col style={{ width: 130 }} />
          <col style={{ width: 130 }} />
          <col style={{ width: 360 }} />
          <col style={{ width: 220 }} />
          <col style={{ width: 220 }} />
        </colgroup>
        <tbody>
          <tr className="bar">
            <td className="barcell">When</td>
            <td className="barcell">Who</td>
            <td className="barcell">Item</td>
            <td className="barcell">Action</td>
            <td className="barcell">From (AI / previous)</td>
            <td className="barcell">To (analyst)</td>
          </tr>
          {rows.length === 0 && (
            <tr><td colSpan={6} className="muted">No changes yet.</td></tr>
          )}
          {rows.map((a, i) => (
            <tr key={i}>
              <td className="small">{new Date(a.ts).toLocaleString()}</td>
              <td>{a.by}</td>
              <td>{a.target}</td>
              <td>{a.action}</td>
              <td className="small">{a.from}</td>
              <td className="small">{a.to}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
