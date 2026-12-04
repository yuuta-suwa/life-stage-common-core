"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import "./opening-v6.css";

const MOTION_KEY = "ls-motion";
const MOTION_EVENT = "ls-motion-change";
const SEEN_KEY = "ls-encounter-seen";
/** 音のオン／オフ（端末ごとに保存。既定はオン） */
const SOUND_KEY = "ls-sound";
function readSound() {
  try { return localStorage.getItem(SOUND_KEY) !== "off"; } catch { return true; }
}
function readStill() {
  try { return localStorage.getItem(MOTION_KEY) === "off"; } catch { return false; }
}
function subscribeStill(cb: () => void) {
  window.addEventListener(MOTION_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(MOTION_EVENT, cb); window.removeEventListener("storage", cb); };
}
export const PASS_KEY = "ls-opening-pass";
/** Google から戻った直後に、演出の続きを HOME 側で 1 回だけ再生するための印 */
export const ARRIVE_PREFIX = "e:";

/** 発注者提供の映像（本が開く → 本の中の世界 → 未来の街 → LIFE STAGE APP / LET'S START）を 2 本つないだもの（7.5 秒）。
 *  音：1 本目の映像の音楽に、2 本目（無音）用の締めの和音と鐘を同じ調で合成してつないだもの */
const FILM = { mp4: "/v6/opening.mp4", webm: "/v6/opening.webm" };
/** 発注者提供の正式なログイン画面（待機中に表示。Login を押して映像が動き出したら消す） */
const COVER = { webp: "/v6/login.webp", jpg: "/v6/login.jpg" };
/** 映像の長さ（秒）と、Login を押す場面の終わり（秒）。未ログインはここまで見せて Google 認証へ、戻ったらここから続きを再生 */
const LENGTH = 7.5;
const SPLIT = 0.7;
/** 再生が止まったままにならないための上限（ms） */
const WATCHDOG = (LENGTH + 5) * 1000;

/**
 * 共通 OPENING（映像版）。
 * - 待機：発注者提供の正式なログイン画面（静止画）。絵の Login の位置に本物のボタンを重ねる。押すと映像が始まる。
 * - Login 後：有効なセッション＋利用可能（active）のときだけ映像を最後まで再生して HOME へ。
 *   未ログインは Login を押す場面（0.7 秒）だけ再生して既存の Google 認証へ。戻った HOME で続きを 1 回だけ再生する。
 * - 演出 OFF のときは再生しない。スキップ可。タブが隠れている間は止める。
 * - 音：既定はオン（「音：オフ」で端末に保存）。Google から戻った直後など、ブラウザが音ありの自動再生を止めたときは無音で再生し「音を出す」を出す。
 * - 映像が読めない・再生できない（省電力モードなど）ときは、待たせずに次の画面へ進む。
 */
