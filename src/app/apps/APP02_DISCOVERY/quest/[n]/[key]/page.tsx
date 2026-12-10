import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { Flash } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { CopyButton } from "@/components/copy-button";
import { loadAnswers, loadBooks, loadConditions, loadOutline, loadProfile, loadProgress, loadScreen, loadVisionUrls } from "@/features/discovery/data";
import { BASE, QUESTS, awaitingCompletion, displayLevel } from "@/features/discovery/progress";
import { BookProgress } from "@/features/discovery/book-progress";
import {
  SCREEN_KEY, conditionLabels, focusCandidates, mapRows, motivationRows, screenTally, screensOfQuest,
  type Answers, type Field, type Outline, type Screen,
} from "@/features/discovery/content";
import { Lessons, LessonView } from "@/features/discovery/lesson";
import { photoOf, photoSrc } from "@/features/discovery/photos";
import { PowerCards, powerStats } from "@/features/discovery/parts";
import { AnswerField, CellsField } from "@/features/discovery/fields";
import { AbilityMap, MotivationChart, ProfileView } from "@/features/discovery/views";
import { app01Highlights, guidePrompt, relationPrompt, visionEntries } from "@/features/discovery/profile";
import { completeDiscovery, saveAnswer } from "../../../actions";
import { AiGuide } from "@/features/discovery/ai-guide";

export const metadata = { title: "APP02 EXPANSION｜QUEST" };

const pad = (n: number) => String(n).padStart(2, "0");

/** 外部 AI への入口（新しいタブで開くだけ。内容の自動送信はしない） */
const AI_LINKS = [
  { href: "https://chatgpt.com/", label: "ChatGPT を開く" },
  { href: "https://gemini.google.com/", label: "Gemini を開く" },
  { href: "https://claude.ai/", label: "Claude を開く" },
];

/**
 * クエストの各画面（D02〜D23）：教材本文（非公開 DB から）→ 設問（自動保存）→ 前後の画面。
 * 未解放のクエストの教材は取得できない（サーバーが拒否）。閲覧だけでは完了にならない。
 */
