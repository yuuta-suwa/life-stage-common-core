"use client";
import { useEffect, useState } from "react";

/**
 * STAGE CLEAR／ALL STAGES CLEAR の演出（Ver.2.0 §06）。
 * - 初回確定のときだけ表示（呼び出し側で判定）。再編集では表示しない。
 * - 各ステージ 1〜2 秒、最終修了 4〜5 秒。スキップ・演出 OFF・OS の視差効果を減らす設定に対応。
 * - 音は鳴らさない。画像を読み込まない（CSS・SVG のみ）ため、失敗しても操作を妨げない。
 * - 文字・XP は HTML で鮮明に表示。XP の加算はサーバーの初回確定日時だけで決まり、演出では増えない。
 */
export const FX_KEY = "ls-app01-fx";

export function fxEnabled() {
  try {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
    return window.localStorage.getItem(FX_KEY) !== "off";
  } catch {
    return true;
  }
}

const G = "#b8975a";
const N = "#13294b";
const B = "#1f4fa3";

/** ステージ別の象徴（願望の光・家計簿・未来画像・一つの光・道・扉・6つの光・段階・目標地点・人生の本） */
function Art({ stage }: { stage: number }) {
  const rays = (
    <g className="ray" opacity="0.35">
      {Array.from({ length: 12 }, (_, i) => (
        <line key={i} x1="100" y1="100" x2={100 + 95 * Math.cos((i * Math.PI) / 6)} y2={100 + 95 * Math.sin((i * Math.PI) / 6)} stroke={G} strokeWidth="1.2" />
      ))}
    </g>
  );
  const body: Record<number, React.ReactNode> = {
    1: <>{[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} className="pop" style={{ animationDelay: `${0.1 + i * 0.12}s` }} cx={100 + 52 * Math.cos(i * 1.047)} cy={100 + 52 * Math.sin(i * 1.047)} r="6" fill={G} />)}<circle className="glow" cx="100" cy="100" r="22" fill="#fff6dc" stroke={G} strokeWidth="2" /></>,
    2: <>{[0, 1, 2, 3].map((i) => <rect key={i} className="pop" style={{ animationDelay: `${0.1 + i * 0.15}s` }} x={52 + i * 26} y={130 - i * 18} width="18" height={20 + i * 18} rx="3" fill={i === 3 ? G : B} opacity={0.4 + i * 0.2} />)}<path className="draw" d="M48 140 L80 120 L110 112 L150 72" stroke={N} strokeWidth="3" fill="none" /></>,
    3: <>{[[46, 58], [104, 50], [70, 108], [122, 104]].map(([x, y], i) => <rect key={i} className="pop" style={{ animationDelay: `${0.1 + i * 0.15}s` }} x={x} y={y} width="48" height="38" rx="6" fill={i === 0 ? "#fff6dc" : "#e3eefb"} stroke={i === 0 ? G : B} strokeWidth="2" />)}</>,
    4: <>{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <line key={i} className="draw" x1={100 + 80 * Math.cos(i * 0.785)} y1={100 + 80 * Math.sin(i * 0.785)} x2="100" y2="100" stroke={G} strokeWidth="2" />)}<circle className="glow" cx="100" cy="100" r="16" fill={G} /></>,
    5: <><path className="draw" d="M30 160 C70 150 80 110 100 100 S140 60 172 40" stroke={B} strokeWidth="5" fill="none" strokeLinecap="round" /><circle className="pop" cx="30" cy="160" r="7" fill={N} /><circle className="pop" style={{ animationDelay: "0.9s" }} cx="172" cy="40" r="10" fill={G} /></>,
    6: <><rect x="64" y="42" width="72" height="118" rx="4" fill="#e3eefb" stroke={N} strokeWidth="2" /><path className="glow" d="M100 44 L134 52 L134 152 L100 160 Z" fill="#fff6dc" stroke={G} strokeWidth="2" /><circle cx="124" cy="104" r="3" fill={G} /></>,
    7: <>{[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} className="pop" style={{ animationDelay: `${0.1 + i * 0.18}s` }} cx={40 + i * 24} cy={100 + (i % 2 ? -14 : 14)} r="9" fill={G} stroke="#fff" strokeWidth="2" />)}</>,
    8: <>{[0, 1, 2, 3, 4].map((i) => <rect key={i} className="pop" style={{ animationDelay: `${0.1 + i * 0.16}s` }} x={36 + i * 26} y={150 - i * 24} width="26" height={10 + i * 24} fill={i === 4 ? G : B} opacity={0.45 + i * 0.13} />)}</>,
    9: <><circle cx="100" cy="100" r="56" fill="none" stroke={B} strokeWidth="2" opacity="0.4" /><circle cx="100" cy="100" r="36" fill="none" stroke={B} strokeWidth="2" opacity="0.6" /><circle className="glow" cx="100" cy="100" r="14" fill={G} /><path className="draw" d="M30 170 L96 104" stroke={N} strokeWidth="3" /></>,
    10: <><path d="M40 60 Q100 40 100 60 L100 160 Q100 140 40 150 Z" fill="#1f3d78" stroke={G} strokeWidth="2" /><path d="M160 60 Q100 40 100 60 L100 160 Q100 140 160 150 Z" fill="#244a8f" stroke={G} strokeWidth="2" />{Array.from({ length: 10 }, (_, i) => <circle key={i} className="pop" style={{ animationDelay: `${0.2 + i * 0.22}s` }} cx={100 + 78 * Math.cos(i * 0.628 - 1.57)} cy={100 + 78 * Math.sin(i * 0.628 - 1.57)} r="5" fill={G} />)}<circle className="glow" cx="100" cy="100" r="10" fill="#fff6dc" /></>,
  };
  return (
    <svg className="art" viewBox="0 0 200 200" role="img" aria-hidden="true">
      <defs><radialGradient id="v2g" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#fff9e8" /><stop offset="1" stopColor="#fff9e8" stopOpacity="0" /></radialGradient></defs>
      <circle cx="100" cy="100" r="96" fill="url(#v2g)" />
      {rays}
      {body[stage] ?? body[1]}
    </svg>
  );
}

