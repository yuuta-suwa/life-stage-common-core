import { radarPoints, type MapRow, type MotivationRow, type Profile } from "./content";
import { app00Entries, app01Entries } from "./profile";

const NEED = "#142330";
const WANT = "#b29a6c";

/** 欲求診断の結果（必要性・習得意欲の横棒。低い値・保留もそのまま表示し、順位づけしない） */
export function MotivationChart({ rows }: { rows: MotivationRow[] }) {
  const cell = (v: number | null, hold: boolean, color: string, label: string) => (
    <div className="dsc-bar">
      <span className="lb">{label}</span>
      <span className="track" aria-hidden="true">
        {v !== null ? <span className="fill" style={{ width: `${v * 20}%`, background: color }} /> : null}
      </span>
      <span className="v">{v !== null ? v : hold ? "保留" : "未回答"}</span>
    </div>
  );
  return (
    <figure className="dsc-chart" data-testid="dsc-motivation-chart">
      <figcaption className="dsc-chart-cap">
        <span><i style={{ background: NEED }} />必要性</span>
        <span><i style={{ background: WANT }} />習得意欲</span>
        <small>1〜5（保留・未回答は数値にしません）</small>
      </figcaption>
      <ul>
        {rows.map((r) => (
          <li key={r.no}>
            <p className="nm">{r.ja}<small>{r.code}</small></p>
            {cell(r.need, r.needHold, NEED, "必要性")}
            {cell(r.want, r.wantHold, WANT, "習得意欲")}
          </li>
        ))}
      </ul>
    </figure>
  );
}

/** MY ABILITY MAP（現在と理想のレーダーチャート＋表。未経験・保留・維持は注記） */
export function AbilityMap({ rows }: { rows: MapRow[] }) {
  const cx = 160, cy = 150, r = 110, n = rows.length;
  const axis = (i: number, d: number) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return [cx + d * Math.cos(a), cy + d * Math.sin(a)] as const;
  };
  return (
    <figure className="dsc-chart dsc-map" data-testid="dsc-ability-map">
      <svg viewBox="0 0 320 300" role="img" aria-label="現在の自分（紺）と理想の自分（金）のレーダーチャート">
        {[1, 2, 3, 4, 5].map((lv) => (
          <polygon key={lv} points={radarPoints(rows.map(() => lv), cx, cy, r)} fill="none" stroke="rgba(20,35,48,.15)" />
        ))}
        {rows.map((row, i) => {
          const [x, y] = axis(i, r);
          const [lx, ly] = axis(i, r + 22);
          return (
            <g key={row.no}>
              <line x1={cx} y1={cy} x2={x} y2={y} stroke="rgba(20,35,48,.15)" />
              <text x={lx} y={ly} fontSize="10" textAnchor="middle" dominantBaseline="middle" fill="#142330">{row.code}</text>
            </g>
          );
        })}
        <polygon points={radarPoints(rows.map((x) => x.ideal), cx, cy, r)} fill="rgba(178,154,108,.25)" stroke={WANT} strokeWidth="2" />
        <polygon points={radarPoints(rows.map((x) => x.current), cx, cy, r)} fill="rgba(20,35,48,.18)" stroke={NEED} strokeWidth="2" />
      </svg>
      <figcaption className="dsc-chart-cap">
        <span><i style={{ background: NEED }} />現在の自分</span>
        <span><i style={{ background: WANT }} />理想の自分</span>
      </figcaption>
      <div className="dsc-table-wrap">
        <table className="dsc-table">
          <thead><tr><th scope="col">能力</th><th scope="col">現在</th><th scope="col">理想</th></tr></thead>
          <tbody>
            {rows.map((x) => (
              <tr key={x.no}>
                <th scope="row">{x.ja}</th>
                <td>{x.currentNote ?? `LV.${x.current}`}</td>
                <td>{x.idealNote === "現在を維持" ? `維持${x.current ? `（LV.${x.current}）` : ""}` : x.idealNote ?? `LV.${x.ideal}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

/** APP00・APP01 から引き継いだ本人の回答（原文のまま。AI の分析や解釈は加えない） */
export function ProfileView({ profile, compact = false }: { profile: Profile | null; compact?: boolean }) {
  if (!profile) {
    return <p className="dsc-note" role="alert">APP00・APP01 の記録を読み込めませんでした。時間をおいて再読み込みしてください。</p>;
  }
  const a0 = app00Entries(profile);
  const a1 = app01Entries(profile);
  return (
    <div className="dsc-profile" data-testid="dsc-profile">
      <section>
        <h3 className="dsc-h">APP00<span>｜心を動かされたこと・大切にしている価値（本人の記録）</span></h3>
        {a0.length === 0 ? (
          <p className="dsc-note" data-testid="dsc-profile-a0-empty">確定済みの APP00 の記録はありません（未受講・未確定として扱います）。</p>
        ) : (
          <ul className="dsc-kv">{a0.slice(0, compact ? 6 : undefined).map((x, i) => <li key={i}><b>{x.title}</b><span>{x.treasure}</span></li>)}</ul>
        )}
      </section>
      <section>
        <h3 className="dsc-h">APP01<span>｜人生願望・人生の目的（本人の記録）</span></h3>
        {a1.length === 0 ? (
          <p className="dsc-note" data-testid="dsc-profile-a1-empty">確定済みの APP01 の記録はありません（未受講・未確定として扱います）。</p>
        ) : (
          <ul className="dsc-kv">{a1.slice(0, compact ? 8 : undefined).map((x, i) => <li key={i}><b>{x.q}</b><span>{x.a}</span></li>)}</ul>
        )}
      </section>
    </div>
  );
}

