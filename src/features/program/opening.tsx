"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Horizon } from "./horizon";
import { Compass } from "./compass";

const MOTION_KEY = "ls-motion";
const MOTION_EVENT = "ls-motion-change";
function readStill() {
  try { return localStorage.getItem(MOTION_KEY) === "off"; } catch { return false; }
}
function subscribeStill(cb: () => void) {
  window.addEventListener(MOTION_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(MOTION_EVENT, cb); window.removeEventListener("storage", cb); };
}
export const PASS_KEY = "ls-opening-pass";

/**
 * 共通 OPENING（Ver.2.1 02_COMMON_HOME_OPENING）。
 * - Login は最初から操作できる（演出の途中でも押せる）。押すと 0.5 秒ほど光が満ち、実際の処理に合わせて遷移する。
 * - ログイン済み（有効なセッション）は再認証しない。未ログインは既存の Google 認証へ。
 * - 動きを減らす設定（OS）・演出 OFF（この画面のボタン）・タブが隠れている間は演出を止める。音は鳴らさない。
 */
export function Opening({ mode, authed, dest, googleAction, onDone }: {
  mode: "page" | "gate";
  /** 有効なセッションがある（再認証しない） */
  authed: boolean;
  /** ログイン後の行き先（ログイン済みの場合の遷移先） */
  dest: string;
  /** 未ログイン時に呼ぶ既存の Google 認証（server action） */
  googleAction: (f: FormData) => Promise<void>;
  onDone?: () => void;
}) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [leaving, setLeaving] = useState(false);
  const still = useSyncExternalStore(subscribeStill, readStill, () => false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const onVis = () => setPaused(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    if (mode === "page") router.prefetch(dest);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [mode, dest, router]);

  const toggleMotion = () => {
    try { localStorage.setItem(MOTION_KEY, still ? "on" : "off"); } catch { /* 端末保存が使えない場合は変更しない */ }
    window.dispatchEvent(new Event(MOTION_EVENT));
  };

  const login = () => {
    if (leaving) return;
    setLeaving(true);
    const wait = still ? 80 : 480;
    if (authed) {
      window.setTimeout(() => {
        if (mode === "gate") onDone?.();
        else router.push(dest);
      }, wait);
      return;
    }
    // Google から戻ったとき、もう一度 OPENING を出さない（二重表示の防止）
    try { sessionStorage.setItem(PASS_KEY, String(Date.now())); } catch { /* 無視 */ }
    window.setTimeout(() => form.current?.requestSubmit(), wait);
  };

  return (
    <div className={`ls-opening${still ? " ls-still" : " play"}${paused ? " paused" : ""}${leaving ? " leaving" : ""}`}
      role="dialog" aria-modal={mode === "gate" ? true : undefined} aria-labelledby="ls-op-title" data-testid="ls-opening">
      <Horizon />
      <div className="ls-night" />
      <svg className="ls-trail" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="ls-trail-g" x1="0" x2="1">
            <stop offset="0" stopColor="#fff6dc" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fff1c8" stopOpacity="0.95" />
            <stop offset="1" stopColor="#ffe7ae" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M-20 600 C 200 560, 360 470, 500 395 C 640 470, 800 560, 1020 600" fill="none" stroke="url(#ls-trail-g)" strokeWidth="2" strokeLinecap="round" opacity="0.75" />
      </svg>
      <div className="ls-op-body">
        <Compass size={132} />
        <h1 className="ls-op-title" id="ls-op-title">LIFE STAGE Program</h1>
        <p className="ls-op-sub">人生創造&amp;経営プログラム</p>
        <form ref={form} action={googleAction}>
          <input type="hidden" name="next" value={dest} />
          <button type="button" className="ls-op-login" onClick={login} disabled={leaving} data-testid="ls-login">
            Login <span className="ls-arrow" aria-hidden="true">→</span>
          </button>
        </form>
      </div>
      <div className="ls-op-tools">
        <button type="button" onClick={toggleMotion} aria-pressed={still}>{still ? "演出 ON" : "演出 OFF"}</button>
      </div>
      <div className="ls-op-flash" />
      <p className="ls-op-wait" role="status">{leaving ? (authed ? "HOME を開いています…" : "Google のログイン画面に移動しています…") : ""}</p>
    </div>
  );
}
