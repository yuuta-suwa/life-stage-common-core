"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { A0 } from "./content";
import { Landscape } from "./landscape";
import { playAmbient, stopAmbient } from "./ambient";

/**
 * S18 GRAND FINALE：Ver.2.1 指示書の「最終完了 4〜7 秒」に合わせて約 7 秒。背景は場面ごとの実写。
 * 0–1.4秒 15の光／1.4–2.8秒 勝利の記憶／2.8–4.2秒 ROOTS・ROMAN・LEGACY／4.2–5.6秒 一つの言葉／5.6–7秒 革装の本が完成。
 * スキップ・一時停止・再生ができる。演出 OFF のときは最後の場面を静止表示する。
 */
const SCENES = [
  { at: 0, scene: "awakening" as const },
  { at: 1400, scene: "roots" as const },
  { at: 2800, scene: "roman" as const },
  { at: 4200, scene: "legacy" as const },
  { at: 5600, scene: "book" as const },
];
const TOTAL = 7000;

export function Finale({ name, victories, statements, finalText, still, soundOn }: {
  name: string; victories: string[]; statements: { en: string; text: string }[]; finalText: string; still: boolean; soundOn: boolean;
}) {
  const [t, setT] = useState(still ? TOTAL : 0);
  const [paused, setPaused] = useState(false);
  const [sound, setSound] = useState(false);
  const last = useRef<number | null>(null);

  useEffect(() => {
    if (paused || t >= TOTAL) { last.current = null; return; }
    let raf = 0;
    const tick = (now: number) => {
      if (last.current !== null) setT((v) => Math.min(TOTAL, v + (now - last.current!)));
      last.current = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused, t >= TOTAL]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => stopAmbient(), []);

  const idx = SCENES.filter((s) => t >= s.at).length - 1;
  const done = t >= TOTAL;
  const replay = () => { setT(0); setPaused(false); };
  const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);

  return (
    <div className={`a0-finale a0-fs${paused ? " paused" : ""}`} data-testid="a0-finale" data-scene={idx}>
      {SCENES.map((s, i) => <div key={s.at} className={`a0-fin-scene${i === idx ? " on" : ""}`}><Landscape scene={s.scene} /></div>)}
      <div className="a0-fin-controls">
        {soundOn ? <button type="button" className="a0-btn small ghost" aria-pressed={sound} onClick={() => { if (sound) { stopAmbient(); setSound(false); } else { playAmbient(8); setSound(true); } }}>{sound ? "♪ 停止" : "♪ 音"}</button> : null}
        {!done ? <button type="button" className="a0-btn small ghost" onClick={() => setPaused((p) => !p)}>{paused ? "▶ 再生" : "Ⅱ 一時停止"}</button> : <button type="button" className="a0-btn small ghost" onClick={replay}>↺ もう一度</button>}
        {!done ? <button type="button" className="a0-btn small" onClick={() => { setT(TOTAL); stopAmbient(); }}>スキップ</button> : null}
      </div>
      <div className="a0-fin-body" aria-live="polite">
        {idx === 0 ? (
          <div key="s0">
            <p className="a0-eyebrow a0-fin-line">THE JOURNEY OF SELF DISCOVERY</p>
            <div className="a0-row" style={{ justifyContent: "center", gap: 8, margin: "18px 0" }}>
              {Array.from({ length: 15 }, (_, i) => (
                <span key={i} className="a0-fin-light" style={{ animationDelay: `${i * 50}ms` }}>{i + 1}</span>
              ))}
            </div>
            <p className="a0-lead a0-fin-line" style={{ animationDelay: "0.7s" }}>15の QUEST を、歩き抜きました。</p>
          </div>
        ) : idx === 1 ? (
          <div key="s1">
            <p className="a0-eyebrow a0-fin-line">VICTORY JOURNEY</p>
            <div className="a0-stack" style={{ gap: 8, marginTop: 12 }}>
              {(victories.length ? victories : ["あなたが乗り越えてきた日々"]).slice(0, 4).map((v, i) => (
                <p key={i} className="a0-fin-line a0-fin-card" style={{ animationDelay: `${i * 200}ms` }}>✦ {cut(v, 36)}</p>
              ))}
            </div>
          </div>
        ) : idx === 2 ? (
          <div key="s2">
            <p className="a0-eyebrow a0-fin-line">ROOTS ・ ROMAN ・ LEGACY</p>
            <div className="a0-trio" style={{ marginTop: 14 }}>
              {statements.map((s, i) => (
                <div key={s.en} className="a0-fin-line" style={{ animationDelay: `${i * 220}ms` }}>
                  <p className="a0-en" style={{ margin: "0 0 6px", color: "var(--a0-gold-ink)", letterSpacing: "0.2em" }}>{s.en}</p>
                  <p className="a0-small" style={{ margin: 0, fontFamily: "var(--a0-serif)" }}>{cut(s.text || "—", 48)}</p>
                </div>
              ))}
            </div>
          </div>
        ) : idx === 3 ? (
          <div key="s3" className="a0-merge">
            <p className="a0-eyebrow a0-fin-line">FINAL DISCOVERY</p>
            <p className="a0-fin-line a0-fin-final" style={{ animationDelay: "0.3s" }}>{cut(finalText, 140)}</p>
          </div>
        ) : (
          <div key="s4">
            <div className="a0-book3d" style={{ marginBottom: 18 }}>
              <div className="a0-pages">
                <div><span className="a0-en" style={{ fontSize: 11, letterSpacing: "0.2em" }}>MY SELF DISCOVERY BOOK</span><span className="a0-small" style={{ color: "var(--a0-gold-ink)" }}>20 CHAPTERS</span></div>
                <div><span style={{ fontSize: 15 }}>{name}</span><span className="a0-small" style={{ color: "var(--a0-gold-ink)" }}>THE DISCOVERY OF MY LIFE</span></div>
              </div>
              <div className="a0-cover a0-leather-cover"><span className="a0-foil a0-foil-sm">MY SELF<br />DISCOVERY<br />BOOK</span></div>
            </div>
            <p className="a0-eyebrow a0-fin-line" style={{ animationDelay: "1.0s" }}>CONGRATULATIONS</p>
            <h1 className="a0-title a0-fin-line" style={{ animationDelay: "1.2s" }}>あなたの人生の本が、完成しました。</h1>
            <p className="a0-muted a0-fin-line" style={{ animationDelay: "1.4s" }}>ここは終わりではなく、あなたらしい人生の始まりです。</p>
            {done ? (
              <div className="a0-row a0-fin-line" style={{ justifyContent: "center", marginTop: 14 }}>
                <Link className="a0-btn primary big" href={`${A0}/book`} data-testid="a0-open-book">本をひらく</Link>
                <Link className="a0-btn navy" href={`${A0}/next`}>NEXT JOURNEY</Link>
                <Link className="a0-btn ghost" href={A0}>HOME</Link>
              </div>
            ) : null}
          </div>
        )}
      </div>
      <div className="a0-fin-progress" aria-hidden="true"><i style={{ width: `${(t / TOTAL) * 100}%` }} /></div>
    </div>
  );
}
