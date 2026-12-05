"use client";
import { useEffect, useRef, useState } from "react";
import { CATHEDRAL, cathedralSrc } from "./cathedral";
const small = (lv: number) => cathedralSrc(lv).replace(".webp", "-960.webp");
import { FX_KEY, fxEnabled } from "./clear-fx";

/**
 * 人生設計図（MY LIFE BLUEPRINT）の演出（初回クリア直後のみ。呼び出し側は ?cleared=1 ＝サーバーが初回確定と判定した場合だけ表示）。
 *
 * 実装方式（正直な記述）：2 枚の静止画（前の段階・新しい段階）を重ね、新しい段階を下から上へマスクで現しながら
 * 金色の光の線を走らせる「マスク付きの切り替え」。3D の建築アニメーションではない。
 * - 通常：約 2.2 秒（指示書 1.5〜2.5 秒）。100% 完成：約 6.5 秒（指示書 5〜7 秒）。
 * - スキップ・演出 OFF・OS の視差効果を減らす設定に対応。画像の読み込みに失敗しても操作は妨げない。
 * - 進捗率・XP の表示は演出であり、加算はサーバーの初回確定日時だけで決まる（演出では増えない）。
 */
export function CathedralBuildFx({ to, xp }: { to: number; xp: number }) {
  const from = Math.max(0, to - 1);
  const final = to === 10;
  const total = final ? 6600 : 2300;
  const [show, setShow] = useState(false);
  const [pct, setPct] = useState(from * 10);
  const raf = useRef(0);

  useEffect(() => {
    if (!fxEnabled()) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 表示可否はブラウザの設定でしか判定できない
    setShow(true);
    const start = performance.now();
    const buildStart = final ? 900 : 300;
    const buildEnd = final ? 2900 : 1900;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start - buildStart) / (buildEnd - buildStart)));
      setPct(Math.round(from * 10 + t * 10));
      if (t < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    const end = window.setTimeout(() => setShow(false), total + (final ? 2400 : 1300));
    return () => { cancelAnimationFrame(raf.current); window.clearTimeout(end); };
  }, [final, from, total]);

  if (!show) return null;
  const info = CATHEDRAL[to];
  const off = () => {
    try { window.localStorage.setItem(FX_KEY, "off"); } catch { /* 保存できない環境では今回だけ閉じる */ }
    setShow(false);
  };
  return (
    <div className={`cth-fx${final ? " final" : ""}`} role="status" aria-live="polite" data-testid="a1-clear-fx" data-fx="cathedral" data-to={to}>
      <div className="cth-fx-stage">
        {/* eslint-disable-next-line @next/next/no-img-element -- 前の段階 */}
        <img className="before" src={small(from)} alt="" aria-hidden="true" onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} />
        {/* eslint-disable-next-line @next/next/no-img-element -- 新しい段階（下から現れる） */}
        <img className="after" src={small(to)} alt={info.alt} onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} />
        <span className="beam" aria-hidden="true" />
        {final ? <><span className="sweep" aria-hidden="true" /><span className="door" aria-hidden="true" /></> : null}
      </div>
      <div className="cth-fx-copy">
        {final ? (
          <>
            <p className="ey">MY LIFE BLUEPRINT</p>
            <p className="t">ALL STAGES CLEAR</p>
            <p className="pct">{pct}<small>%</small></p>
            <p className="s">10 / 10 STAGES｜{xp} XP</p>
            <p className="s gold">MY LIFE BLUEPRINT COMPLETE</p>
            <p className="m">{info.message}<br />ここから、あなたの人生を実現するための新しい旅が始まります。</p>
          </>
        ) : (
          <>
            <p className="ey">LEVEL {String(to).padStart(2, "0")}｜{info.stageEn}</p>
            <p className="t">STAGE CLEAR</p>
            <p className="pct">{pct}<small>%</small></p>
            <p className="s">+100 XP｜{info.en}・{info.state}</p>
            <p className="m">{info.message}</p>
          </>
        )}
      </div>
      <div className="cth-fx-ctl">
        <button type="button" className="ls-btn ghost" onClick={off}>今後は演出を表示しない</button>
        <button type="button" className="ls-btn primary" onClick={() => setShow(false)} data-testid="a1-clear-skip">スキップ</button>
      </div>
    </div>
  );
}