export default async function DiscoveryScreen({ params, searchParams }: { params: Promise<{ n: string; key: string }>; searchParams: Promise<{ error?: string }> }) {
  const { n, key } = await params;
  await requirePage({ kind: "app", code: "APP02_DISCOVERY" }, `${BASE}/quest/${n}/${key}`);
  if (!/^(10|[1-9])$/.test(n) || !SCREEN_KEY.test(key)) notFound();
  const sp = await searchParams;
  const no = Number(n);
  const q = QUESTS[no - 1];
  const supabase = await createClient();
  const [loaded, outline] = await Promise.all([loadScreen(supabase, key), loadOutline(supabase)]);

  const back = <p className="dsc-links"><Link className="ls-btn ghost" href={`${BASE}/quest/${no}`}>QUEST {pad(no)} の一覧へ</Link><Link className="ls-btn ghost" href={BASE}>HOME</Link></p>;
  if ("code" in loaded || !outline) {
    const locked = "code" in loaded && loaded.code === "DISCOVERY_PREVIOUS_QUEST_INCOMPLETE";
    // 教材そのものが読めない（有効な版がない等）ときは 404 にせず「読み込めませんでした」を出す
    if (outline && "code" in loaded && loaded.code === "NOT_FOUND") notFound();
    return (
      <>
        <header className="dsc-title"><p className="en">QUEST {pad(no)}｜{q.en}</p><h1>{q.ja}</h1></header>
        <div className="dsc-panel" role="alert" data-testid={locked ? "dsc-quest" : "dsc-content-error"} data-locked={locked ? "1" : undefined}>
          {locked ? (
            <p>前のクエストを完了すると開きます。<span className="en">Complete the previous quest first.</span></p>
          ) : (
            <p>教材を読み込めませんでした。時間をおいて再読み込みしてください。回答と進捗は失われていません。<span className="en">Could not load the content. Your answers are safe.</span></p>
          )}
        </div>
        {back}
      </>
    );
  }
  const { screen, answers } = loaded;
  if (screen.quest !== no) notFound();

  const list = screensOfQuest(outline, no);
  const idx = list.findIndex((s) => s.key === key);
  const prev = idx > 0 ? list[idx - 1] : null;
  const next = idx >= 0 && idx < list.length - 1 ? list[idx + 1] : null;
  const tally = screenTally(screen, answers);
  const ability = screen.ability ? outline.abilities.find((a) => a.no === screen.ability) : null;
  const gProfile = await loadProfile(supabase);
  const gDesires = gProfile ? app01Highlights(gProfile).desires.slice(0, 3) : [];
  const gFields = [...screen.fields, ...(screen.abilities ?? []).flatMap((b) => b.fields)];
  const gQuestions = Array.from(new Set(gFields.filter((f) => f.kind !== "ack" && f.kind !== "cells").map((f) => f.label.replace(/\s+/g, " ").slice(0, 120)))).slice(0, 5);
  const gStep = `QUEST ${pad(no)} ${q.ja}／${screen.ja}`;
  const gPurpose = ability ? `「${ability.ja}」が自分の人生願望の実現にどう関わるかを考える` : `${q.ja}を通して、自分の人生に必要な力と計画を明らかにする`;
  const guide = { step: gStep, purpose: gPurpose, desires: gDesires, questions: gQuestions, prompt: guidePrompt(gStep, gPurpose, gDesires, gQuestions), links: AI_LINKS };

  return (
    <>
      <header className={`x-head${ability ? " has-photo" : ""}`}>
        {ability ? (
          // eslint-disable-next-line @next/next/no-img-element -- 固定の装飾写真（本人の記録ではない）
          <img className="ph" src={photoSrc(photoOf(ability.no, 1)!.slot)} alt="" aria-hidden="true" />
        ) : null}
        <div className="tx">
          <p className="en">EXPANSION｜QUEST {pad(no)} {q.ja}</p>
          <h1>{screen.en}<span>｜{screen.ja}</span></h1>
          {ability ? <p className="dsc-ability-lead">{ability.lead.join(" ")}<small>{ability.kana}｜正式能力名称：{ability.formal}</small></p> : null}
          <div className="x-step" aria-label={`この工程の ${idx + 1} / ${list.length} 画面目`}>
            <span>STEP <b>{idx + 1}</b> / {list.length}</span>
            <span className="bar"><span style={{ width: `${((idx + 1) / Math.max(list.length, 1)) * 100}%` }} /></span>
          </div>
        </div>
      </header>
      <Flash error={sp.error} />
      <AiGuide data={guide} />
      <div className={screen.special === "roadmap" ? "x-wide" : undefined} data-testid="dsc-screen" data-key={screen.key} data-required={tally.required} data-done={tally.done}>
        {screen.special === "final" ? <Special screen={screen} answers={answers} outline={outline} /> : null}
        {no === 2 && idx === 0 && !ability ? (
          <section className="dsc-panel" aria-label="7つの力" data-testid="dsc-seven-cards">
            <h2 className="dsc-lesson-h">THE SEVEN POWERS OF LIFE｜人生を豊かにする7つの力</h2>
            <PowerCards stats={powerStats(outline, answers)} open detail />
          </section>
        ) : null}
        <Lessons lessons={screen.lessons} ability={screen.ability ?? null} />
        {screen.special !== "final" ? <Special screen={screen} answers={answers} outline={outline} /> : null}
        <Fields screen={screen} answers={answers} outline={outline} />
      </div>
      <nav className="dsc-pager" aria-label="画面の移動">
        {prev ? <Link className="ls-btn ghost" href={`${BASE}/quest/${no}/${prev.key}`} data-testid="dsc-prev">← {prev.en}</Link> : <span />}
        {next ? (
          <Link className="ls-btn gold" href={`${BASE}/quest/${no}/${next.key}`} data-testid="dsc-next">次へ：{next.en} →</Link>
        ) : (
          <Link className="ls-btn gold" href={`${BASE}/quest/${no}`} data-testid="dsc-to-complete">クエストの完了へ →</Link>
        )}
      </nav>
      {back}
    </>
  );
}

