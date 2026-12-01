"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { markOpeningSeen } from "@/app/apps/APP00/actions";
import { Landscape } from "./landscape";
import { playAmbient, stopAmbient } from "./ambient";

/**
 * S00 OPENING（ビジュアル指示書 §5）。
 * 0〜1秒 夜明け前・光の粒子／1〜2.5秒 地平線から光／2.5〜4秒 タイトル／4〜6秒 問い／6〜8秒 光の道と「旅をはじめる」。
 * 初回のみフル演出・いつでもスキップ可。2回目以降は短縮版。演出中もボタンは操作できる（操作を止めない）。
 */
export function Opening({ short, next, soundOn }: { short: boolean; next: string; soundOn: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [sound, setSound] = useState(false);
  const go = () => start(async () => {
    stopAmbient();
    await markOpeningSeen().catch(() => undefined);
    router.push(next);
  });
  useEffect(() => () => stopAmbient(), []);
  return (
    <div className={`a0-opening a0-fs${short ? " short" : ""}`}>
      <Landscape scene="awakening" />
      <div className="a0-night" />
      <div className="a0-dawnlight" />
      <div className="a0-op-skip a0-row">
        {soundOn ? (
          <button type="button" className="a0-btn small ghost" aria-pressed={sound} onClick={() => { if (sound) { stopAmbient(); setSound(false); } else { playAmbient(); setSound(true); } }}>
            {sound ? "♪ 音を止める" : "♪ 音を流す"}
          </button>
        ) : null}
        <button type="button" className="a0-btn small" onClick={go} disabled={pending}>スキップ</button>
      </div>
      <div className="a0-op-content">
        <div className="a0-op-title">
          <p className="a0-eyebrow">LIFE STAGE 1.0 ｜ SELF LEADERSHIP</p>
          <h1 className="a0-title-en">APP00<br />SELF DISCOVERY</h1>
          <p className="a0-muted a0-small" style={{ marginTop: 8 }}>THE JOURNEY OF SELF DISCOVERY ｜ 自分という、未知の世界を旅する。</p>
        </div>
        <p className="a0-lead a0-op-msg" style={{ maxWidth: 560 }}>あなたは、自分自身の人生を、<br />どれだけ知っていますか？</p>
        <svg className="a0-op-road" viewBox="0 0 420 120" aria-hidden="true">
          <path d="M20 110 C 120 100, 160 60, 210 58 S 320 30, 400 12" fill="none" stroke="#c5a35e" strokeWidth="3" strokeLinecap="round" />
          <circle cx="400" cy="12" r="6" fill="#fff6dc" />
        </svg>
        <button type="button" className="a0-btn primary big a0-op-cta" onClick={go} disabled={pending}>旅をはじめる</button>
      </div>
    </div>
  );
}
