import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { loadAnswers, loadOutline, loadProgress } from "@/features/discovery/data";
import { BASE } from "@/features/discovery/progress";
import { PowerCards, QuestSteps, powerStats } from "@/features/discovery/parts";

export const metadata = { title: "APP02 EXPANSION｜LEARNING" };

/** LEARNING｜10 の工程と 7 つの力。完了・回答の状態はサーバーの記録だけから表示する（閲覧では増えない） */
export default async function DiscoveryLearning() {
  await requirePage({ kind: "app", code: "APP02_DISCOVERY" }, `${BASE}/learning`);
  const supabase = await createClient();
  const [{ progress }, outline, answers] = await Promise.all([loadProgress(supabase), loadOutline(supabase), loadAnswers(supabase)]);
  return (
    <>
      <header className="x-hero small">
        <p className="ey">LEARNING｜学ぶ</p>
        <h1>10 の工程と 7 つの力</h1>
        <p className="lead">工程は順に開きます。完了した工程はいつでも見返し、回答を直せます。</p>
      </header>
      {progress ? (
        <>
          <div className="x-sec"><h2 id="dsc-l-h">10 STEPS</h2><span>{progress.completed_count} / 10 工程完了</span></div>
          <QuestSteps completed={progress.completed_count} testId="dsc-learning-quests" labelledBy="dsc-l-h" />
        </>
      ) : (
        <div className="dsc-panel" role="alert"><p>進捗を読み込めませんでした。記録は失われていません。</p></div>
      )}
      {outline ? (
        <>
          <div className="x-sec"><h2>THE SEVEN POWERS</h2><span>人生を豊かにする 7 つの力</span></div>
          <PowerCards stats={powerStats(outline, answers)} open={(progress?.completed_count ?? 0) >= 1} detail />
          <p className="x-note">回答数は学習の記録です。能力の点数や認定ではありません。</p>
        </>
      ) : null}
    </>
  );
}
