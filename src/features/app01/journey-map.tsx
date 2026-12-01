import type { StageState } from "./logic";

/** ロードマップ上の短い名称（改修仕様書の LEVEL 名） */
export const LEVEL_SHORT = ["願望", "幸福の未来家計簿", "ビジョンボード", "人生の目的", "現実とのギャップ", "痛みと報酬", "6大能力", "成長ステップ", "目標と期限", "最終統合"];
export const STATE_TEXT: Record<StageState | "current", string> = {
  locked: "未開放", available: "挑戦できます", draft: "入力中（下書き）", confirmed: "確定済み", recheck: "再確認が必要", current: "現在地",
};

type Pt = [number, number];
const WIDE: Pt[] = [[110, 520], [250, 470], [400, 500], [540, 430], [470, 350], [620, 300], [790, 330], [900, 260], [800, 190], [960, 120]];
const TALL: Pt[] = [[120, 1010], [330, 950], [480, 860], [300, 780], [160, 690], [330, 600], [480, 510], [320, 420], [170, 330], [330, 210]];

/** Catmull-Rom → 3次ベジェ。区間ごとの長さも返す（光の道を「現在地まで」灯すため） */
function curve(pts: Pt[]) {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  const lens: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)}, ${c2[0].toFixed(1)} ${c2[1].toFixed(1)}, ${p2[0]} ${p2[1]}`;
    let len = 0, prev = p1;
    for (let k = 1; k <= 24; k++) {
      const t = k / 24, u = 1 - t;
      const x = u * u * u * p1[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p2[0];
      const y = u * u * u * p1[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p2[1];
      len += Math.hypot(x - prev[0], y - prev[1]);
      prev = [x, y];
    }
    lens.push(len);
  }
  return { d, lens, total: lens.reduce((a, b) => a + b, 0) };
}

function Scene({ w, h, tall }: { w: number; h: number; tall: boolean }) {
  const id = tall ? "jt" : "jw";
  return (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7fb8e6" /><stop offset="0.35" stopColor="#cfe6f6" /><stop offset="0.55" stopColor="#fbeacb" /><stop offset="1" stopColor="#fff6e6" />
        </linearGradient>
        <radialGradient id={`${id}-sun`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fffdf2" /><stop offset="0.2" stopColor="#ffefc6" stopOpacity="0.95" /><stop offset="1" stopColor="#ffe2a0" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-m1`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a9bfdf" /><stop offset="1" stopColor="#e3ecf6" /></linearGradient>
        <linearGradient id={`${id}-m2`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8fb08f" /><stop offset="1" stopColor="#cfe2bf" /></linearGradient>
        <linearGradient id={`${id}-m3`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a8cf8f" /><stop offset="1" stopColor="#e8f2d6" /></linearGradient>
        <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" /></filter>
      </defs>
      <rect width={w} height={h} fill={`url(#${id}-sky)`} />
      <image href={tall ? "/visuals/sky-sm.webp" : "/visuals/sky.webp"} x="0" y="0" width={w} height={h} preserveAspectRatio="xMidYMid slice" />
      <circle cx={tall ? 420 : 960} cy={tall ? 200 : 150} r={tall ? 260 : 320} fill={`url(#${id}-sun)`} />
      <image href={tall ? "/visuals/mountains-sm.webp" : "/visuals/mountains.webp"} x={tall ? -300 : 0} y={tall ? -60 : -40} width={tall ? 1200 : w} height={tall ? 700 : h} preserveAspectRatio="xMidYMid slice" />
      <image href={tall ? "/visuals/clouds-sm.webp" : "/visuals/clouds.webp"} x={tall ? -300 : 0} y={tall ? 60 : 0} width={tall ? 1200 : w} height={tall ? 1040 : h} preserveAspectRatio="xMidYMid slice" />
      <path d={tall ? "M0 620 C 160 560, 360 600, 600 540 L600 1100 L0 1100 Z" : "M0 420 C 240 380, 520 440, 820 380 S 1100 330, 1200 320 L1200 620 L0 620 Z"} fill={`url(#${id}-m3)`} opacity="0.55" />
    </>
  );
}