export function Opening({ mode, authed, dest, googleAction, onDone, arrive = false }: {
  mode: "page" | "gate";
  authed: boolean;
  dest: string;
  googleAction: (f: FormData) => Promise<void>;
  onDone?: () => void;
  /** Google 認証から戻った直後（続きから自動再生） */
  arrive?: boolean;
}) {
  const router = useRouter();
  const film = useRef<HTMLVideoElement>(null);
  const timers = useRef<number[]>([]);
  const finished = useRef(false);
  const submitter = useRef<HTMLButtonElement>(null);
  /** 0 待機／1 Login を押す場面／2 本編／3 終わり */
  const [step, setStep] = useState(arrive ? 2 : 0);
  const [leaving, setLeaving] = useState(false);
  const [filmOk, setFilmOk] = useState(true);
  /** 正式なログイン画面の画像が読めたか（読めないときは HTML の文字とボタンで表示） */
  const [coverOk, setCoverOk] = useState(true);
  /** 映像が実際に動き出したか（動き出したらログイン画面の画像を消す） */
  const [rolling, setRolling] = useState(arrive);
  const cover = useRef<HTMLImageElement>(null);
  const still = useSyncExternalStore(subscribeStill, readStill, () => false);
  const sound = useSyncExternalStore(subscribeStill, readSound, () => true);
  /** ブラウザの決まりで音を出せず、無音で再生している（タップで音を出せる） */
  const [silenced, setSilenced] = useState(false);
  const playing = step === 1 || step === 2;

  const clear = () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; };
  const later = (ms: number, fn: () => void) => { timers.current.push(window.setTimeout(fn, ms)); };

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    clear();
    setStep(3);
    try { localStorage.setItem(SEEN_KEY, String(Date.now())); } catch { /* 無視 */ }
    later(readStill() ? 60 : 650, () => {
      if (mode === "gate") onDone?.();
      else router.push(dest);
    });
  };

  /** from 秒から再生。再生できなければ fail を呼ぶ */
  const play = (from: number, fail: () => void) => {
    const v = film.current;
    if (!v || !filmOk) { fail(); return; }
    const go = () => {
      try { v.currentTime = from; } catch { /* 読み込み前は 0 から */ }
      // 音あり → ブラウザに止められたら（操作の直後でない自動再生など）無音で再生し、「音を出す」を出す
      v.muted = !readSound();
      v.play().catch((e: unknown) => {
        if (!v.muted && e instanceof DOMException && e.name === "NotAllowedError") {
          v.muted = true;
          setSilenced(true);
          v.play().catch(fail);
        } else fail();
      });
    };
    if (v.readyState >= 1) go();
    else {
      v.addEventListener("loadedmetadata", go, { once: true });
      v.load();
    }
  };

  useEffect(() => {
    const v = film.current;
    // <source> が両方とも読めなかったとき（video 自体の error は出ない）。読み込み前（ハイドレーション前）に失敗していた場合も拾う
    const noFilm = () => setFilmOk(false);
    const last = v?.querySelector("source:last-of-type");
    last?.addEventListener("error", noFilm);
    if (v && (v.error || v.networkState === HTMLMediaElement.NETWORK_NO_SOURCE)) noFilm();
    const img = cover.current;
    if (img && img.complete && img.naturalWidth === 0) setCoverOk(false);
    let resume = false;
    const onVis = () => {
      const f = film.current;
      if (!f || f.ended || finished.current) return;
      if (document.hidden) { resume = !f.paused; f.pause(); }
      else if (resume) f.play().catch(() => {});
    };
    document.addEventListener("visibilitychange", onVis);
    if (mode === "page") router.prefetch(dest);
    if (arrive) {
      if (readStill()) finish();
      else { play(SPLIT, finish); later(WATCHDOG, finish); }
    }
    return () => { document.removeEventListener("visibilitychange", onVis); last?.removeEventListener("error", noFilm); clear(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleSound = () => {
    const next = !sound;
    try { localStorage.setItem(SOUND_KEY, next ? "on" : "off"); } catch { /* 無視 */ }
    window.dispatchEvent(new Event(MOTION_EVENT));
    if (film.current) film.current.muted = !next;
    setSilenced(false);
  };
  /** 無音で再生中に「音を出す」を押したとき（タップなので音を出せる） */
  const unmute = () => {
    try { localStorage.setItem(SOUND_KEY, "on"); } catch { /* 無視 */ }
    window.dispatchEvent(new Event(MOTION_EVENT));
    if (film.current) film.current.muted = false;
    setSilenced(false);
  };

  const toggleMotion = () => {
    try { localStorage.setItem(MOTION_KEY, still ? "on" : "off"); } catch { /* 端末保存が使えない場合は変更しない */ }
    window.dispatchEvent(new Event(MOTION_EVENT));
  };

  const login = () => {
    if (leaving) return; // 連打防止
    setLeaving(true);
    // 利用権限がない（/status へ案内）場合は演出を出さない
    if (authed && dest !== "/account") { router.push(dest); return; }
    if (authed) {
      if (still) { finish(); return; }
      setStep(1);
      later(SPLIT * 1000, () => setStep((s) => (s === 1 ? 2 : s)));
      play(0, finish);
      later(WATCHDOG, finish);
      return;
    }
    // 未ログイン：Login を押す場面だけ見せて既存の Google 認証へ。戻った HOME で続きを 1 回だけ再生する
    try { sessionStorage.setItem(PASS_KEY, (still ? "" : ARRIVE_PREFIX) + String(Date.now())); } catch { /* 無視 */ }
    // requestSubmit が無い古い Safari（iPadOS 15 以前）でも送信できるよう、隠しボタンを押す
    const submit = () => { clear(); film.current?.pause(); submitter.current?.click(); };
    if (still) { later(60, submit); return; }
    setStep(1);
    play(0, submit);
    later(SPLIT * 1000, submit);
  };

  const cls = ["ls6", still ? "ls-still" : "", playing ? "playing" : "", step === 3 ? "ending" : "", filmOk ? "" : "nofilm", coverOk ? "" : "nocover", step === 0 ? "idle" : ""].filter(Boolean).join(" ");
  const coverGone = rolling && playing && filmOk;
  const status = leaving && !authed ? "Google のログイン画面に移動しています…" : step === 3 ? "HOME を開いています…" : "";

  return (
    <div className={cls} role="dialog" aria-modal={mode === "gate" ? true : undefined} aria-labelledby="ls-op-title" data-testid="ls-opening" data-step={step}>
      <div className="ls6-stage">
        <video ref={film} className="ls6-film" muted playsInline preload="auto" disablePictureInPicture disableRemotePlayback
          aria-hidden="true" tabIndex={-1} onEnded={finish} onPlaying={() => setRolling(true)} onError={() => { setFilmOk(false); if (playing) finish(); }}>
          <source src={FILM.mp4} type="video/mp4" />
          <source src={FILM.webm} type="video/webm" />
        </video>
      </div>
      {/* 正式なログイン画面。映像が動き出すまで上に置き、動き出したら溶かすように消す */}
      <div className={coverGone ? "ls6-cover gone" : "ls6-cover"} data-testid="ls-cover">
        <div className="ls6-cstage">
          <picture>
            <source srcSet={COVER.webp} type="image/webp" />
            <img ref={cover} className="ls6-cimg" src={COVER.jpg} alt="" fetchPriority="high" decoding="async" draggable={false} onError={() => setCoverOk(false)} />
          </picture>
          {/* 絵に描かれた Login の位置に本物のボタンを重ねる（読み込み前から押せる） */}
          <form className="ls6-form" action={googleAction}>
            <input type="hidden" name="next" value={dest} />
            <button ref={submitter} type="submit" hidden tabIndex={-1} aria-hidden="true" />
            <button type="button" className="ls6-login" onClick={login} disabled={leaving} data-testid="ls-login" aria-label="Login">
              <span className="ls6-label">Login <span aria-hidden="true">→</span></span>
            </button>
          </form>
        </div>
      </div>
      <h1 className="ls-op-title ls6-title" id="ls-op-title">LIFE STAGE Program<span className="ls6-sub">あなたのための人生創造&amp;人生経営プログラム</span></h1>
      <div className="ls-op-tools">
        {playing && silenced ? <button type="button" onClick={unmute} data-testid="ls-unmute">音を出す</button> : null}
        {playing ? <button type="button" onClick={finish} data-testid="ls-skip">スキップ</button> : null}
        {!playing && step !== 3 && !still ? <button type="button" onClick={toggleSound} aria-pressed={sound} className={sound ? undefined : "off"} data-testid="ls-sound">{sound ? "音：オン" : "音：オフ"}</button> : null}
        {!leaving ? <button type="button" onClick={toggleMotion} aria-pressed={!still} className={still ? "off" : undefined} data-testid="ls-motion">{still ? "演出：オフ（タップでオン）" : "演出：オン"}</button> : null}
      </div>
      <div className="ls6-veil" aria-hidden="true" />
      <p className="ls-op-wait" role="status">{status}</p>
    </div>
  );
}
