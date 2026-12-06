import { radarPoints, type MapRow, type MotivationRow, type Profile } from "./content";
import { app00Entries, app01ConfirmedLevels, app01Entries, app01Highlights, app02LegacyEntries, visionEntries, type LegacyEntry, type VisionEntry } from "./profile";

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

/** 旧 APP02（成長戦略）で本人が書いた記録（参考・原文のまま。DISCOVERY の回答ではない） */
export function LegacyView({ entries, testId = "dsc-app02-legacy" }: { entries: LegacyEntry[]; testId?: string }) {
  if (!entries.length) return null;
  return (
    <section data-testid={testId}>
      <h3 className="dsc-h">APP02（旧版）<span>｜以前の APP02 で書いた記録（参考・原文のまま）</span></h3>
      <p className="dsc-note">以前の APP02（成長戦略）で本人が書いた内容です。DISCOVERY の回答には自動で入れていません。答えるときの参考にしてください。</p>
      <ul className="dsc-kv">{entries.map((x, i) => <li key={i} data-ability={x.ability}><b>{x.label}</b><span>{x.text}</span></li>)}</ul>
    </section>
  );
}

/** APP00・APP01（と旧 APP02）から引き継いだ本人の回答（原文のまま。AI の分析や解釈は加えない） */
export function ProfileView({ profile, compact = false, urls = {}, abilities = [] }: { profile: Profile | null; compact?: boolean; urls?: Record<string, string>; abilities?: { no: number; ja: string }[] }) {
  if (!profile) {
    return <p className="dsc-note" role="alert">APP00・APP01 の記録を読み込めませんでした。時間をおいて再読み込みしてください。</p>;
  }
  const a0 = app00Entries(profile);
  const a1 = app01Entries(profile);
  const levels = app01ConfirmedLevels(profile);
  const hl = app01Highlights(profile);
  const vision = visionEntries(profile);
  const byLevel = new Map<number, typeof a1>();
  for (const x of a1) byLevel.set(x.no, [...(byLevel.get(x.no) ?? []), x]);
  return (
    <div className="dsc-profile" data-testid="dsc-profile" data-levels={levels.join(",")}>
      <section>
        <h3 className="dsc-h">APP00<span>｜心を動かされたこと・大切にしている価値（本人の記録）</span></h3>
        {a0.length === 0 ? (
          <p className="dsc-note" data-testid="dsc-profile-a0-empty">確定済みの APP00 の記録はありません（未受講・未確定として扱います）。</p>
        ) : (
          <ul className="dsc-kv">{a0.slice(0, compact ? 6 : undefined).map((x, i) => <li key={i}><b>{x.title}</b><span>{x.treasure}</span></li>)}</ul>
        )}
      </section>
      <section>
        <h3 className="dsc-h">APP01<span>｜人生設計（本人が確定した LEVEL {levels.length}/10）</span></h3>
        {levels.length === 0 ? (
          <p className="dsc-note" data-testid="dsc-profile-a1-empty">確定済みの APP01 の記録はありません（未受講・未確定として扱います）。</p>
        ) : (
          <>
            {levels.length < 10 ? (
              <p className="dsc-note" data-testid="dsc-profile-a1-partial">未確定の LEVEL：{Array.from({ length: 10 }, (_, i) => i + 1).filter((n) => !levels.includes(n)).map((n) => String(n).padStart(2, "0")).join("・")}（確定すると、ここに表示されます）</p>
            ) : null}
            <dl className="dsc-hl" data-testid="dsc-profile-highlights">
              <div><dt>人生の目的</dt><dd data-testid="dsc-hl-purpose">{hl.purpose || "未確定"}</dd></div>
              <div><dt>優先したい願望</dt><dd data-testid="dsc-hl-desires">{hl.desires.length ? <ol>{hl.desires.map((d, i) => <li key={i}>{d}</li>)}</ol> : "未確定"}</dd></div>
              <div>
                <dt>長期・中期・短期の目標</dt>
                <dd data-testid="dsc-hl-goals">{hl.goals.length ? <ul>{hl.goals.map((g) => <li key={g.term}><b>{g.term}</b>{g.goal || "（目標未記入）"}{g.due ? <small>期限：{g.due}</small> : null}</li>)}</ul> : "未確定"}</dd>
              </div>
              {hl.firstAction ? <div><dt>最初の行動</dt><dd>{hl.firstAction}</dd></div> : null}
              <div>
                <dt>幸福の未来家計簿</dt>
                <dd data-testid="dsc-hl-budget">{hl.budget ? <>月額合計 {hl.budget.monthly}／年額合計 {hl.budget.annual}／目標資産 {hl.budget.target}<small>{hl.budget.assumption}</small></> : "未確定"}</dd>
              </div>
            </dl>
          </>
        )}
      </section>
      {vision.length ? (
        <section>
          <h3 className="dsc-h">VISION BOARD<span>｜ビジョンボード（{vision.length} 枚）</span></h3>
          <VisionGrid entries={vision.slice(0, compact ? 4 : undefined)} urls={urls} testId="dsc-profile-vision" />
        </section>
      ) : null}
      <LegacyView entries={app02LegacyEntries(profile, abilities)} />
      {!compact && levels.length ? (
        <section>
          <h3 className="dsc-h">ALL LEVELS<span>｜APP01 全 LEVEL の確定回答</span></h3>
          {Array.from(byLevel.entries()).map(([no, items]) => (
            <details key={no} className="dsc-fold" data-testid={`dsc-profile-level-${no}`}>
              <summary>{items[0].stage}</summary>
              <ul className="dsc-kv">{items.map((x, i) => <li key={i}><b>{x.q}</b><span>{x.a}</span></li>)}</ul>
            </details>
          ))}
        </section>
      ) : null}
    </div>
  );
}

/** ビジョンボードの画像と、画像に紐づく願望・時期・場面・気持ち・説明（APP01 LEVEL03 の確定版） */
export function VisionGrid({ entries, urls, testId }: { entries: VisionEntry[]; urls: Record<string, string>; testId?: string }) {
  return (
    <ul className="dsc-vision" data-testid={testId}>
      {entries.map((v) => (
        <li key={v.key} data-main={v.main ? "1" : undefined}>
          {urls[v.key] ? (
            // eslint-disable-next-line @next/next/no-img-element -- 本人の非公開画像（短時間の署名付き URL）
            <img src={urls[v.key]} alt={v.caption || v.desire || "ビジョンボードの画像"} loading="lazy" />
          ) : (
            <span className="ph" role="img" aria-label="画像を表示できません">画像を表示できません</span>
          )}
          <div>
            {v.desire ? <p><b>願望</b>{v.desire}</p> : null}
            {v.when ? <p><b>実現したい時期</b>{v.when}</p> : null}
            {v.who ? <p><b>場面</b>{v.who}</p> : null}
            {v.feeling ? <p><b>気持ち</b>{v.feeling}</p> : null}
            {v.caption ? <p><b>説明</b>{v.caption}</p> : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
