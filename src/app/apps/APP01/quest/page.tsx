import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { STAGES } from "@/features/app01/stages";
import { resumeStage, stageStates, xp } from "@/features/app01/logic";
import { hasApp01Consent, loadStageRows } from "@/features/app01/data";
import { JourneyMap, LEVEL_SHORT, STATE_TEXT } from "@/features/app01/journey-map";

/** QUEST｜LIFE JOURNEY MAP（10 LEVEL の全体像）。状態は色だけでなく記号と文字でも示す。確定（完了）と教育到達は別のもの */
export default async function QuestPage() {
  await requirePage({ kind: "app", code: "APP01" }, "/apps/APP01/quest");
  const supabase = await createClient();
  if (!(await hasApp01Consent(supabase))) redirect("/apps/APP01");
  const rows = await loadStageRows(supabase);
  const states = stageStates(rows);
  const current = resumeStage(states);
  const score = xp(rows);
  const done = Object.values(states).filter((x) => x === "confirmed").length;
  return (
    <>
      <div className="a1-head">
        <p className="ls-eyebrow">QUEST</p>
        <h1>LIFE JOURNEY MAP｜人生設計の旅</h1>
        <p>10 のレベルで、自分の望む人生を段階的に設計していく道のりです。</p>
      </div>
      <div className="a1-map">
        <JourneyMap states={states} current={current} href={(n) => `/apps/APP01/level/${n}`} />
        <div className="a1-map-overlay">
          <div><h2>LIFE JOURNEY MAP</h2><p>私の人生設計の旅</p></div>
          <div className="ls-ring" style={{ "--p": done * 10, "--size": "84px" } as React.CSSProperties} role="img" aria-label={`確定 ${done} / 10`}><span>{done * 10}<small>%</small></span></div>
        </div>
      </div>
      <div className="a1-legend" aria-label="凡例">
        <span>✓ 確定済み</span><span>● 現在地</span><span>○ 挑戦できます／入力中</span><span>! 再確認が必要</span><span>🔒 未開放</span>
        <span>XP {score.xp} / {score.max}</span>
      </div>
      <ol className="a1-levels">
        {STAGES.map((s) => {
          const st = states[s.no];
          const isCur = s.no === current && st !== "confirmed";
          const cls = `a1-level ${isCur ? "current" : st}`;
          const body = (
            <>
              <span className="no" aria-hidden="true">{st === "confirmed" ? "✓" : st === "locked" ? "🔒" : String(s.no).padStart(2, "0")}</span>
              <span className="t"><small>LEVEL {String(s.no).padStart(2, "0")}｜{s.code}</small>{s.title}</span>
              <span className={`a1-state ${st}`}>{isCur ? `現在地・${STATE_TEXT[st]}` : STATE_TEXT[st]}</span>
            </>
          );
          return <li key={s.no}>{st === "locked" ? <div className={cls} aria-label={`LEVEL ${s.no} ${LEVEL_SHORT[s.no - 1]} 未開放`}>{body}</div> : <Link className={cls} href={`/apps/APP01/level/${s.no}`}>{body}</Link>}</li>;
        })}
      </ol>
      <p className="ls-small ls-sub" style={{ marginTop: 12 }}>「確定済み」は LEVEL を本人が確定したことを示します。教育の到達度（理解度）とは別に扱います（理解度の記録は承認後に追加予定）。</p>
    </>
  );
}
