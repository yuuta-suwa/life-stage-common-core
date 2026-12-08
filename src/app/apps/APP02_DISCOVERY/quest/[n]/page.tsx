import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { Flash } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { loadAnswers, loadOutline, loadProgress, loadQuestStatus } from "@/features/discovery/data";
import { BASE, QUESTS } from "@/features/discovery/progress";
import { screenOfKey, screensOfQuest } from "@/features/discovery/content";
import { completeQuest } from "../../actions";

export const metadata = { title: "APP02 EXPANSION｜QUEST" };

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * クエストの入口：このクエストの画面一覧・必須回答の状況・「クエストを完了する」。
 * 開いただけでは進捗は増えない（完了はサーバーが必須回答の充足を確認したときだけ記録）。
 */
export default async function DiscoveryQuest({ params, searchParams }: { params: Promise<{ n: string }>; searchParams: Promise<{ error?: string }> }) {
  const { n } = await params;
  await requirePage({ kind: "app", code: "APP02_DISCOVERY" }, `${BASE}/quest/${n}`);
  if (!/^(10|[1-9])$/.test(n)) notFound();
  const sp = await searchParams;
  const no = Number(n);
  const q = QUESTS[no - 1];
  const supabase = await createClient();
  const [{ progress }, outline, status, answers] = await Promise.all([
    loadProgress(supabase), loadOutline(supabase), loadQuestStatus(supabase, no), loadAnswers(supabase),
  ]);

  const title = (
    <header className="x-head">
      <div className="tx">
        <p className="en">EXPANSION｜QUEST {pad(no)} / 10</p>
        <h1>{q.en}<span>｜{q.ja}</span></h1>
        <p className="dsc-ability-lead">この工程を終えると、本の区画 {pad(no)} が完成します。</p>
      </div>
    </header>
  );
  const back = <p className="dsc-links"><Link className="ls-btn ghost" href={BASE}>HOME に戻る</Link></p>;

  if (!progress || !outline || !status || !answers) {
    return (
      <>
        {title}
        <div className="dsc-panel" role="alert" data-testid="dsc-content-error">
          <p>教材を読み込めませんでした。時間をおいて再読み込みしてください。回答と進捗は失われていません。</p>
          <span className="en">Could not load the content. Your answers are safe.</span>
        </div>
        {back}
      </>
    );
  }
  if (!status.unlocked) {
    return (
      <>
        {title}
        <div className="dsc-panel" data-testid="dsc-quest" data-locked="1">
          <p>前のクエストを完了すると開きます。<span className="en">Complete the previous quest first.</span></p>
        </div>
        {back}
      </>
    );
  }

  const screens = screensOfQuest(outline, no);
  const missing = status.missing;
  const missingByScreen = new Map<string, number>();
  for (const k of missing) {
    const s = screenOfKey(outline, k);
    if (s) missingByScreen.set(s.key, (missingByScreen.get(s.key) ?? 0) + 1);
  }
  const answered = (keys: string[]) => keys.filter((k) => answers[k]).length;

  return (
    <>
      {title}
      <Flash error={sp.error} />
      <div className="dsc-panel" data-testid="dsc-quest" data-locked="0" data-cleared={status.cleared ? "1" : "0"} data-missing={missing.length}>
        <h2 className="dsc-h">STEPS<span>｜このクエストの流れ</span></h2>
        <ol className="dsc-steps" data-testid="dsc-steps">
          {screens.map((s, i) => {
            const m = missingByScreen.get(s.key) ?? 0;
            return (
              <li key={s.key} data-state={m > 0 ? "todo" : "ok"}>
                <Link href={`${BASE}/quest/${no}/${s.key}`} data-testid={`dsc-step-${s.key}`}>
                  <span className="no">{pad(i + 1)}</span>
                  <span className="nm">{s.en}<small>{s.ja}</small></span>
                  <span className="st">{m > 0 ? `必須 残り${m}` : s.keys.length ? `回答 ${answered(s.keys)}/${s.keys.length}` : "教材"}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>

      <section className="dsc-panel dsc-current" aria-labelledby="dsc-qc-h" data-testid="dsc-quest-complete">
        {status.cleared ? (
          <>
            <h2 id="dsc-qc-h" className="dsc-h">QUEST CLEAR<span>｜完了済み</span></h2>
            <p>このクエストは完了しています。回答はいつでも見直し・修正できます（進捗は変わりません）。</p>
            {no < 10 ? <Link className="ls-btn gold" href={`${BASE}/quest/${no + 1}`}>次のクエストへ</Link> : <Link className="ls-btn gold" href={`${BASE}/quest/10/D23`}>修了の確認へ</Link>}
          </>
        ) : (
          <>
            <h2 id="dsc-qc-h" className="dsc-h">COMPLETE THIS QUEST<span>｜クエストを完了する</span></h2>
            {missing.length > 0 ? (
              <>
                <p>完了には、次の必須項目への回答（または認められた保留）が必要です。</p>
                <ul className="dsc-missing" data-testid="dsc-missing">
                  {screens.filter((s) => missingByScreen.has(s.key)).map((s) => (
                    <li key={s.key}><Link href={`${BASE}/quest/${no}/${s.key}`}>{s.en}｜{s.ja}</Link>：残り {missingByScreen.get(s.key)} 項目</li>
                  ))}
                  {missing.includes("book") ? <li><Link href={`${BASE}/book`}>PERSONAL DISCOVERY BOOK の生成・確認・保存</Link></li> : null}
                </ul>
              </>
            ) : (
              <p>必須項目はそろっています。内容を確かめてから完了してください。</p>
            )}
            <form action={completeQuest}>
              <input type="hidden" name="quest" value={no} />
              <SubmitButton className="ls-btn gold" disabled={missing.length > 0}>クエストを完了する</SubmitButton>
            </form>
          </>
        )}
      </section>
      {back}
    </>
  );
}