/** 設問の表示（per_ability は能力ごと、roadmap は 70 マスを確認の直前に挟む、relation は外部 AI の依頼文を AI 欄の直前に） */
async function Fields({ screen, answers, outline }: { screen: Screen; answers: Answers; outline: Outline }) {
  const field = (f: Field) => <AnswerField key={f.key} field={f} initial={answers[f.key]} save={saveAnswer} />;
  if (screen.special === "per_ability") {
    return (
      <>
        {(screen.abilities ?? []).map((b) => {
          const a = outline.abilities.find((x) => x.no === b.ability);
          return (
            <section key={b.ability} className="dsc-panel dsc-ability" data-ability={b.ability} aria-labelledby={`ab-${b.ability}`}>
              <h2 id={`ab-${b.ability}`} className="dsc-h">{pad(b.ability)} {a?.code}<span>｜{a?.ja}</span></h2>
              {b.criteria ? <details className="dsc-fold" open><summary>{b.criteria.title}</summary><LessonView lesson={b.criteria} level={3} /></details> : null}
              {b.fields.map(field)}
            </section>
          );
        })}
      </>
    );
  }
  if (screen.fields.length === 0) return null;
  const supabase = screen.special === "relation" ? await createClient() : null;
  const profile = supabase ? await loadProfile(supabase) : null;
  const startYear = typeof answers["q7.start_year"]?.value === "number" ? (answers["q7.start_year"].value as number) : null;
  return (
    <section className="dsc-panel" aria-labelledby="dsc-fields-h" data-testid="dsc-fields">
      <h2 id="dsc-fields-h" className="dsc-h">YOUR ANSWERS<span>｜あなたの回答（自動保存）</span></h2>
      {screen.fields.map((f) => {
        if (screen.special === "relation" && f.key === "q4.ai_text") {
          return (
            <div key={f.key}>
              <details className="dsc-fold dsc-ai" open data-testid="dsc-ai">
                <summary>外部 AI で整理する（任意・費用はかかりません）</summary>
                <ol className="dsc-ai-steps">
                  <li>下の依頼文を確かめる（必要なら、コピー後に AI の入力欄で書き換えてかまいません）</li>
                  <li>「依頼文をコピー」→「ChatGPT を開く」などで普段お使いの AI に貼り付ける</li>
                  <li>結果のうち、あなた自身の想いと一致する部分だけを下の「外部 AI による整理文」に貼り付け、必要なら直す（自動保存・4,000 字まで）</li>
                  <li>次の質問で「一致している／一部修正したい／異なる／まだ分からない」を選ぶ（AI の結果に同意しなくても完了できます）</li>
                </ol>
                <p className="dsc-note" data-testid="dsc-ai-scope">
                  <b>依頼文に含めるもの：</b>APP01 の人生願望（LEVEL01）・人生の目的（LEVEL04）・目標と期限（LEVEL09）のうち家計や人間関係の詳細でない回答、APP00 の宝物、7 つの力の名前。<br />
                  <b>含めないもの：</b>氏名・メールアドレス・未来家計簿などの金額・人間関係の詳細・ビジョンボードの画像。
                </p>
                <pre className="dsc-prompt" data-testid="dsc-ai-prompt">{relationPrompt(profile, outline.abilities)}</pre>
                <p className="dsc-ai-actions">
                  <CopyButton text={relationPrompt(profile, outline.abilities)} label="依頼文をコピー" className="ls-btn gold" />
                  {AI_LINKS.map((l) => (
                    <a key={l.href} className="ls-btn ghost" href={l.href} target="_blank" rel="noopener noreferrer" data-testid="dsc-ai-link">{l.label}</a>
                  ))}
                </p>
                <p className="dsc-note">外部の AI サービスの利用は、そのサービスの規約に従います。LIFE STAGE から AI へ自動で送信することはありません。</p>
              </details>
              {field(f)}
            </div>
          );
        }
        if (screen.special === "roadmap" && f.key === "q7.confirm") {
          return (
            <div key={f.key}>
              <h3 className="dsc-h">10 YEARS × 7 POWERS<span>｜70マス（任意）</span></h3>
              <CellsField
                initial={answers["q7.cells"]}
                save={saveAnswer}
                rows={outline.abilities.map((a) => ({ no: a.no, ja: a.ja, code: a.code }))}
                years={10}
                startYear={startYear}
                focus={focusCandidates(outline.abilities, answers)}
              />
              {field(f)}
            </div>
          );
        }
        return field(f);
      })}
    </section>
  );
}

