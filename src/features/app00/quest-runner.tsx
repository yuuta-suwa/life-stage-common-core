"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { confirmQuest, saveDiscovery, saveQuest, setHold } from "@/app/apps/APP00/actions";
import { messageFor } from "@/lib/errors";
import { CopyButton } from "@/components/copy-button";
import {
  A0, CARD_KINDS, answerText, isAnswered, missingQuestions, parseCards, rows, str,
  type Answers, type CardKind, type Discovery, type DiscoveryCard, type Quest, type Question,
} from "./content";
import { buildDiscoveryPrompt } from "./ai";
import { A0Pic, CineHero } from "./cine";
import { CHAPTER_PHOTOS, QUEST_PHOTOS, missionPhoto } from "./photos";
import { sectionOf } from "./content";

type Step = "hook" | "story" | "mission" | "discovery" | "treasure" | "clear";
const STEPS: { key: Step; en: string; ja: string }[] = [
  { key: "hook", en: "HOOK", ja: "問い" }, { key: "story", en: "STORY", ja: "物語" }, { key: "mission", en: "MISSION", ja: "自己探求" },
  { key: "discovery", en: "DISCOVERY", ja: "発見の整理" }, { key: "treasure", en: "MY TREASURE", ja: "私の発見" }, { key: "clear", en: "CLEAR", ja: "確定" },
];
type SaveState = "saved" | "saving" | "dirty" | "error" | "conflict";
type Initial = { answers: Answers; discovery: Discovery; treasure: string; step: string; status: string; updatedAt: string; confirmedAt: string | null; version: number } | null;
type ServerCopy = { answers: Answers; discovery: Discovery; treasure: string; updatedAt: string };

