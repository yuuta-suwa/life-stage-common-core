/**
 * 4つのアプリの象徴（Ver.2.1：APP00 大樹・APP01 朝日・APP02 道・APP03 山頂）。SVG のみ・自作。
 */
type Kind = "tree" | "sunrise" | "road" | "summit";

function Sky({ id, top, mid, low }: { id: string; top: string; mid: string; low: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={top} />
          <stop offset="0.6" stopColor={mid} />
          <stop offset="1" stopColor={low} />
        </linearGradient>
        <radialGradient id={`${id}-sun`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fffdf3" />
          <stop offset="0.3" stopColor="#ffeec4" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ffe3a8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="320" height="200" fill={`url(#${id}-sky)`} />
    </>
  );
}
const Cloud = ({ x, y, s = 1, o = 0.9 }: { x: number; y: number; s?: number; o?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill="#fff" opacity={o}>
    <ellipse cx="0" cy="0" rx="26" ry="9" />
    <circle cx="-8" cy="-6" r="10" />
    <circle cx="8" cy="-8" r="12" />
  </g>
);

export function AppArt({ kind, className = "ls-art" }: { kind: Kind; className?: string }) {
  if (kind === "tree") {
    return (
      <svg className={className} viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <Sky id="t" top="#a9d4f2" mid="#e6f3fb" low="#fff6e3" />
        <circle cx="250" cy="70" r="70" fill="url(#t-sun)" />
        <Cloud x={70} y={42} s={1.1} /><Cloud x={210} y={30} s={0.8} o={0.8} />
        <path d="M0 160 C 70 140, 140 150, 200 142 S 290 136, 320 146 L320 200 L0 200 Z" fill="#b9d8a8" />
        <path d="M0 176 C 90 160, 200 172, 320 160 L320 200 L0 200 Z" fill="#9cc68c" />
        <path d="M156 160 C 158 132, 152 118, 148 104 L172 104 C 168 118, 164 132, 166 160 Z" fill="#8a6b43" />
        <g>
          <circle cx="160" cy="76" r="44" fill="#6fae63" />
          <circle cx="124" cy="92" r="30" fill="#7fbb6f" />
          <circle cx="196" cy="92" r="32" fill="#76b569" />
          <circle cx="142" cy="60" r="28" fill="#8cc67a" />
          <circle cx="182" cy="58" r="26" fill="#93cb80" />
          <circle cx="168" cy="46" r="16" fill="#a6d690" opacity="0.9" />
        </g>
        <g stroke="#7b5c37" strokeWidth="2.4" fill="none" strokeLinecap="round" opacity="0.8">
          <path d="M160 160 C 140 168, 120 172, 96 176" /><path d="M162 160 C 182 168, 204 172, 228 176" />
        </g>
      </svg>
    );
  }
  if (kind === "sunrise") {
    return (
      <svg className={className} viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <Sky id="s" top="#8ec3ea" mid="#f8e2bf" low="#ffd9a0" />
        <circle cx="160" cy="118" r="110" fill="url(#s-sun)" />
        <circle cx="160" cy="118" r="22" fill="#fffaf0" />
        <g stroke="#fff4d8" strokeWidth="2" opacity="0.55">
          {Array.from({ length: 12 }, (_, i) => { const a = (Math.PI * (i + 0.5)) / 12; return <line key={i} x1={160 - Math.cos(a) * 34} y1={118 - Math.sin(a) * 34} x2={160 - Math.cos(a) * 140} y2={118 - Math.sin(a) * 140} />; })}
        </g>
        <path d="M0 132 L40 104 L70 120 L110 92 L140 118 L180 122 L214 96 L250 116 L282 98 L320 120 L320 200 L0 200 Z" fill="#9db6d6" opacity="0.85" />
        <g fill="#fff" opacity="0.95">
          <ellipse cx="60" cy="150" rx="80" ry="22" /><ellipse cx="160" cy="160" rx="100" ry="26" /><ellipse cx="270" cy="150" rx="80" ry="24" />
          <rect y="160" width="320" height="40" />
        </g>
        <g fill="#fff3dc" opacity="0.9"><ellipse cx="160" cy="146" rx="70" ry="12" /></g>
      </svg>
    );
  }
  if (kind === "road") {
    return (
      <svg className={className} viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <Sky id="r" top="#9fcdee" mid="#e4f1f8" low="#fff3dc" />
        <circle cx="210" cy="86" r="70" fill="url(#r-sun)" />
        <Cloud x={70} y={36} /><Cloud x={260} y={44} s={0.7} o={0.8} />
        <path d="M0 110 L60 86 L110 102 L170 80 L230 98 L320 84 L320 200 L0 200 Z" fill="#a9c2dd" opacity="0.8" />
        <path d="M0 124 C 80 112, 160 126, 320 112 L320 200 L0 200 Z" fill="#b5d6a1" />
        <path d="M0 150 C 100 136, 200 150, 320 138 L320 200 L0 200 Z" fill="#98c486" />
        <path d="M110 200 C 150 170, 170 150, 200 126 C 214 116, 226 110, 232 106 L238 108 C 226 118, 214 132, 206 146 C 192 170, 196 186, 214 200 Z" fill="#f3e6c8" />
        <path d="M162 200 C 180 176, 196 156, 212 138 C 220 128, 228 118, 234 108" stroke="#fffaf0" strokeWidth="2" strokeDasharray="6 6" fill="none" />
      </svg>
    );
  }
  return (
    <svg className={className} viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <Sky id="m" top="#7fb9e6" mid="#d8ebf7" low="#fff1d8" />
      <circle cx="240" cy="70" r="60" fill="url(#m-sun)" />
      <Cloud x={60} y={46} /><Cloud x={110} y={30} s={0.6} o={0.7} />
      <path d="M0 150 L70 96 L110 120 L170 38 L230 112 L270 92 L320 130 L320 200 L0 200 Z" fill="#7f9fc6" />
      <path d="M170 38 L150 66 L162 62 L170 74 L180 60 L192 68 Z" fill="#ffffff" />
      <path d="M170 38 L230 112 L200 104 L186 86 Z" fill="#6b8bb5" opacity="0.6" />
      <path d="M0 160 L60 128 L120 150 L200 126 L260 146 L320 132 L320 200 L0 200 Z" fill="#a8c1df" />
      <g fill="#fff"><ellipse cx="80" cy="176" rx="110" ry="24" /><ellipse cx="250" cy="180" rx="110" ry="22" /><rect y="182" width="320" height="18" /></g>
      <path d="M170 38 L170 18" stroke="#8a6a33" strokeWidth="2" />
      <path d="M170 18 L186 23 L170 28 Z" fill="#c5a46d" />
    </svg>
  );
}

export const APP_ART: Record<string, Kind> = { APP00: "tree", APP01: "sunrise", APP02: "road", APP03: "summit" };
