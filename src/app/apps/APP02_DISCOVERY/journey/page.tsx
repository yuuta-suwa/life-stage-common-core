import Link from "next/link";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { loadProgress } from "@/features/discovery/data";
import { BASE, QUESTS, WORLDS, displayLevel, percentOf, reachedAt } from "@/features/discovery/progress";
import { ProgressVisual } from "@/features/discovery/visual";

export const metadata = { title: "APP02 DISCOVERY｜MY DISCOVERY JOURNEY" };

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "long", day: "numeric" }) : "";

/** MY DISCOVERY JOURNEY｜到達の記録（到達済みの段階だけ。未到達の世界は予告しない） */
export default async function DiscoveryJourney() {
  await requirePage({ kind: "app", code: "APP02_DISCOVERY" }, `${BASE}/journey`);
  const { progress, error } = await loadProgress(await createClient());
  return (
    <>
      <header className="dsc-title">
        <p className="en">APP02 DISCOVERY</p>
        <h1>MY DISCOVERY JOURNEY<span>｜到達の記録</span></h1>
      </header>
      {error || !progress ? (
        <div className="dsc-panel" role="alert" data-testid="dsc-load-error">
          <p>記録を読み込めませんでした。記録は失われていません。時間をおいて再読み込みしてください。</p>
        </div>
      ) : (
        <ol className="dsc-journey" data-testid="dsc-journey">
          {Array.from({ length: displayLevel(progress) + 1 }, (_, lv) => lv).reverse().map((lv) => (
            <li key={lv} data-level={lv}>
              <ProgressVisual level={lv} priority={false} className="small" />
              <div className="txt">
                <p className="pct">{percentOf(lv)}%{lv === 10 ? " COMPLETE" : ""}</p>
                <p className="w">{WORLDS[lv]}</p>
                <p className="q">{lv === 0 ? "旅のはじまり" : lv === 10 ? "正式修了" : `QUEST ${String(lv).padStart(2, "0")}｜「${QUESTS[lv - 1].ja}」をクリア`}</p>
                {reachedAt(progress, lv) ? <p className="d">{fmt(reachedAt(progress, lv))}</p> : null}
              </div>
            </li>
          ))}
        </ol>
      )}
      <p className="dsc-links"><Link className="ls-btn ghost" href={BASE}>HOME に戻る</Link></p>
    </>
  );
}