/** 画面固有の表示（APP00/APP01 の引き継ぎ・診断結果・能力マップ・BOOK・修了条件） */
async function Special({ screen, answers, outline }: { screen: Screen; answers: Answers; outline: Outline }) {
  switch (screen.special) {
    case "profile":
    case "relation": {
      const supabase = await createClient();
      const profile = await loadProfile(supabase);
      const urls = profile ? await loadVisionUrls(supabase, visionEntries(profile).map((v) => v.key)) : {};
      return (
        <section className="dsc-panel" aria-labelledby="dsc-prof-h">
          <h2 id="dsc-prof-h" className="dsc-h">YOUR RECORDS<span>｜APP00・APP01（と以前の APP02）から引き継いだ本人の回答</span></h2>
          <p className="dsc-note">本人が確定した回答を原文のまま表示しています（AI の分析や解釈は加えていません）。</p>
          <ProfileView profile={profile} compact={screen.special === "relation"} urls={urls} abilities={outline.abilities} />
        </section>
      );
    }
    case "motivation_chart":
      return (
        <section className="dsc-panel" aria-labelledby="dsc-mc-h">
          <h2 id="dsc-mc-h" className="dsc-h">MY MOTIVATION<span>｜必要性と習得意欲</span></h2>
          <MotivationChart rows={motivationRows(outline.abilities, answers)} />
        </section>
      );
    case "ability_map":
      return (
        <section className="dsc-panel" aria-labelledby="dsc-am-h">
          <h2 id="dsc-am-h" className="dsc-h">MY ABILITY MAP<span>｜現在の自分と理想の自分</span></h2>
          <AbilityMap rows={mapRows(outline.abilities, answers)} />
        </section>
      );
    case "roadmap": {
      const focus = focusCandidates(outline.abilities, answers);
      return (
        <section className="dsc-panel" aria-labelledby="dsc-fc-h" data-testid="dsc-focus">
          <h2 id="dsc-fc-h" className="dsc-h">FOCUS CANDIDATES<span>｜重点を置く能力の候補</span></h2>
          {focus.length ? (
            <p>欲求診断で必要性・習得意欲がともに 4 以上だった能力：<b>{focus.map((x) => outline.abilities.find((a) => a.no === x)?.ja).join("、")}</b>。あくまで候補です。どの能力にどれだけ書くかは自由に決めてください。</p>
          ) : (
            <p>必要性・習得意欲がともに 4 以上の能力はありません。どの能力から書くかは自由に決めてください（すべてのマスを埋める必要はありません）。</p>
          )}
        </section>
      );
    }
    case "book":
      return <BookPanel />;
    case "final":
      return <FinalPanel screen={screen} />;
    default:
      return null;
  }
}

async function BookPanel() {
  const books = await loadBooks(await createClient());
  const latest = books?.[0] ?? null;
  const confirmed = books?.find((b) => b.confirmed_at) ?? null;
  return (
    <section className="dsc-panel dsc-current" aria-labelledby="dsc-bk-h" data-testid="dsc-book-panel">
      <h2 id="dsc-bk-h" className="dsc-h">YOUR BOOK<span>｜あなたのブック</span></h2>
      {books === null ? (
        <p role="alert">ブックの記録を読み込めませんでした。時間をおいて再読み込みしてください。</p>
      ) : confirmed ? (
        <p>第 {confirmed.version_no} 版を確認・保存済みです。ブックはいつでも見直し・再生成できます（新しい版として保存され、以前の版も残ります）。</p>
      ) : latest ? (
        <p>第 {latest.version_no} 版を生成済みです。内容を確かめて「この内容で保存する」を押すと、このクエストを完了できます。</p>
      ) : (
        <p>これまでの回答から、あなたのブックを生成します。生成・確認・保存までがこのクエストの完了条件です。</p>
      )}
      <Link className="ls-btn gold" href={`${BASE}/book`} data-testid="dsc-open-book">PERSONAL DISCOVERY BOOK を開く</Link>
    </section>
  );
}

