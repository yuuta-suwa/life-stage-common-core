"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Emblem } from "./emblem";
import "./opening-v4.css";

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

/** 発注者提供の絵コンテ（Ver.4.0）9 コマのうち 0〜7（8 は HOME の参考図のため使わない） */
const FRAMES = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `/v4/f${i}.webp`);
/** 画面の大きさに合わせて 2 種類の解像度から選ぶ（1106px／2212px） */
const srcSet = (src: string) => `${src} 1106w, ${src.replace(".webp", "@2.webp")} 2212w`;
const SIZES = "(max-aspect-ratio: 1/1) 150vw, max(100vw, 179vh)";
const LAST = FRAMES.length - 1;
/** 1 コマの表示時間（ms）。完全版 約 6 秒／短縮版 約 3 秒 */
const TIMING = { full: { first: 550, each: 820, end: 650 }, short: { first: 300, each: 400, end: 450 } };

/**
 * 共通 OPENING（Ver.4.0 THE ENCOUNTER WITH YOUR TRUE SELF）。
 * - 待機：コマ 0（扉の前に立つ自分）。Login は画像の上に重ねた本物のボタンで、読み込み前から押せる。
 * - Login 後：有効なセッション＋利用可能（active）のときだけ、コマ 1→7 を重ねて再生し HOME へ。
 *   未ログインはコマ 1（決意）だけ見せて既存の Google 認証へ。戻った HOME でコマ 2 から 1 回だけ再生する。
 * - 演出 OFF・OS の「視差効果を減らす」では再生しない。スキップ可。タブが隠れている間は止める。音は鳴らさない。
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
    const wait = still || readReduced() ? 60 : TIMING[kind.current].end;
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
    const onVis = () => setPaused(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    if (mode === "page") router.prefetch(dest);
    // 待機画面の表示後に、演出のコマを先読みする（Login の操作は待たせない）
    const pre = window.setTimeout(() => FRAMES.slice(1).forEach((src) => { const im = new Image(); im.sizes = SIZES; im.srcset = srcSet(src); im.src = src; }), 300);
    let seen = 0;
    try { seen = Number(localStorage.getItem(SEEN_KEY) ?? 0); } catch { /* 無視 */ }
    const k = Date.now() - seen < 24 * 3600 * 1000 ? "short" : "full"; // 同じ日の 2 回目以降は短縮版
    kind.current = k;
    if (arrive) {
      if (readStill() || readReduced()) finish();
      else run(2, k);
    }
    return () => { document.removeEventListener("visibilitychange", onVis); window.clearTimeout(pre); clear(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleMotion = () => {
    try { localStorage.setItem(MOTION_KEY, still ? "on" : "off"); } catch { /* 端末保存が使えない場合は変更しない */ }
    window.dispatchEvent(new Event(MOTION_EVENT));
  };

  const login = () => {
    if (leaving) return; // 連打防止
    setLeaving(true);
    const calm = still || readReduced();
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
    later(calm ? 60 : TIMING[kind.current].first, () => form.current?.requestSubmit());
  };

  const cls = ["ls-v4", still ? "ls-still" : "", paused ? "paused" : "", playing ? "playing" : "", ending ? "ending" : "", imgOk ? "" : "noimg", step === 0 ? "idle" : ""].filter(Boolean).join(" ");
  const status = leaving && !authed ? "Google のログイン画面に移動しています…" : ending ? "HOME を開いています…" : "";

  return (
    <div className={cls} role="dialog" aria-modal={mode === "gate" ? true : undefined} aria-labelledby="ls-op-title" data-testid="ls-opening" data-step={step}>
      <div className="ls-v4-back" aria-hidden="true" />
      <div className="ls-v4-stage">
        {FRAMES.map((src, i) => (
          // 演出のコマ（装飾）。紋章・文字・ボタンは画像から消してあり、下の HTML で描く
          // eslint-disable-next-line @next/next/no-img-element
          <img key={src} src={src} srcSet={srcSet(src)} sizes={SIZES} alt="" aria-hidden="true" className={`ls-v4-f${i === step ? " on" : ""}${i < step ? " past" : ""}`}
            loading={i === 0 ? "eager" : "lazy"} decoding="async" fetchPriority={i === 0 ? "high" : "low"} draggable={false}
            ref={i === 0 ? first : undefined} onError={i === 0 ? () => setImgOk(false) : undefined} />
        ))}
        <div className="ls-v4-text">
          <Emblem className="ls-v4-emblem" />
          <h1 className="ls-op-title" id="ls-op-title">LIFE STAGE Program</h1>
          <p className="ls-op-sub">人生創造&amp;経営プログラム</p>
        </div>
        <form ref={form} action={googleAction}>
          <input type="hidden" name="next" value={dest} />
          <button type="button" className="ls-v4-login" onClick={login} disabled={leaving} data-testid="ls-login" aria-label="Login">
            <span className="ls-v4-label">Login <span className="ls-v4-arrow" aria-hidden="true">→</span></span>
          </button>
        </form>
      </div>
      <div className="ls-op-tools">
        {playing ? <button type="button" onClick={finish} data-testid="ls-skip">スキップ</button> : null}
        {!leaving ? <button type="button" onClick={toggleMotion} aria-pressed={still}>{still ? "演出 ON" : "演出 OFF"}</button> : null}
      </div>
      <div className="ls-v4-veil" aria-hidden="true" />
      <p className="ls-op-wait" role="status">{status}</p>
    </div>
  );
}
