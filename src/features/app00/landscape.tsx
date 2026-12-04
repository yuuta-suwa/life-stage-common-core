import type { SceneId } from "./content";
import { KEY_VISUALS } from "./visuals";

/**
 * 旅の風景（ビジュアル指示書 §4）。SVG＋CSS アニメーションのみ（動画・WebGL・外部素材なし）。
 * 進捗に応じて scene が変わる：dawn（夜明け前）→ awakening（朝日の道）→ roots（大樹）→ roman（海と地平線）
 * → legacy（広がる光）→ summit（山頂）→ book（人生の本）。未進行の人を暗く否定的に描かない（どの場面も明るい）。
 * アニメーションは .a0-still（演出 OFF・prefers-reduced-motion）で停止する。
 */
const SKY: Record<SceneId, [string, string, string, string]> = {
  dawn: ["#2b3550", "#7d7fa6", "#f2b9a1", "#fbe3c7"],
  awakening: ["#bfd6e6", "#f6e3c9", "#f8cfa0", "#fff4e2"],
  roots: ["#cfe2e0", "#eef1df", "#f6e5bf", "#fdf6e6"],
  roman: ["#a9cde3", "#d9ebf2", "#fbe7cb", "#fff6ea"],
  legacy: ["#f4dcb2", "#fbe9cc", "#fff2dc", "#fffaf1"],
  summit: ["#9fc4e0", "#cfe3f0", "#f4ead6", "#fffaf2"],
  book: ["#efe3cd", "#f7eedd", "#fbf4e8", "#fffbf4"],
};
const LAND: Record<SceneId, [string, string, string]> = {
  dawn: ["#8b8ba8", "#6f7f8e", "#4e5f63"],
  awakening: ["#c9d2c2", "#a8bba9", "#8aa596"],
  roots: ["#c4d3bd", "#9fb9a2", "#7f9f8b"],
  roman: ["#c8d8d6", "#a9c3bf", "#8fb0a7"],
  legacy: ["#e2d6b8", "#c9c2a0", "#a9b296"],
  summit: ["#c3cfd8", "#a3b4bf", "#88a19a"],
  book: ["#e6dcc6", "#d3c8ae", "#bdb596"],
};

