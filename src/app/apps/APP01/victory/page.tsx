import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { STAGES } from "@/features/app01/stages";
import { xp } from "@/features/app01/logic";
import { hasApp01Consent, loadStageRows } from "@/features/app01/data";
import { LEVEL_SHORT } from "@/features/app01/journey-map";

/** VICTORY｜成長の記録。今は XP・バッジ・初回確定日（既存データ）のみ。日次の記録等の共通化（INT-010）は承認後 */
export default async function VictoryPage() {
  await requirePage({ kind: "app", code: "APP01" }, "/apps/APP01/victory");
  const supabase = await createClient();
  if (!(await hasApp01Consent(supabase))) redirect("/apps/APP01");
  const rows = await loadStageRows(supabase);
  const score = xp(rows);
  const first = new Map(rows.filter((r) => r.first_confirmed_at).map((r) => [r.stage_no, r.first_confirmed_at!]));
  return (
    <>
      <div className="a1-head">
        <p className="ls-eyebrow">VICTORY</p>
        <h1>成長の記録</h1>
        <p>LEVEL を初めて確定するたびに 100 XP とバッジを獲得します（再確定では増えません）。ランキングはありません。</p>
      </div>
      <div className="a1-grid two">
        <section className="ls-card">
          <p className="ls-eyebrow">EXPERIENCE POINTS</p>
          <p style={{ margin: "6px 0 8px" }}><b className="ls-en" style={{ fontSize: 40 }}>{score.xp}</b> <span className="ls-sub">/ {score.max} XP</span></p>
          <div className="a1-bar"><i style={{ width: `${score.xp / 10}%` }} /></div>
        </section>
        <section className="ls-card">
          <p className="ls-eyebrow">DAILY VICTORY・SELF COMMITMENT</p>
          <p className="ls-small ls-sub" style={{ margin: "8px 0 10px" }}>日々の小さな勝利・自分との約束・30日の実践は、APP00 と共通化する設計です（承認後に追加）。APP00 を利用中の方は APP00 で記録できます。</p>
          <Link className="ls-btn ghost small" href="/apps/APP00/daily" prefetch={false}>APP00 の DAILY VICTORY</Link>
        </section>
      </div>
      <h2 className="ls-h2"><b>BADGES</b><span>10 LEVEL のバッジ</span></h2>
      <div className="a1-badges">
        {STAGES.map((s) => {
          const at = first.get(s.no);
          return (
            <div key={s.no} className={`a1-badge${at ? " got" : ""}`}>
              <div className="medal" aria-hidden="true">{String(s.no).padStart(2, "0")}</div>
              <b className="ls-small">{LEVEL_SHORT[s.no - 1]}</b>
              <small>{at ? `${new Date(at).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" })} 獲得` : "未獲得"}</small>
            </div>
          );
        })}
      </div>
    </>
  );
}
