import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { getStage } from "@/features/app01/stages";
import { stageItems } from "@/features/app01/logic";
import { hasApp01Consent, loadLatestConfirmed, loadStageRowsChecked } from "@/features/app01/data";
import { CATHEDRAL, cathedralProgress, clearDates } from "@/features/app01/cathedral";
import { CathedralFigure, CathedralProgress } from "@/features/app01/cathedral-view";

/**
 * BLUEPRINT HISTORY｜設計の軌跡（人生設計図）。
 * 本人の初回確定日時・確定版の回答だけを読む（書き込みなし）。達成済みはカラー、未達成は設計図風（彩度を落とした表示）。
 */
const day = (v?: string | null) => (v ? new Date(v).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" }) : null);
const clip = (v: string, n = 64) => (v.length > n ? `${v.slice(0, n)}…` : v);

export default async function CathedralHistoryPage() {
  await requirePage({ kind: "app", code: "APP01" }, "/apps/APP01/cathedral");
  const supabase = await createClient();
  if (!(await hasApp01Consent(supabase))) redirect("/apps/APP01");
  const [{ rows, error }, latest] = await Promise.all([loadStageRowsChecked(supabase), loadLatestConfirmed(supabase)]);

  const head = (
    <div className="a1-head">
      <p className="ls-eyebrow">BLUEPRINT HISTORY</p>
      <h1>BLUEPRINT HISTORY｜設計の軌跡</h1>
      <p>ステージをクリアするたびに、あなたの人生設計図（MY LIFE BLUEPRINT）が一段ずつ形になってきた記録です。</p>
    </div>
  );
  if (error) {
    return (<>{head}<CathedralProgress count={0} xp={0} error /></>);
  }
  const prog = cathedralProgress(rows);
  const dates = clearDates(rows);

  return (
    <>
      {head}
      <p className="ls-small ls-sub">
        現在 {prog.pct}%（{prog.count} / 10 STAGES CLEAR・XP {prog.xp} / 1000）。未到達の段階は設計図として表示しています。
      </p>
      <ol className="cth-history" data-testid="a1-cathedral-history">
        {CATHEDRAL.map((c) => {
          const reached = c.level <= prog.count;
          const stage = c.stageNo ? getStage(c.stageNo) : undefined;
          const date = c.stageNo ? day(dates[c.stageNo]) : null;
          let discovery = "";
          if (reached && stage && latest[stage.no]) {
            const item = stageItems(stage, latest[stage.no].answers).find((i) => !i.sensitive) ?? null;
            discovery = item ? clip(item.value) : stage.clear;
          }
          return (
            <li key={c.level} className={`cth-step${reached ? " reached" : " future"}${c.level === prog.count ? " current" : ""}`}
              data-testid={`a1-cathedral-step-${c.level}`} data-reached={reached ? "1" : "0"}>
              <CathedralFigure level={c.level} muted={!reached} sizes="(min-width: 700px) 340px, 100vw" />
              <div className="cth-step-body">
                <p className="cth-step-pct">{c.pct}%<span>{c.en}</span></p>
                <h3>{c.state}{c.stageNo ? <small>LEVEL {String(c.stageNo).padStart(2, "0")}｜{c.stageJa}</small> : <small>{c.stageJa}</small>}</h3>
                {c.level === 0 ? <p className="ls-small">はじまりの景色。ここから人生設計の旅が始まります。</p>
                  : reached ? (
                    <dl>
                      <dt>クリア日</dt><dd>{date ?? "—"}</dd>
                      <dt>獲得 XP</dt><dd>+100 XP</dd>
                      <dt>発見</dt><dd>{discovery || c.message}</dd>
                    </dl>
                  ) : <p className="ls-small ls-sub">{c.level === prog.count + 1 ? "次に築かれる段階です。" : "未到達（設計図）"}</p>}
              </div>
            </li>
          );
        })}
      </ol>
      <div className="v2-actions" style={{ marginTop: 16 }}>
        <Link className="ls-btn ghost" href="/apps/APP01">HOME に戻る</Link>
        <Link className="ls-btn ghost" href="/apps/APP01/quest">10ステージ一覧を見る</Link>
      </div>
    </>
  );
}
