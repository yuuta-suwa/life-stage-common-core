"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Emblem } from "./emblem";
import { ART, StoryFx } from "./story-fx";
import "./opening-v5.css";

const MOTION_KEY = "ls-motion";
const MOTION_EVENT = "ls-motion-change";
const SEEN_KEY = "ls-encounter-seen";
function readStill() {
  try { return localStorage.getItem(MOTION_KEY) === "off"; } catch { return false; }
}
function readReduced() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}
function subscribeStill(cb: () => void) {
  window.addEventListener(MOTION_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(MOTION_EVENT, cb); window.removeEventListener("storage", cb); };
}
export const PASS_KEY = "ls-opening-pass";
/** Google から戻った直後に、扉の演出の続きを HOME 側で 1 回だけ再生するための印 */
export const ARRIVE_PREFIX = "e:";

/** 背景（Pattern 04「THE STORY OF MY LIFE」：開いた本から未来の街が立ち上がる）。文字・ボタンは焼き込まず HTML で描く */
const ART_SRC = "/v5/book";
const ART_SET = (ext: string) => `${ART_SRC}.${ext} ${ART.w}w, ${ART_SRC}@2.${ext} ${ART.w * 2}w`;
/** 端末ごとの表示幅（CSS の .ls5-stage の幅と同じ式） */
const SIZES = "(max-aspect-ratio: 1/1) min(175vw, 100vh), max(100vw, 148vh)";
/** 演出の段階：1 ボタンの光 → 2 本が光る → 3 ページが開く → 4 光の道と未来の街 → 5 人物を包む → 6 奥へ → 7 HOME */
const LAST = 7;
/** 1 段階の時間（ms）。完全版 約 4.8 秒／同じ日の 2 回目以降 約 3.5 秒 */
const TIMING = { full: { first: 520, each: 600, end: 650 }, short: { first: 320, each: 450, end: 480 } };

/**
 * 共通 OPENING（Pattern 04 THE STORY OF MY LIFE）。
 * - 待機：開いた本と、その前に立つ自分。タイトル・Login は HTML で、読み込み前から押せる。
 * - Login 後：有効なセッション＋利用可能（active）のときだけ、段階 1→7 を再生し HOME へ。
 *   未ログインは段階 1（ボタンの光）だけ見せて既存の Google 認証へ。戻った HOME で段階 2 から 1 回だけ再生する。
 * - 演出 OFF のときは再生しない。OS の「視差効果を減らす」が ON の端末（iPad で多い）は、拡大・粒子の動きを止め、
 *   光がふわっと切り替わるだけの穏やかな版を再生する。スキップ可。タブが隠れている間は止める。音は鳴らさない。
 */