export function ClearFx(props: { stage: number; message: string; final?: boolean; xp?: number; photo?: string; images?: string[] }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!fxEnabled()) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 表示可否はブラウザの設定でしか判定できない
    setShow(true);
    const t = window.setTimeout(() => setShow(false), props.final ? 5200 : 2400);
    return () => window.clearTimeout(t);
  }, [props.final]);
  if (!show) return null;
  const off = () => {
    try { window.localStorage.setItem(FX_KEY, "off"); } catch { /* 保存できない環境では今回だけ閉じる */ }
    setShow(false);
  };
  return (
    <div className={`v2-clear${props.photo ? " has-photo" : ""}`} data-final={props.final ? "1" : undefined} role="status" aria-live="polite" data-testid="a1-clear-fx" onClick={() => setShow(false)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- 演出の背景（読み込みに失敗しても文字・操作は表示される） */}
      {props.photo ? <img className="photo" src={props.photo} alt="" aria-hidden="true" onError={(e) => { e.currentTarget.style.display = "none"; }} /> : null}
      <div className="box">
        {props.images?.length ? (
          <div className="fan" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element -- 本人が登録した未来の画像（署名付き URL） */}
            {props.images.map((u, i) => <img key={i} src={u} alt="" style={{ "--i": i, "--n": props.images!.length } as React.CSSProperties} />)}
          </div>
        ) : <Art stage={props.final ? 10 : props.stage} />}
        <p className="t">{props.final ? "ALL STAGES CLEAR" : "STAGE CLEAR"}</p>
        {props.final ? <p className="s">10 / 10 STAGES｜MY LIFE BLUEPRINT</p> : null}
        <p className="s">{props.message}</p>
        <span className="xp">{props.final ? `${props.xp ?? 1000} XP` : "+100 XP"}</span>
      </div>
      <div className="skip" onClick={(e) => e.stopPropagation()} style={{ display: "flex", gap: 8 }}>
        <button type="button" className="ls-btn ghost" onClick={off}>今後は演出を表示しない</button>
        <button type="button" className="ls-btn primary" onClick={() => setShow(false)} data-testid="a1-clear-skip">スキップ</button>
      </div>
    </div>
  );
}

/** 演出の ON／OFF（STAGE 画面に設置） */
export function FxToggle() {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage はマウント後にしか読めない
    try { setOn(window.localStorage.getItem(FX_KEY) !== "off"); } catch { setOn(true); }
  }, []);
  if (on === null) return null;
  return (
    <label className="check" style={{ fontSize: 14 }}>
      <input type="checkbox" checked={on} onChange={(e) => {
        setOn(e.target.checked);
        try { window.localStorage.setItem(FX_KEY, e.target.checked ? "on" : "off"); } catch { /* 無視 */ }
      }} /> クリア演出を表示する（OS の「視差効果を減らす」設定がオンのときは表示しません）
    </label>
  );
}