export function QuestRunner({ quest, initial, context, victoryCount, next, view }: {
  quest: Quest;
  initial: Initial;
  context: { label: string; text: string }[];
  victoryCount: number;
  next: { no: number; en: string; ja: string } | null;
  view?: string;
}) {
  const router = useRouter();
  const completed = initial?.status === "completed";
  const sec = sectionOf(quest.no);
  /** CHAPTER CLEAR：その章の最後の QUEST を確定したとき（演出のみ。進捗・判定は変えない） */
  const chapterEnd = sec.quests[sec.quests.length - 1] === quest.no;
  const [step, setStep] = useState<Step>(() => {
    if (completed) return view === "edit" ? "mission" : "treasure";
    if (!initial) return "hook";
    const s = initial.step as Step;
    return s === "clear" ? "treasure" : STEPS.some((x) => x.key === s) ? s : "mission";
  });
  const [storyIdx, setStoryIdx] = useState(0);
  const [qIdx, setQIdx] = useState(() => {
    if (!initial) return 0;
    const i = quest.questions.findIndex((q) => !q.optional && !isAnswered(q, initial.answers[q.id]));
    return i < 0 ? 0 : i;
  });
  const [answers, setAnswers] = useState<Answers>(initial?.answers ?? {});
  const [discovery, setDiscovery] = useState<Discovery>(initial?.discovery ?? {});
  const [treasure, setTreasure] = useState(initial?.treasure ?? "");
  const [isCompleted, setCompleted] = useState(completed);
  const [save, setSave] = useState<SaveState>("saved");
  const [conflict, setConflict] = useState<ServerCopy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [clear, setClear] = useState<{ version: number } | null>(null);
  const [noCards, setNoCards] = useState(false);
  const expected = useRef<string | null>(initial?.updatedAt ?? null);
  const dirtyA = useRef(false);
  const dirtyD = useRef(false);
  // 保存は1件ずつ順番に実行し、常に最新の内容を送る（保存中に入力した内容を取りこぼさない）
  const chain = useRef<Promise<void>>(Promise.resolve());
  const latest = useRef({ answers, discovery, treasure, step });
  useLayoutEffect(() => { latest.current = { answers, discovery, treasure, step }; });
  const storageKey = `a0-quest-${quest.no}`;

  /* ---------- 保存（自動保存・競合検出・未送信の保持） ---------- */
  const flush = useCallback((nextStep?: Step) => {
    const run = async () => {
    setSave("saving");
    try {
      if (dirtyA.current || nextStep || !expected.current) {
        dirtyA.current = false;
        const { answers, step } = latest.current; // 送信直前の最新の内容
        const r = await saveQuest(quest.no, answers, nextStep ?? step, expected.current);
        if (!r.ok) {
          if (r.code === "CONFLICT" && r.server) { setConflict(r.server); setSave("conflict"); return; }
          dirtyA.current = true;
          setSave("error");
          setError(r.code);
          return;
        }
        expected.current = r.updatedAt;
        if (r.status === "in_progress") setCompleted(false);
      }
      if (dirtyD.current) {
        dirtyD.current = false;
        const { discovery, treasure } = latest.current; // 送信直前の最新の内容
        const r = await saveDiscovery(quest.no, discovery, treasure, expected.current);
        if (!r.ok) {
          if (r.code === "CONFLICT" && r.server) { setConflict(r.server); setSave("conflict"); return; }
          dirtyD.current = true;
          setSave("error");
          setError(r.code);
          return;
        }
        expected.current = r.updatedAt;
        if (r.status === "in_progress") setCompleted(false);
      }
      setSave("saved");
      setError(null);
      try { localStorage.removeItem(storageKey); } catch { /* 端末保存が使えない場合は無視 */ }
    } catch {
      setSave("error");
      setError("NETWORK");
    }
    };
    chain.current = chain.current.then(run, run);
    return chain.current;
  }, [quest.no, storageKey]);

  useEffect(() => {
    if (save !== "dirty") return;
    try { localStorage.setItem(storageKey, JSON.stringify({ answers, discovery, treasure, at: Date.now() })); } catch { /* 無視 */ }
    const t = setTimeout(() => void flush(), 900);
    return () => clearTimeout(t);
  }, [save, answers, discovery, treasure, flush, storageKey]);

  const setAnswer = (id: string, v: unknown) => { setAnswers((a) => ({ ...a, [id]: v })); dirtyA.current = true; setSave("dirty"); };
  const touchD = () => { dirtyD.current = true; setSave("dirty"); };
  const go = async (s: Step) => {
    setStep(s);
    window.scrollTo({ top: 0, behavior: "auto" });
    if (s !== "clear") await flush(s);
  };

  const missing = useMemo(() => missingQuestions(quest, answers), [quest, answers]);
  const prompt = useMemo(() => buildDiscoveryPrompt(quest, answers, context), [quest, answers, context]);
  const cards = discovery.cards ?? [];
  const setCards = (c: DiscoveryCard[]) => { setDiscovery((d) => ({ ...d, cards: c })); touchD(); };
  const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random()).slice(2));

  async function doConfirm() {
    setError(null);
    if (missing.length) { setError("REQUIRED_MISSING"); return; }
    if (!treasure.trim()) { setError("TREASURE_REQUIRED"); return; }
    await flush();
    const r = await confirmQuest(quest.no);
    if (!r.ok) { setError(r.code); return; }
    setCompleted(true);
    setClear({ version: r.version });
    setStep("clear");
  }

  async function hold() {
    await flush();
    const r = await setHold(quest.no, true);
    if (r.ok) router.push(`${A0}?held=${quest.no}`);
    else setError(r.code);
  }

  const stepIndex = STEPS.findIndex((s) => s.key === step);
  const err = error ? messageFor(error === "REQUIRED_MISSING" ? "REQUIRED_MISSING" : error) : null;
  const q = quest.questions[qIdx];
  const groupStart = q && (qIdx === 0 || quest.questions[qIdx - 1].group !== q.group);

  return (
    <div className="a0-quest" data-testid="a0-quest" data-step={step}>
      <div className="a0-qhead a0-noprint">
        <div>
          <p className="a0-eyebrow" style={{ margin: 0 }}>QUEST {String(quest.no).padStart(2, "0")} ｜ {quest.en}</p>
          <div className="a0-steps" aria-label="QUEST の工程">
            {STEPS.map((s, i) => <span key={s.key} className={i === stepIndex ? "on" : i < stepIndex ? "done" : ""} aria-current={i === stepIndex ? "step" : undefined}>{s.en}</span>)}
          </div>
        </div>
        <div className="a0-row">
          <span className={`a0-save ${save === "saved" ? "saved" : save === "saving" || save === "dirty" ? "saving" : "error"}`} role="status" data-testid="a0-save">
            {save === "saved" ? "保存済み" : save === "saving" || save === "dirty" ? "保存中…" : save === "conflict" ? "他の端末の保存があります" : "保存できませんでした"}
          </span>
          {save === "error" ? <button type="button" className="a0-btn small" onClick={() => void flush()}>再試行</button> : null}
          {!isCompleted && step !== "clear" ? <button type="button" className="a0-btn small ghost" onClick={() => void hold()}>ここで中断する</button> : null}
        </div>
      </div>

      {conflict ? (
        <div className="a0-notice error" role="alert" style={{ marginBottom: 14 }}>
          <b>別の端末・タブで先に保存されています。</b> 上書きせずに止めています。どちらを残しますか？
          <div className="a0-row" style={{ marginTop: 10 }}>
            <button type="button" className="a0-btn small" onClick={() => { setAnswers(conflict.answers); setDiscovery(conflict.discovery); setTreasure(conflict.treasure); expected.current = conflict.updatedAt; setConflict(null); setSave("saved"); }}>他の端末の内容を使う</button>
            <button type="button" className="a0-btn small primary" onClick={() => { expected.current = conflict.updatedAt; setConflict(null); dirtyA.current = true; dirtyD.current = true; void flush(); }}>この端末の内容で保存し直す</button>
          </div>
        </div>
      ) : null}
      {err && step !== "treasure" ? <p className="a0-notice error" role="alert">{err.ja}</p> : null}

      {/* ---------- HOOK ---------- */}
      {step === "hook" ? (
        <section className="a0-hook a0-slide">
          <CineHero photo={QUEST_PHOTOS[quest.no]} tall testId="a0-quest-hero"
            eyebrow={<>{CHAPTER_PHOTOS[sec.id].label}｜QUEST {String(quest.no).padStart(2, "0")}</>}
            title={<h1 className="a0-cine-title">{quest.en}</h1>}
            sub={<p>{quest.ja}</p>}>
            <p className="a0-cine-hook">{quest.hook}</p>
          </CineHero>
          <div className="a0-panel" style={{ maxWidth: 560, margin: "0 auto 22px", textAlign: "left" }}>
            <p className="a0-eyebrow">THIS QUEST</p>
            <p style={{ margin: 0 }}>{quest.gain}</p>
            <p className="a0-small a0-muted" style={{ margin: "8px 0 0" }}>所要時間の目安：約 {quest.minutes} 分（途中で中断できます）｜成果物：{quest.artifact}</p>
          </div>
          <button type="button" className="a0-btn primary big" onClick={() => void go("story")}>QUEST をはじめる</button>
        </section>
      ) : null}

      {/* ---------- STORY ---------- */}
      {step === "story" ? (
        <section className="a0-panel ivory a0-slide a0-story-panel" key={`s${storyIdx}`}>
          <figure className="a0-story-fig"><A0Pic photo={QUEST_PHOTOS[quest.no]} sizes="(min-width: 900px) 860px, 92vw" /></figure>
          <div className="a0-story">
            <p className="a0-eyebrow">STORY {storyIdx + 1} / {quest.story.length}</p>
            <h2>{quest.story[storyIdx].title}</h2>
            <p>{quest.story[storyIdx].body}</p>
          </div>
          <div className="a0-dots" style={{ margin: "10px 0" }}>{quest.story.map((_, i) => <i key={i} className={i === storyIdx ? "on" : ""} />)}</div>
          <div className="a0-actions">
            <button type="button" className="a0-btn ghost" onClick={() => (storyIdx ? setStoryIdx(storyIdx - 1) : void go("hook"))}>戻る</button>
            {storyIdx < quest.story.length - 1
              ? <button type="button" className="a0-btn primary" onClick={() => setStoryIdx(storyIdx + 1)}>次へ</button>
              : <button type="button" className="a0-btn primary" onClick={() => void go("mission")}>MISSION へ</button>}
          </div>
        </section>
      ) : null}

      {/* ---------- MISSION ---------- */}
      {step === "mission" && q ? (
        <div className="a0-mission">
        <aside className="a0-maside" aria-label="この QUEST の目的">
          <figure><A0Pic photo={QUEST_PHOTOS[quest.no]} sizes="(min-width: 1024px) 320px, 0px" /></figure>
          <p className="a0-eyebrow" style={{ margin: "12px 0 2px" }}>QUEST {String(quest.no).padStart(2, "0")}｜MISSION</p>
          <p className="t">{quest.ja}</p>
          <p className="a0-small a0-muted" style={{ margin: 0 }}>{quest.gain}</p>
        </aside>
        <section>
          {quest.no === 5 ? (
            <div className="a0-panel" style={{ marginBottom: 14 }}>
              <p className="a0-eyebrow">LIFE VICTORY LOG</p>
              <p style={{ margin: "0 0 10px" }}>達成・挑戦・困難の克服・貢献・継続・成長の経験を、時期と一緒に記録します。記録した経験：<b data-testid="a0-victory-count">{victoryCount} 件</b></p>
              <Link className="a0-btn primary" href={`${A0}/victory?from=quest`}>経験を記録する（VICTORY JOURNEY）</Link>
            </div>
          ) : null}
          <div className="a0-progress" aria-hidden="true"><i style={{ width: `${((qIdx + 1) / quest.questions.length) * 100}%` }} /></div>
          <div className="a0-panel ivory a0-slide" key={q.id}>
            {(() => { const mp = missionPhoto(quest.no, q.id, q.group); return mp ? (
              <figure className="a0-mphoto" data-testid="a0-mphoto"><A0Pic photo={mp} sizes="(min-width: 1024px) 600px, 92vw" /><figcaption>{mp.caption}</figcaption></figure>
            ) : null; })()}
            {groupStart && q.group ? (
              <div style={{ marginBottom: 12 }}>
                <p className="a0-eyebrow" style={{ margin: 0 }}>{q.group}</p>
                {q.groupIntro ? <p className="a0-small a0-muted" style={{ margin: "4px 0 0" }}>{q.groupIntro}</p> : null}
              </div>
            ) : q.group ? <p className="a0-eyebrow" style={{ margin: 0 }}>{q.group}</p> : null}
            <p className="a0-small a0-muted" style={{ margin: 0 }}>{q.id} ｜ {qIdx + 1} / {quest.questions.length}{q.optional ? "（任意）" : ""}</p>
            <h2 className="a0-question" id={`label-${q.id}`}>{q.text}</h2>
            <QuestionInput q={q} value={answers[q.id]} onChange={(v) => setAnswer(q.id, v)} />
            {q.example ? <p className="a0-small a0-muted" style={{ marginTop: 10 }}>例：{q.example}</p> : null}
            {q.hint ? <p className="a0-small a0-muted">{q.hint}</p> : null}
            {qIdx === 0 ? <p className="a0-small a0-muted">音声でも入力できます（キーボードのマイクボタンで話すと文字になります）。入力は自動で保存されます。</p> : null}
            {context.length && quest.no === 15 ? (
              <details style={{ marginTop: 12 }}>
                <summary className="a0-link a0-small">これまでの発見を見る（参考）</summary>
                <ul className="a0-small">{context.map((c) => <li key={c.label}><b>{c.label}</b>：<span className="a0-pre">{c.text}</span></li>)}</ul>
              </details>
            ) : null}
          </div>
          <div className="a0-actions">
            <button type="button" className="a0-btn ghost" onClick={() => (qIdx ? setQIdx(qIdx - 1) : void go("story"))}>戻る</button>
            <button type="button" className="a0-btn" onClick={() => void flush()}>一時保存</button>
            {qIdx < quest.questions.length - 1
              ? <button type="button" className="a0-btn primary" onClick={() => { setQIdx(qIdx + 1); window.scrollTo({ top: 0 }); }}>次へ</button>
              : <button type="button" className="a0-btn primary" onClick={() => {
                  if (missing.length) { setError("REQUIRED_MISSING"); setQIdx(quest.questions.indexOf(missing[0])); return; }
                  if (quest.no === 5 && victoryCount === 0) { setError("VICTORY_REQUIRED"); return; }
                  setError(null); void go("discovery");
                }}>発見の整理へ</button>}
          </div>
          {missing.length && qIdx === quest.questions.length - 1 ? (
            <p className="a0-small a0-muted">まだ答えていない設問：{missing.map((m) => m.id).join("、")}（設問番号を押すと移動します）</p>
          ) : null}
        </section>
        </div>
      ) : null}

      {/* ---------- DISCOVERY（AI は落ち着いた対話パートナー。分析中の偽アニメーションは出さない） ---------- */}
      {step === "discovery" ? (
        <section className="a0-stack a0-slide">
          <div className="a0-panel ivory">
            <p className="a0-eyebrow">AI DISCOVERY ｜ 発見の整理</p>
            <h2 className="a0-title" style={{ fontSize: 26 }}>あなたの回答から、発見を整理しましょう</h2>
            <p className="a0-small a0-muted">AI に相談するかどうかは自由です。相談しない場合は、下の「発見カード」を自分で書いて進められます。</p>
            <details>
              <summary className="a0-link">自分の回答を見返す</summary>
              <dl style={{ margin: "10px 0 0" }}>
                {quest.questions.map((x) => { const t = answerText(x, answers[x.id]); return t ? <div key={x.id} style={{ marginBottom: 8 }}><dt className="a0-small a0-muted">{x.id} {x.text}</dt><dd className="a0-pre" style={{ margin: 0 }}>{t}</dd></div> : null; })}
              </dl>
            </details>
          </div>
          <div className="a0-panel">
            <p className="a0-eyebrow">STEP 1 ｜ ChatGPT に相談する（任意）</p>
            <ol className="a0-small" style={{ paddingLeft: 20, margin: "0 0 10px" }}>
              <li>送る内容を確認してから「相談文をコピー」を押します。</li>
              <li>「ChatGPT を開く」→ 貼り付けて送信します。追加の質問は1つずつ、3回までを目安に答えてください（保留・終了も自由です）。</li>
              <li>返ってきた分析を、下の欄に貼り付けます。</li>
            </ol>
            <p className="a0-notice" style={{ marginBottom: 10 }}>相談文には、あなたの回答がそのまま入ります。他の人の名前や個人的な情報が含まれていないか、送る前に確認してください（必要なら ChatGPT 上で書き換えてから送れます）。</p>
            <details style={{ marginBottom: 10 }}>
              <summary className="a0-link a0-small">送る内容（相談文）を確認する</summary>
              <pre className="a0-pre a0-small" style={{ background: "#fffdf8", border: "1px solid #e4d7b9", borderRadius: 12, padding: 12, maxHeight: 320, overflow: "auto" }}>{prompt}</pre>
            </details>
            <div className="a0-row">
              <CopyButton className="a0-btn primary" label="相談文をコピー" text={prompt} />
              <a className="a0-btn" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">ChatGPT を開く ↗</a>
            </div>
          </div>
          <div className="a0-panel">
            <p className="a0-eyebrow">STEP 2 ｜ 分析を貼り付ける（任意）</p>
            <textarea aria-label="AI の分析結果" value={discovery.ai_text ?? ""} onChange={(e) => { setDiscovery((d) => ({ ...d, ai_text: e.target.value.slice(0, 20000) })); touchD(); }} placeholder="ChatGPT の回答をここに貼り付けます" />
            <div className="a0-row" style={{ marginTop: 10 }}>
              <button type="button" className="a0-btn" onClick={() => { const c = parseCards(discovery.ai_text ?? "", newId); setNoCards(c.length === 0); if (c.length) setCards([...cards, ...c]); }}>貼り付けた分析から発見カードを作る</button>
            </div>
            {noCards ? <p className="a0-small a0-muted">【価値観】【強み】などで始まる行が見つかりませんでした。下の「カードを追加」から自分で書けます。</p> : null}
          </div>
          <div className="a0-panel">
            <p className="a0-eyebrow">STEP 3 ｜ 発見カード（あなたが採用・保留・否定を選びます）</p>
            {cards.length ? (
              <div className="a0-cards" data-testid="a0-cards">
                {cards.map((c, i) => (
                  <div key={c.id} className={`a0-card ${c.status}`}>
                    <select aria-label="カードの種類" value={c.kind} onChange={(e) => setCards(cards.map((x, j) => (j === i ? { ...x, kind: e.target.value as CardKind } : x)))}>
                      {CARD_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
                    </select>
                    <textarea aria-label="発見の内容" style={{ minHeight: 90 }} value={c.text} onChange={(e) => setCards(cards.map((x, j) => (j === i ? { ...x, text: e.target.value.slice(0, 300) } : x)))} />
                    <div className="a0-opts">
                      {([["adopted", "採用"], ["hold", "保留"], ["rejected", "違う"]] as const).map(([v, l]) => (
                        <button key={v} type="button" aria-pressed={c.status === v} onClick={() => setCards(cards.map((x, j) => (j === i ? { ...x, status: v } : x)))}>{l}</button>
                      ))}
                      <button type="button" onClick={() => setCards(cards.filter((_, j) => j !== i))}>削除</button>
                    </div>
                  </div>
                ))}
              </div>
            ) : <p className="a0-muted a0-small">まだカードがありません。</p>}
            <button type="button" className="a0-btn small" style={{ marginTop: 12 }} onClick={() => setCards([...cards, { id: newId(), kind: "気づき", text: "", status: "adopted" }])}>＋ カードを追加（自分で書く）</button>
          </div>
          <div className="a0-actions">
            <button type="button" className="a0-btn ghost" onClick={() => { setQIdx(quest.questions.length - 1); void go("mission"); }}>回答に戻る</button>
            <button type="button" className="a0-btn primary" onClick={() => void go("treasure")}>MY TREASURE へ</button>
          </div>
        </section>
      ) : null}

      {/* ---------- MY TREASURE ---------- */}
      {step === "treasure" ? (
        <section className="a0-stack a0-slide">
          <div className={`a0-treasure${clear ? " sealing" : ""}`} data-testid="a0-treasure">
            <p className="a0-eyebrow">MY TREASURE ｜ {quest.artifact}</p>
            {isCompleted && view !== "edit" ? (
              <>
                <p className="a0-treasure-text">{treasure}</p>
                <p className="a0-small a0-muted">確定済み（第{initial?.version ?? 1}版）</p>
              </>
            ) : (
              <>
                <p className="a0-lead" style={{ marginBottom: 12 }}>{quest.treasurePrompt}</p>
                <textarea aria-label="私の発見" data-testid="a0-treasure-input" value={treasure} onChange={(e) => { setTreasure(e.target.value.slice(0, 8000)); touchD(); }} style={{ textAlign: "left", minHeight: 200 }} />
                {cards.some((c) => c.status === "adopted") ? (
                  <button type="button" className="a0-btn small" style={{ marginTop: 10 }} onClick={() => { setTreasure((t) => [t.trim(), ...cards.filter((c) => c.status === "adopted").map((c) => `・${c.text}`)].filter(Boolean).join("\n")); touchD(); }}>採用したカードを下書きに入れる</button>
                ) : null}
              </>
            )}
          </div>
          {err ? <p className="a0-notice error" role="alert">{err.ja}{error === "REQUIRED_MISSING" && missing.length ? `（${missing.map((m) => m.id).join("、")}）` : ""}</p> : null}
          <div className="a0-actions">
            {isCompleted && view !== "edit" ? (
              <>
                <Link className="a0-btn ghost" href={`${A0}/map`}>旅の地図へ</Link>
                <div className="a0-row">
                  <Link className="a0-btn" href={`${A0}/quest/${quest.no}?view=edit`} onClick={() => { setStep("mission"); setQIdx(0); }}>回答を見直す・修正する</Link>
                  {next ? <Link className="a0-btn primary" href={`${A0}/quest/${next.no}`}>次の QUEST へ</Link> : <Link className="a0-btn primary" href={`${A0}/final`}>FINAL DISCOVERY へ</Link>}
                </div>
              </>
            ) : (
              <>
                <button type="button" className="a0-btn ghost" onClick={() => void go("discovery")}>戻る</button>
                <button type="button" className="a0-btn primary big" onClick={() => void doConfirm()} data-testid="a0-confirm">この発見を確定する</button>
              </>
            )}
          </div>
          {isCompleted && view !== "edit" ? null : <p className="a0-small a0-muted">確定すると、この内容が「私の発見」と MY SELF DISCOVERY BOOK に保存されます。あとから修正すると、新しい版になります。</p>}
        </section>
      ) : null}

      {/* ---------- QUEST CLEAR（静かな達成感：0.4秒で落ち着き→象徴が光る→発見→光の道） ---------- */}
      {step === "clear" && clear ? (
        <div className={`a0-clear a0-fs${chapterEnd ? " chapter" : ""}`} role="dialog" aria-modal="true" aria-labelledby="a0-clear-title" data-testid="a0-clear">
          <A0Pic photo={chapterEnd ? CHAPTER_PHOTOS[sec.id] : QUEST_PHOTOS[quest.no]} sizes="100vw" className="a0-clear-bg" priority />
          <div className="a0-clear-inner a0-panel">
            {chapterEnd ? <p className="a0-clear-chapter" data-testid="a0-chapter-clear">{CHAPTER_PHOTOS[sec.id].label} CLEAR ｜ {sec.en}</p> : null}
            <p className="a0-eyebrow">QUEST {String(quest.no).padStart(2, "0")} CLEAR</p>
            <p className="a0-clear-theme a0-clear-msg" data-testid="a0-clear-theme">{QUEST_PHOTOS[quest.no].clear}</p>
            <h2 className="a0-title a0-clear-msg" id="a0-clear-title">新しい発見が、あなたの人生に加わりました。</h2>
            <p className="a0-treasure-text a0-clear-msg" style={{ fontFamily: "var(--a0-serif)", maxHeight: "30vh", overflow: "auto" }}>{treasure}</p>
            <span className="a0-clear-line" aria-hidden="true" />
            <p className="a0-small a0-muted a0-clear-msg">「私の発見」に保存しました（第{clear.version}版）</p>
            <div className="a0-row a0-clear-actions" style={{ justifyContent: "center" }}>
              {quest.statement ? <Link className="a0-btn primary" href={`${A0}/statement/${quest.statement}?first=1`}>{quest.statement.toUpperCase()} STATEMENT を見る</Link>
                : next ? <Link className="a0-btn primary" href={`${A0}/map?cleared=${quest.no}`}>次の QUEST へ</Link>
                : <Link className="a0-btn primary" href={`${A0}/final`}>FINAL DISCOVERY へ</Link>}
              <Link className="a0-btn ghost" href={A0}>ここで終了する</Link>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ---------- 設問の入力（文字は16px以上・タップ44px以上） ---------- */
function QuestionInput({ q, value, onChange }: { q: Question; value: unknown; onChange: (v: unknown) => void }) {
  const t = q.type;
  const labelled = { "aria-labelledby": `label-${q.id}` };
  if (t.kind === "text") return <input type="text" maxLength={300} value={str(value)} onChange={(e) => onChange(e.target.value)} {...labelled} />;
  if (t.kind === "area") return <textarea maxLength={4000} value={str(value)} onChange={(e) => onChange(e.target.value)} {...labelled} />;
  if (t.kind === "lines") {
    const r = rows(value);
    const list = Array.from({ length: t.count }, (_, i) => r[i] ?? "");
    return (
      <div className="a0-lines" role="group" {...labelled}>
        {list.map((v, i) => (
          <div key={i} className="a0-line">
            <span>{i + 1}</span>
            <input type="text" maxLength={300} value={v} aria-label={`${i + 1}行目${i < t.min ? "（必須）" : "（任意）"}`} onChange={(e) => { const n = [...list]; n[i] = e.target.value; onChange(n); }} />
          </div>
        ))}
        <p className="a0-small a0-muted" style={{ margin: 0 }}>{t.min === t.count ? `${t.count}つ書いてください。` : `${t.min}つ以上（最大${t.count}つ）。`}空欄を AI が埋めることはありません。</p>
      </div>
    );
  }
  if (t.kind === "scale") {
    const o = (value ?? {}) as { value?: number; reason?: string };
    const nums = Array.from({ length: t.max - t.min + 1 }, (_, i) => t.min + i);
    return (
      <div className="a0-stack">
        <div className="a0-scale" role="group" {...labelled}>
          {nums.map((n) => <button key={n} type="button" aria-pressed={o.value === n} onClick={() => onChange({ ...o, value: n })}>{n}</button>)}
        </div>
        <div className="a0-row a0-small a0-muted" style={{ justifyContent: "space-between" }}><span>{t.lo}</span><span>{t.hi}</span></div>
        {t.withReason ? <textarea aria-label="その理由" placeholder="その理由は？" style={{ minHeight: 110 }} value={str(o.reason)} onChange={(e) => onChange({ ...o, reason: e.target.value.slice(0, 2000) })} /> : null}
      </div>
    );
  }
  if (t.kind === "choice") {
    const o = (value ?? {}) as { selected?: string[]; other?: string };
    const sel = o.selected ?? [];
    return (
      <div className="a0-stack">
        <div className="a0-opts" role="group" {...labelled}>
          {t.options.map((opt) => (
            <button key={opt} type="button" aria-pressed={sel.includes(opt)} onClick={() => onChange({ ...o, selected: sel.includes(opt) ? sel.filter((x) => x !== opt) : t.multi ? [...sel, opt] : [opt] })}>{opt}</button>
          ))}
        </div>
        {t.other ? <input type="text" maxLength={300} placeholder="ほかの言葉・自由記述" aria-label="自由記述" value={str(o.other)} onChange={(e) => onChange({ ...o, other: e.target.value })} /> : null}
      </div>
    );
  }
  const o = (value ?? {}) as { value?: string; reason?: string };
  return (
    <div className="a0-stack">
      <div className="a0-opts" role="group" {...labelled}>
        {([["yes", "はい"], ["no", "いいえ"]] as const).map(([v, l]) => <button key={v} type="button" aria-pressed={o.value === v} onClick={() => onChange({ ...o, value: v })}>{l}</button>)}
      </div>
      {t.kind === "yesno" && t.withReason ? <textarea aria-label="その理由" placeholder="その理由は？" style={{ minHeight: 110 }} value={str(o.reason)} onChange={(e) => onChange({ ...o, reason: e.target.value.slice(0, 2000) })} /> : null}
    </div>
  );
}
