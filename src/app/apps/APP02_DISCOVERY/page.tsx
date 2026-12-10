import Link from "next/link";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { Flash } from "@/components/ui";
import { loadAnswers, loadOutline, loadProfile, loadProgress } from "@/features/discovery/data";
import { DesireCard, PowerCards, QuestSteps, bookNotes, powerStats } from "@/features/discovery/parts";
import { app01Highlights } from "@/features/discovery/profile";
import { BASE, awaitingCompletion, displayLevel, fxPlan, nextQuest, percentOf, questHref } from "@/features/discovery/progress";
import { BookProgress } from "@/features/discovery/book-progress";
import { DiscoveryFx } from "@/features/discovery/fx";
import { markCompletionSeen, markProgressSeen } from "./actions";

export const metadata = { title: "APP02 EXPANSION｜HOME" };

/**
 * D01 HOME（QUEST PROGRESS SYSTEM Ver.1.0 §09）
 * 並び：タイトル → 進捗ビジュアル → 現在のクエスト → 学習を始める／続きから再開 → 10 クエストの状態 → BOOK・履歴。
 * 進捗はサーバーの完了記録だけから算出（閲覧・保存失敗・経過時間・得点では増えない）。
 */
export default async function DiscoveryHome({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requirePage({ kind: "app", code: "APP02_DISCOVERY" }, BASE);
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ progress, error }, outline, answers, profile] = await Promise.all([loadProgress(supabase), loadOutline(supabase), loadAnswers(supabase), loadProfile(supabase)]);
  const stats = outline ? powerStats(outline, answers) : null;
  const hl = profile ? app01Highlights(profile) : null;

  const title = (
    <header className="x-hero">
      <p className="ey">LIFE STAGE｜EXPANSION 拡張</p>
      <h1>自分の可能性を広げる。</h1>
      <p className="lead">望む人生に必要な力を知り、自分にも成長できる可能性があることを発見する 10 の工程。</p>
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
  const plan = fxPlan(progress);

  return (
    <>
      {title}
      <Flash error={sp.error} />
      <BookProgress level={level} cleared={progress.completed_quests.map((q) => q.quest_no)}
        dates={Object.fromEntries(progress.completed_quests.map((q) => [q.quest_no, q.cleared_at]))}
        notes={bookNotes(outline, answers, hl?.desires ?? [])} />
      <p className="dsc-status" data-testid="dsc-percent" data-percent={pct} data-count={progress.completed_count}>
        <b>{progress.completed_count}</b> / 10 工程完了
        {completed ? <span className="done">COMPLETE</span> : waiting ? <span className="wait">修了の確認待ち</span> : null}
      </p>

      <section className="x-now" aria-labelledby="dsc-current-h" data-testid="dsc-current">
        {completed ? (
          <>
            <div>
              <p className="k">EXPANSION COMPLETE｜修了</p>
              <h2 id="dsc-current-h">10 の工程を終え、あなたの可能性を一冊にまとめました。</h2>
              <p className="en">いつでも見返し、振り返ることができます。</p>
            </div>
            <Link className="ls-btn gold" href={`${BASE}/book`}>BOOK を開く</Link>
          </>
        ) : waiting ? (
          <>
            <div>
              <p className="k">FINAL CHECK｜修了の確認</p>
              <h2 id="dsc-current-h">10 の工程をすべて完了しました。</h2>
              <p className="cnt">13 の修了条件を確かめ、あなた自身の操作で修了を確定してください。確定すると本が完成し、100% になります。</p>
            </div>
            <Link className="ls-btn gold" href={`${BASE}/quest/10/D23`} data-testid="dsc-to-final">修了の確認へ</Link>
          </>
        ) : next ? (
          <>
            <div>
              <p className="k">NOW｜いま取り組む工程 {String(next.no).padStart(2, "0")} / 10</p>
              <h2 id="dsc-current-h" className="dsc-qname">{next.ja}</h2>
              <p className="en">{next.en}</p>
              <p className="cnt">この工程を終えると、本の区画 {String(next.no).padStart(2, "0")} が完成します。</p>
            </div>
            <Link className="ls-btn gold" href={questHref(next.no)} data-testid="dsc-cta">
              {progress.completed_count === 0 ? "学習を始める" : "続きから再開"}
            </Link>
          </>
        ) : null}
      </section>

      <div className="x-sec"><h2 id="dsc-quests-h">LEARNING</h2><span>10 の工程</span></div>
      <QuestSteps completed={progress.completed_count} labelledBy="dsc-quests-h" />

      {stats ? (
        <>
          <div className="x-sec"><h2>THE SEVEN POWERS</h2><span>7つの力の学習状況</span></div>
          <PowerCards stats={stats} open={progress.completed_count >= 1} />
        </>
      ) : null}

      {profile ? (
        <>
          <div className="x-sec"><h2>MY DESIRE</h2><span>私の人生願望</span></div>
          <DesireCard desires={hl!.desires} purpose={hl!.purpose} />
        </>
      ) : null}

      <div className="x-sec"><h2>LIBRARY</h2><span>成果物と記録</span></div>
      <nav className="x-library" aria-label="成果物と記録">
        <Link href={`${BASE}/book`} aria-disabled={progress.completed_count < 9} data-testid="dsc-book-link"><b>PERSONAL DISCOVERY BOOK</b><span>私の可能性発見ブック（全 10 章）</span></Link>
        <Link href={`${BASE}/journey`} data-testid="dsc-journey-link"><b>MY DISCOVERY JOURNEY</b><span>到達の記録</span></Link>
      </nav>

      <DiscoveryFx plan={plan} completedAt={progress.completed_at} markProgressSeen={markProgressSeen} markCompletionSeen={markCompletionSeen} />
    </>
  );
}
