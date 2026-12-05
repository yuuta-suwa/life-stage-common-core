import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { loadProgress } from "@/features/discovery/data";
import { BASE, QUESTS } from "@/features/discovery/progress";

export const metadata = { title: "APP02 DISCOVERY｜QUEST" };

/**
 * クエスト画面の入口（教材本文はリポジトリに置かない方針のため、正式教材の投入までは準備中表示）。
 * この画面を開いても進捗は増えない（進捗は各クエストの正式な完了判定だけで記録される）。
 */
export default async function DiscoveryQuest({ params }: { params: Promise<{ n: string }> }) {
  const { n } = await params;
  await requirePage({ kind: "app", code: "APP02_DISCOVERY" }, `${BASE}/quest/${n}`);
  const no = Number(n);
  if (!/^(10|[1-9])$/.test(n)) notFound();
  const { progress } = await loadProgress(await createClient());
  const q = QUESTS[no - 1];
  const locked = !progress || no > progress.completed_count + 1;
  return (
    <>
      <header className="dsc-title">
        <p className="en">QUEST {String(no).padStart(2, "0")}｜{q.en}</p>
        <h1>{q.ja}</h1>
      </header>
      <div className="dsc-panel" data-testid="dsc-quest" data-locked={locked ? "1" : "0"}>
        {locked ? (
          <p>前のクエストを完了すると開きます。<span className="en">Complete the previous quest first.</span></p>
        ) : (
          <p>このクエストの教材は準備中です。公開までお待ちください。<span className="en">This quest is being prepared.</span></p>
        )}
      </div>
      <p className="dsc-links"><Link className="ls-btn ghost" href={BASE}>HOME に戻る</Link></p>
    </>
  );
}