async function FinalPanel({ screen }: { screen: Screen }) {
  const supabase = await createClient();
  const [conds, { progress }, profile, outline, answers] = await Promise.all([
    loadConditions(supabase), loadProgress(supabase), loadProfile(supabase), loadOutline(supabase), loadAnswers(supabase),
  ]);
  const labels = conditionLabels(screen);
  const waiting = progress ? awaitingCompletion(progress) : false;
  const done = !!progress?.completed_at;
  const allOk = !!conds && conds.length === 13 && conds.every((c) => c.satisfied);
  const level = progress ? displayLevel(progress) : 0;
  const desires = profile ? app01Highlights(profile).desires : [];
  const focus = outline && answers ? focusCandidates(outline.abilities, answers).map((n) => outline.abilities.find((a) => a.no === n)?.ja).filter(Boolean) : [];
  return (
    <>
    {progress ? <BookProgress level={level} cleared={Array.from({ length: Math.min(progress.completed_count, 10) }, (_, i) => i + 1)} compact /> : null}
    {done ? (
      <section className="x-complete" data-testid="dsc-complete-message">
        <p className="k">EXPANSION COMPLETE｜修了</p>
        <h2>あなたは、自分の可能性を発見しました。</h2>
        {desires.length ? <p>望む人生：<b>{desires.slice(0, 3).join("／")}</b></p> : null}
        {focus.length ? <p>そのために伸ばしたいと選んだ力：<b>{focus.join("・")}</b></p> : null}
        <p className="en">この本は能力の認定ではなく、これからの成長を選ぶための記録です。いつでも見返せます。</p>
      </section>
    ) : null}
    <section className="dsc-panel" aria-labelledby="dsc-fin-h" data-testid="dsc-final">
      <h2 id="dsc-fin-h" className="dsc-h">COMPLETION CHECK<span>｜修了条件（13 項目）</span></h2>
      {!conds ? (
        <p role="alert">修了条件を読み込めませんでした。時間をおいて再読み込みしてください。</p>
      ) : (
        <ul className="dsc-conds" data-testid="dsc-conds">
          {conds.map((c) => (
            <li key={c.code} data-ok={c.satisfied ? "1" : "0"} data-code={c.code}>
              <span className="mk" aria-hidden="true">{c.satisfied ? "✓" : "—"}</span>
              <span className="nm">{labels[c.code] ?? c.code}</span>
              {c.satisfied ? <span className="st">確認済み</span> : <Link href={`${BASE}/quest/${c.quest_no}`}>QUEST {pad(c.quest_no)} へ</Link>}
            </li>
          ))}
        </ul>
      )}
      {done ? (
        <p data-testid="dsc-final-done">修了済みです。<Link href={`${BASE}/book`}>PERSONAL DISCOVERY BOOK</Link> と <Link href={BASE}>HOME</Link> の本でいつでも見返せます。</p>
      ) : waiting && allOk ? (
        <form action={completeDiscovery} data-testid="dsc-complete">
          <p>すべての条件を満たしています。あなた自身の操作で修了を確定してください。確定すると 100% COMPLETE になります。</p>
          <SubmitButton className="ls-btn gold">修了を確定する</SubmitButton>
        </form>
      ) : (
        <p className="dsc-note">10 のクエストの完了と 13 の条件がそろうと、ここで修了を確定できます。</p>
      )}
    </section>
    </>
  );
}
