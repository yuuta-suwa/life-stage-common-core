import Link from "next/link";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { Flash } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { loadProgress } from "@/features/discovery/data";
import { BASE, QUESTS, awaitingCompletion, displayLevel, fxPlan, nextQuest, percentOf, questHref } from "@/features/discovery/progress";
import { ProgressVisual } from "@/features/discovery/visual";
import { DiscoveryFx } from "@/features/discovery/fx";
import { completeDiscovery, markCompletionSeen, markProgressSeen } from "./actions";

export const metadata = { title: "APP02 DISCOVERY｜HOME" };

/**
 * D01 HOME（QUEST PROGRESS SYSTEM Ver.1.0 §09）
 * 並び：タイトル → 進捗ビジュアル → 現在のクエスト → 学習を始める／続きから再開 → 10 クエストの状態 → BOOK・履歴。
 * 進捗はサーバーの完了記録だけから算出（閲覧・保存失敗・経過時間・得点では増えない）。
 */
export default async function DiscoveryHome({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requirePage({ kind: "app", code: "APP02_DISCOVERY" }, BASE);
  const sp = await searchParams;
  const { progress, error } = await loadProgress(await createClient());

  const title = (
    <header className="dsc-title">
      <p className="en">APP02 DISCOVERY｜THE NEW WORLD</p>
      <h1>QUEST PROGRESS<span>｜自分の可能性を発見する旅</span></h1>
    </header>
  );

  // 読み込み失敗時は 0% と見せない（記録が消えたように見せない）
  if (error || !progress) {
    return (
      <>
        {title}
        <div className="dsc-panel" role="alert" data-testid="dsc-load-error">
          <p>進捗を読み込めませんでした。記録は失われていません。時間をおいて再読み込みしてください。</p>
          <p className="en">Could not load your progress. Your records are safe.</p>
          <Link className="ls-btn ghost" href={BASE}>再読み込み</Link>
        </div>
      </>
    );
  }

  const level = displayLevel(progress);
  const pct = percentOf(level);
  const next = nextQuest(progress);
  const waiting = awaitingCompletion(progress);
  const completed = level === 10;
  const prefetch = level < 9 ? level + 1 : null;
  const plan = fxPlan(progress);

  return (
    <>
      {title}
      <Flash error={sp.error} />
      <ProgressVisual level={level} prefetchLevel={prefetch} />
      <p className="dsc-status" data-testid="dsc-percent" data-percent={pct} data-count={progress.completed_count}>
        <b>{progress.completed_count}</b> / 10 QUESTS
        {completed ? <span className="done">COMPLETE</span> : waiting ? <span className="wait">修了の確認待ち</span> : null}
      </p>

      <section className="dsc-panel dsc-current" aria-labelledby="dsc-current-h" data-testid="dsc-current">
        {completed ? (
          <>
            <h2 id="dsc-current-h" className="dsc-h">DISCOVERY COMPLETE<span>｜修了</span></h2>
            <p>10 のクエストを完了し、自分の可能性を発見しました。</p>
          </>
        ) : waiting ? (
          <>
            <h2 id="dsc-current-h" className="dsc-h">FINAL CHECK<span>｜修了の確認</span></h2>
            <p>10 のクエストをすべて完了しました。内容を確かめ、あなた自身の操作で修了を確定してください。確定すると 100% COMPLETE になります。</p>
            <form action={completeDiscovery} data-testid="dsc-complete">
              <SubmitButton className="ls-btn gold">修了を確定する</SubmitButton>
            </form>
          </>
        ) : next ? (
          <>
            <h2 id="dsc-current-h" className="dsc-h">CURRENT QUEST<span>｜現在のクエスト</span></h2>
            <div className="dsc-current-row">
              <p className="dsc-qname"><span className="no">QUEST {String(next.no).padStart(2, "0")}</span>{next.en}<small>{next.ja}</small></p>
              <Link className="ls-btn gold" href={questHref(next.no)} data-testid="dsc-cta">
                {progress.completed_count === 0 ? "学習を始める" : "続きから再開"}
              </Link>
            </div>
          </>
        ) : null}
      </section>

      <section className="dsc-panel" aria-labelledby="dsc-quests-h">
        <h2 id="dsc-quests-h" className="dsc-h">10 QUESTS<span>｜クエストの状態</span></h2>
        <ol className="dsc-quests" data-testid="dsc-quests">
          {QUESTS.map((q) => {
            const state = q.no <= progress.completed_count ? "done" : q.no === progress.completed_count + 1 ? "current" : "locked";
            return (
              <li key={q.no} className={state} data-state={state}>
                <span className="no">{String(q.no).padStart(2, "0")}</span>
                <span className="nm">{q.en}<small>{q.ja}</small></span>
                <span className="st">{state === "done" ? "CLEAR" : state === "current" ? "NOW" : "LOCKED"}</span>
              </li>
            );
          })}
        </ol>
      </section>

      <nav className="dsc-links" aria-label="BOOK・履歴">
        <Link className="ls-btn ghost" href={`${BASE}/journey`} data-testid="dsc-journey-link">MY DISCOVERY JOURNEY｜到達の記録</Link>
        <Link className="ls-btn ghost" href={questHref(10)} aria-disabled={!completed}>PERSONAL DISCOVERY BOOK</Link>
      </nav>

      <DiscoveryFx plan={plan} completedAt={progress.completed_at} markProgressSeen={markProgressSeen} markCompletionSeen={markCompletionSeen} />
    </>
  );
}