export function Opening({ mode, authed, dest, googleAction, onDone, arrive = false }: {
  mode: "page" | "gate";
  authed: boolean;
  dest: string;
  googleAction: (f: FormData) => Promise<void>;
  onDone?: () => void;
  /** Google 認証から戻った直後（コマ 2 から自動再生） */
  arrive?: boolean;
}) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const timers = useRef<number[]>([]);
  const finished = useRef(false);
  const first = useRef<HTMLImageElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const submitter = useRef<HTMLButtonElement>(null);
  const [gentle, setGentle] = useState(false);
  const [step, setStep] = useState(arrive ? 1 : 0);
  const [leaving, setLeaving] = useState(false);
  const [ending, setEnding] = useState(false);
  const [imgOk, setImgOk] = useState(true);
  const kind = useRef<"full" | "short">("full");
  const still = useSyncExternalStore(subscribeStill, readStill, () => false);
  const [paused, setPaused] = useState(false);
  const playing = step > 0 && !ending;

  const clear = () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; };
  const later = (ms: number, fn: () => void) => { timers.current.push(window.setTimeout(fn, ms)); };

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    clear();
    setEnding(true);
    try { localStorage.setItem(SEEN_KEY, String(Date.now())); } catch { /* 無視 */ }
    const wait = still ? 60 : TIMING[kind.current].end;
    later(wait, () => {
      if (mode === "gate") onDone?.();
      else router.push(dest);
    });
  };

  /** コマ from〜7 を順に再生して finish */
  const run = (from: number, k: "full" | "short") => {
    const t = TIMING[k];
    let at = 0;
    for (let i = from; i <= LAST; i++) {
      const idx = i;
      later(at, () => setStep(idx));
      at += idx === 1 ? t.first : t.each;
    }
    later(at, finish);
  };

  useEffect(() => {
    // 読み込み前（ハイドレーション前）に画像が失敗していた場合も、HTML の文字とボタンに切り替える
    const im = first.current;
    if (im && im.complete && im.naturalWidth === 0) setImgOk(false);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (readReduced()) setGentle(true);
    const onVis = () => setPaused(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    if (mode === "page") router.prefetch(dest);
    let seen = 0;
    try { seen = Number(localStorage.getItem(SEEN_KEY) ?? 0); } catch { /* 無視 */ }
    const k = Date.now() - seen < 24 * 3600 * 1000 ? "short" : "full"; // 同じ日の 2 回目以降は短縮版
    kind.current = k;
    if (arrive) {
      if (readStill()) finish();
      else run(2, k);
    }
    return () => { document.removeEventListener("visibilitychange", onVis); clear(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleMotion = () => {
    try { localStorage.setItem(MOTION_KEY, still ? "on" : "off"); } catch { /* 端末保存が使えない場合は変更しない */ }
    window.dispatchEvent(new Event(MOTION_EVENT));
  };

  const login = () => {
    if (leaving) return; // 連打防止
    setLeaving(true);
    const calm = still;
    // 利用権限がない（/status へ案内）場合は扉の演出を出さない
    if (authed && dest !== "/account") { router.push(dest); return; }
    if (authed) {
      if (calm) finish();
      else run(1, kind.current);
      return;
    }
    // 未ログイン：決意のコマだけ見せて既存の Google 認証へ。戻った HOME で続きを 1 回だけ再生する
    try { sessionStorage.setItem(PASS_KEY, (calm ? "" : ARRIVE_PREFIX) + String(Date.now())); } catch { /* 無視 */ }
    if (!calm) setStep(1);
    // requestSubmit が無い古い Safari（iPadOS 15 以前）でも送信できるよう、隠しボタンを押す
    later(calm ? 60 : TIMING[kind.current].first, () => submitter.current?.click());
  };

  const cls = ["ls5", still ? "ls-still" : "", gentle ? "gentle" : "", paused ? "paused" : "", playing ? "playing" : "", ending ? "ending" : "", imgOk ? "" : "noimg", step === 0 ? "idle" : ""].filter(Boolean).join(" ");
  const status = leaving && !authed ? "Google のログイン画面に移動しています…" : ending ? "HOME を開いています…" : "";

  return (
    <div className={cls} role="dialog" aria-modal={mode === "gate" ? true : undefined} aria-labelledby="ls-op-title" data-testid="ls-opening" data-step={step}>
      <div className="ls5-stage" ref={stage}>
        <picture>
          <source type="image/avif" srcSet={ART_SET("avif")} sizes={SIZES} />
          <img ref={first} className="ls5-art" src={`${ART_SRC}.webp`} srcSet={ART_SET("webp")} sizes={SIZES} alt="" aria-hidden="true"
            width={ART.w} height={ART.h} decoding="async" fetchPriority="high" draggable={false} onError={() => setImgOk(false)} />
        </picture>
        {/* 光のレイヤー（CSS のグラデーションと SVG なので、どの画面でも鮮明） */}
        <i className="ls5-bookglow" aria-hidden="true" />
        <i className="ls5-rise" aria-hidden="true" />
        <svg className="ls5-paths" viewBox={`0 0 ${ART.w} ${ART.h}`} preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="ls5-g" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#fff6dc" /><stop offset="1" stopColor="#f0c873" /></linearGradient>
            <filter id="ls5-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          </defs>
          <g fill="none" stroke="url(#ls5-g)" strokeLinecap="round" filter="url(#ls5-blur)">
            <path className="p1" pathLength={1} d="M598 548 C 560 470, 430 470, 300 428" strokeWidth="4.2" />
            <path className="p2" pathLength={1} d="M598 548 C 650 470, 820 470, 965 372" strokeWidth="4.2" />
            <path className="p3" pathLength={1} d="M598 548 C 598 480, 600 420, 598 352" strokeWidth="5" />
            <path className="p4" pathLength={1} d="M598 548 C 520 560, 330 590, 190 500" strokeWidth="4.6" />
          </g>
        </svg>
        <i className="ls5-aura" aria-hidden="true" />
        <i className="ls5-flow" aria-hidden="true" />
      </div>
      <StoryFx step={still || gentle ? 0 : step} stage={stage} />
      <div className="ls5-ui">
        <div className="ls5-head">
          <Emblem className="ls5-emblem" />
          <h1 className="ls-op-title" id="ls-op-title">LIFE STAGE Program</h1>
          <p className="ls-op-sub">人生創造&amp;経営プログラム</p>
        </div>
        <div className="ls5-foot">
          <form ref={form} action={googleAction}>
            <input type="hidden" name="next" value={dest} />
            <button ref={submitter} type="submit" hidden tabIndex={-1} aria-hidden="true" />
            <button type="button" className="ls5-login" onClick={login} disabled={leaving} data-testid="ls-login" aria-label="Login">
              <span className="ls5-label">Login <span className="ls5-arrow" aria-hidden="true">→</span></span>
            </button>
          </form>
          <p className="ls5-lead">ログインして、あなたの人生の物語を始めましょう</p>
        </div>
      </div>
      <div className="ls-op-tools">
        {playing ? <button type="button" onClick={finish} data-testid="ls-skip">スキップ</button> : null}
        {!leaving ? <button type="button" onClick={toggleMotion} aria-pressed={!still} className={still ? "off" : undefined} data-testid="ls-motion">{still ? "演出：オフ（タップでオン）" : "演出：オン"}</button> : null}
      </div>
      <div className="ls5-veil" aria-hidden="true" />
      <p className="ls-op-wait" role="status">{status}</p>
    </div>
  );
}