export function Landscape({ scene, className = "" }: { scene: SceneId; className?: string }) {
  const [s1, s2, s3, s4] = SKY[scene];
  const [l1, l2, l3] = LAND[scene];
  const id = `a0-${scene}`;
  const sunY = scene === "dawn" ? 640 : scene === "summit" ? 300 : scene === "legacy" ? 420 : 520;
  return (
    <div className={`a0-landscape a0-scene-${scene} ${className}`} aria-hidden="true">
      <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice" width="100%" height="100%">
        <defs>
          <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={s1} />
            <stop offset="0.45" stopColor={s2} />
            <stop offset="0.72" stopColor={s3} />
            <stop offset="1" stopColor={s4} />
          </linearGradient>
          <radialGradient id={`${id}-sun`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#fffaf0" />
            <stop offset="0.35" stopColor="#fbe6b8" stopOpacity="0.95" />
            <stop offset="1" stopColor="#f6d79c" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${id}-road`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#f3e3b8" stopOpacity="0.95" />
            <stop offset="1" stopColor="#fff6dc" stopOpacity="0.15" />
          </linearGradient>
          <linearGradient id={`${id}-sea`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#9cc6dc" />
            <stop offset="1" stopColor="#d8ebf0" />
          </linearGradient>
        </defs>
        <rect width="1440" height="900" fill={`url(#${id}-sky)`} />

        {/* 光の筋（ゆっくり回る） */}
        {scene !== "dawn" ? (
          <g className="a0-rays" style={{ transformOrigin: `720px ${sunY}px` }} opacity={scene === "legacy" ? 0.55 : 0.3}>
            {Array.from({ length: 12 }, (_, i) => (
              <path key={i} d={`M720 ${sunY} L${720 + Math.cos((i / 12) * Math.PI * 2) * 1400} ${sunY + Math.sin((i / 12) * Math.PI * 2) * 1400} L${720 + Math.cos((i / 12 + 0.018) * Math.PI * 2) * 1400} ${sunY + Math.sin((i / 12 + 0.018) * Math.PI * 2) * 1400} Z`} fill="#fff3d6" />
            ))}
          </g>
        ) : null}

        {/* 太陽 */}
        <g className="a0-sun">
          <circle cx="720" cy={sunY} r="260" fill={`url(#${id}-sun)`} />
          <circle cx="720" cy={sunY} r={scene === "dawn" ? 46 : 70} fill="#fffaf0" opacity="0.95" />
        </g>

        {/* 雲 */}
        <g className="a0-clouds" fill="#ffffff" opacity="0.55">
          <ellipse cx="260" cy="210" rx="150" ry="22" />
          <ellipse cx="330" cy="196" rx="90" ry="18" />
          <ellipse cx="1150" cy="160" rx="170" ry="20" />
          <ellipse cx="1080" cy="148" rx="80" ry="16" />
          <ellipse cx="840" cy="250" rx="110" ry="14" />
        </g>

        {scene === "roman" ? (
          <g>
            <rect x="0" y="560" width="1440" height="340" fill={`url(#${id}-sea)`} />
            <g className="a0-shimmer" stroke="#fffaf0" strokeWidth="3" strokeLinecap="round" opacity="0.8">
              {Array.from({ length: 14 }, (_, i) => (
                <line key={i} x1={720 - 40 - i * 18} y1={580 + i * 22} x2={720 + 40 + i * 18} y2={580 + i * 22} strokeDasharray={`${20 + i * 4} ${30 + i * 3}`} />
              ))}
            </g>
          </g>
        ) : null}

        {/* 遠い山 */}
        <path d="M0 600 L160 500 L300 560 L470 450 L640 545 L780 470 L930 540 L1100 430 L1270 520 L1440 470 L1440 900 L0 900 Z" fill={l1} opacity={scene === "roman" ? 0.35 : 0.85} />
        {scene === "summit" ? (
          <g>
            <path d="M420 900 L720 250 L1020 900 Z" fill="#b9c8d2" />
            <path d="M720 250 L640 420 L700 390 L740 430 L790 400 Z" fill="#fffaf2" />
            <circle className="a0-glow" cx="720" cy="250" r="16" fill="#fff6dc" />
          </g>
        ) : null}

        {/* 中景の丘 */}
        {scene !== "roman" ? (
          <path d="M0 700 C 240 620, 420 690, 620 650 S 1000 610, 1200 660 S 1380 640, 1440 650 L1440 900 L0 900 Z" fill={l2} />
        ) : null}

        {/* 大樹（ROOTS） */}
        {scene === "roots" || scene === "book" ? (
          <g className="a0-tree" opacity={scene === "book" ? 0.35 : 1}>
            <g className="a0-roots" stroke="#8a7243" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.55">
              <path d="M720 760 C 680 800, 600 820, 520 860" />
              <path d="M720 760 C 760 800, 850 820, 930 870" />
              <path d="M720 760 C 715 810, 690 850, 660 900" />
              <path d="M720 760 C 735 815, 770 850, 800 900" />
            </g>
            <path d="M700 770 C 705 690, 690 620, 680 560 L760 560 C 750 620, 735 690, 740 770 Z" fill="#8f7a52" />
            <g className="a0-canopy">
              <circle cx="720" cy="470" r="150" fill="#9fbd9a" />
              <circle cx="610" cy="520" r="105" fill="#a9c6a2" />
              <circle cx="835" cy="515" r="110" fill="#97b693" />
              <circle cx="720" cy="390" r="105" fill="#b5cfa9" />
              <circle cx="660" cy="420" r="6" fill="#fff3d0" className="a0-glow" />
              <circle cx="790" cy="455" r="5" fill="#fff3d0" className="a0-glow" />
              <circle cx="735" cy="520" r="6" fill="#fff3d0" className="a0-glow" />
            </g>
          </g>
        ) : null}

        {/* LEGACY：広がる光の輪 */}
        {scene === "legacy" ? (
          <g fill="none" stroke="#f6dfa8" strokeWidth="3">
            <circle className="a0-ripple" cx="720" cy="700" r="60" />
            <circle className="a0-ripple a0-d1" cx="720" cy="700" r="60" />
            <circle className="a0-ripple a0-d2" cx="720" cy="700" r="60" />
            <circle cx="720" cy="700" r="14" fill="#fff8e4" stroke="none" className="a0-glow" />
          </g>
        ) : null}

        {/* 近景 */}
        <path d="M0 790 C 300 740, 520 800, 760 770 S 1180 740, 1440 780 L1440 900 L0 900 Z" fill={l3} opacity={scene === "roman" ? 0.55 : 1} />

        {/* 光の道 */}
        {scene !== "roman" && scene !== "book" ? (
          <g>
            <path d="M560 900 C 640 820, 700 760, 712 700 C 720 660, 716 640, 720 610 L724 610 C 730 640, 734 660, 742 700 C 760 760, 820 820, 880 900 Z" fill={`url(#${id}-road)`} />
            <path className="a0-road-shine" d="M720 900 C 722 820, 724 740, 722 620" stroke="#fffaf0" strokeWidth="3" fill="none" strokeDasharray="14 22" opacity="0.8" />
          </g>
        ) : null}
      </svg>
      {KEY_VISUALS[scene].src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="a0-photo" src={KEY_VISUALS[scene].src!} alt="" decoding="async" />
      ) : null}
      <div className="a0-particles">
        {Array.from({ length: 18 }, (_, i) => (
          <span key={i} style={{ left: `${(i * 53) % 100}%`, animationDelay: `${(i * 0.9) % 9}s`, animationDuration: `${9 + (i % 5) * 2}s` }} />
        ))}
      </div>
    </div>
  );
}
