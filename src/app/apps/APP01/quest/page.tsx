import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { STAGES } from "@/features/app01/stages";
import { resumeStage, stageStates, xp } from "@/features/app01/logic";
import { hasApp01Consent, loadLatestConfirmed, loadStageRows } from "@/features/app01/data";
import { CARD_STATE_LABEL, cardState, isCompleted } from "@/features/app01/v2";
import { FxToggle } from "@/features/app01/clear-fx";
import { Pic, PhotoJourney } from "@/features/app01/v3";
import { STAGE_PHOTOS } from "@/features/app01/photos";
import { CATHEDRAL, cathedralProgress } from "@/features/app01/cathedral";
import { CathedralFigure } from "@/features/app01/cathedral-view";

/** QUEST｜LIFE JOURNEY MAP（10 LEVEL の全体像）。状態は色だけでなく記号と文字でも示す。確定（完了）と教育到達は別のもの */
const day = (v?: string | null) => (v ? new Date(v).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" }) : "—");
const PILL: Record<string, string> = { completed: "ok", confirmed: "ok", recheck: "warn", editing: "gold", learning: "gold", untouched: "mute", locked: "mute" };

export default async function QuestPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requirePage({ kind: "app", code: "APP01" }, "/apps/APP01/quest");
  const supabase = await createClient();
  if (!(await hasApp01Consent(supabase))) redirect("/apps/APP01");
  const sp = await searchParams;
  const [rows, latest] = await Promise.all([loadStageRows(supabase), loadLatestConfirmed(supabase)]);
  const completed = isCompleted(rows);
  const savedNo = Number(sp.saved);
  const states = stageStates(rows);
  const current = resumeStage(states);
  const score = xp(rows);
  const cathedral = cathedralProgress(rows);
  const done = Object.values(states).filter((x) => x === "confirmed").length;
  return (
    <>
      <div className="a1-head">
        <p className="ls-eyebrow">QUEST</p>
        <h1>LIFE JOURNEY MAP｜人生設計の旅</h1>
        <p>10 のレベルで、自分の望む人生を段階的に設計していく道のりです。</p>
      </div>
      <div className="v3-journey-head">
        <div><h2>LIFE JOURNEY MAP</h2><p>私の人生設計の旅</p></div>
        <div className="ls-ring" style={{ "--p": done * 10, "--size": "72px" } as React.CSSProperties} role="img" aria-label={`確定 ${done} / 10`}><span>{done * 10}<small>%</small></span></div>
      </div>
      <section className="cth-mini" data-testid="a1-cathedral-mini" aria-label="人生設計の大聖堂の進捗">
        <CathedralFigure level={cathedral.count} />
        <div>
          <p className="cth-ey">THE CATHEDRAL OF MY LIFE｜人生設計の大聖堂</p>
          <p className="cth-mini-pct"><b>{cathedral.pct}%</b>　{cathedral.count} / 10 STAGES CLEAR　XP {cathedral.xp} / 1000</p>
          <p className="ls-small">現在の建築段階：{CATHEDRAL[cathedral.count].en}｜{CATHEDRAL[cathedral.count].state}</p>
          <Link className="ls-btn ghost" href="/apps/APP01/cathedral">建築の軌跡を見る</Link>
        </div>
      </section>
      <PhotoJourney states={states} current={current} href={(n) => `/apps/APP01/level/${n}`} />
      <div className="a1-legend" aria-label="凡例">
        <span>✓ 確定済み</span><span>● 現在地</span><span>○ 挑戦できます／入力中</span><span>! 再確認が必要</span><span>🔒 未開放</span>
        <span>XP {score.xp} / {score.max}</span>
      </div>
      <h2 className="v2-h2" style={{ marginTop: 24 }}><b>STAGE MANAGEMENT</b><span>{completed ? "更新したいステージだけを選んで、個別に編集できます" : "10ステージの学習・閲覧・編集"}</span></h2>
      {Number.isInteger(savedNo) && savedNo >= 1 && savedNo <= 10 ? (
        <div className="notice ok" role="status" data-testid="a1-saved">LEVEL {String(savedNo).padStart(2, "0")} の変更を保存しました。人生設計（成果物）も最新の内容に更新しました。</div>
      ) : null}
      <ol className="v2-stages">
        {STAGES.map((s) => {
          const row = rows.find((r) => r.stage_no === s.no);
          const cs = cardState(row, states[s.no], completed);
          const lv = String(s.no).padStart(2, "0");
          return (
            <li key={s.no} className={`v2-stage ${cs}`} data-testid={`a1-stage-${s.no}`}>
              <Pic photo={STAGE_PHOTOS[s.no]} sizes="(min-width: 1024px) 320px, 92vw" base={640} className="v3-stage-thumb" />
              <div className="top">
                <div><span className="lv">LEVEL {lv}｜{s.code}</span><h3>{s.title}</h3></div>
                <span className={`v2-pill ${PILL[cs]}`}>{CARD_STATE_LABEL[cs]}</span>
              </div>
              <div className="meta">
                <span>初回クリア：{row?.first_confirmed_at ? `✓ ${day(row.first_confirmed_at)}` : "未クリア"}</span>
                <span>最終更新：{day(row?.updated_at)}</span>
                {cs === "recheck" ? <span style={{ color: "#8a4b00" }}>! 関連項目の確認候補</span> : null}
              </div>
              {cs === "locked" ? (
                <p className="ls-small ls-sub" style={{ margin: 0 }}>{s.no === 10 ? "LEVEL01〜09 を確定すると開放されます。" : `LEVEL ${String(s.no - 1).padStart(2, "0")} を確定すると開放されます。`}</p>
              ) : (
                <div className="btns">
                  {latest[s.no] ? <Link className="ls-btn ghost" href={`/apps/APP01/level/${s.no}?view=1`}>閲覧</Link> : null}
                  <Link className="ls-btn primary" href={s.no === 3 && completed ? "/apps/APP01/vision" : `/apps/APP01/level/${s.no}`} data-testid={`a1-edit-${s.no}`}>
                    {!row ? "始める" : row.first_confirmed_at ? "編集" : "続ける"}
                  </Link>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <div className="v2-mode" style={{ marginTop: 16 }}>
        <FxToggle />
        <Link href="/apps/APP01/victory">VICTORY｜達成記録（バッジ）を見る</Link>
      </div>
      <p className="ls-small ls-sub" style={{ marginTop: 12 }}>「確定済み」は LEVEL を本人が確定したことを示します。教育の到達度（理解度）とは別に扱います（理解度の記録は承認後に追加予定）。</p>
    </>
  );
}