function MapSvg({ states, current, tall, href }: { states: Record<number, StageState>; current: number; tall: boolean; href: (n: number) => string }) {
  const pts = tall ? TALL : WIDE;
  const [w, h] = tall ? [600, 1100] : [1200, 620];
  const { d, lens, total } = curve(pts);
  // 灯す長さ：確定済み・現在地までの最も先の地点
  let litTo = 0;
  for (let i = 0; i < 10; i++) if (states[i + 1] === "confirmed" || states[i + 1] === "recheck" || i + 1 === current) litTo = i;
  const litLen = lens.slice(0, litTo).reduce((a, b) => a + b, 0);
  const fs = tall ? 24 : 21;
  return (
    <svg className={`a1-map-art ${tall ? "a1-map-tall" : "a1-map-wide"}`} viewBox={`0 0 ${w} ${h}`} role="img" aria-label="LIFE JOURNEY MAP：10 LEVEL の道のり">
      <Scene w={w} h={h} tall={tall} />
      <path d={d} fill="none" stroke="#fffaf0" strokeWidth={tall ? 30 : 26} strokeLinecap="round" opacity="0.95" />
      <path d={d} fill="none" stroke="#ead9b4" strokeWidth={tall ? 4 : 3} strokeDasharray="2 12" strokeLinecap="round" />
      <path d={d} fill="none" stroke="#ffe7a8" strokeWidth={tall ? 16 : 14} strokeLinecap="round" filter={`url(#${tall ? "jt" : "jw"}-glow)`}
        className="a1-path-lit" style={{ "--len": total, "--off": total - litLen } as React.CSSProperties} strokeDasharray={total} strokeDashoffset={total - litLen} />
      {pts.map(([x, y], i) => {
        const n = i + 1, st = states[n];
        const isCur = n === current && st !== "confirmed";
        const r = tall ? 30 : 26;
        const fill = st === "confirmed" ? "#e3c584" : isCur ? "#14263d" : st === "recheck" ? "#f6d2cc" : st === "locked" ? "#f1f4f7" : "#ffffff";
        const fg = isCur ? "#fff" : st === "locked" ? "#9aa8b6" : "#14263d";
        const labelLeft = tall ? x > 300 : false;
        const body = (
          <g className={`a1-node${isCur ? " current" : ""}`}>
            <circle className="halo" cx={x} cy={y} r={r + 12} fill="#ffe7a8" />
            <circle className="disc" cx={x} cy={y} r={r} fill={fill} stroke="#fff" strokeWidth="4" style={{ filter: "drop-shadow(0 4px 8px rgba(20,38,61,0.25))" }} />
            {st === "confirmed" ? <path d={`M${x - 10} ${y} l7 8 l13 -15`} fill="none" stroke={fg} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
              : st === "locked" ? <g fill="none" stroke={fg} strokeWidth="3"><rect x={x - 8} y={y - 3} width="16" height="12" rx="2" /><path d={`M${x - 5} ${y - 3} v-4 a5 5 0 0 1 10 0 v4`} /></g>
              : st === "recheck" ? <text x={x} y={y + 8} textAnchor="middle" fontSize="24" fontWeight="700" fill="#9b2a1c">!</text>
              : <text x={x} y={y + 7} textAnchor="middle" fontSize="20" fontWeight="700" fill={fg} fontFamily="var(--ls-en)">{String(n).padStart(2, "0")}</text>}
            <text x={tall ? (labelLeft ? x - r - 12 : x + r + 12) : x} y={tall ? y + 7 : y + r + 26} textAnchor={tall ? (labelLeft ? "end" : "start") : "middle"}
              fontSize={fs} fontWeight="700" fill="#14263d" stroke="#fff" strokeWidth="6" paintOrder="stroke" strokeLinejoin="round">
              {LEVEL_SHORT[i]}
            </text>
          </g>
        );
        const label = `LEVEL ${String(n).padStart(2, "0")} ${LEVEL_SHORT[i]}：${isCur ? "現在地・" : ""}${STATE_TEXT[st]}`;
        return st === "locked"
          ? <g key={n} aria-label={label} role="img">{body}</g>
          : <a key={n} href={href(n)} aria-label={label}>{body}</a>;
      })}
    </svg>
  );
}

export function JourneyMap({ states, current, href }: { states: Record<number, StageState>; current: number; href: (n: number) => string }) {
  return (
    <>
      <MapSvg states={states} current={current} tall={false} href={href} />
      <MapSvg states={states} current={current} tall href={href} />
    </>
  );
}
