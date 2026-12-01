/** 光のコンパス（LIFE STAGE Program のシンボル） */
export function Compass({ size = 120, className = "" }: { size?: number; className?: string }) {
  return (
    <svg className={`ls-compass ${className}`} width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <linearGradient id="lsc-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff6dc" />
          <stop offset="0.45" stopColor="#e8c887" />
          <stop offset="1" stopColor="#b98d45" />
        </linearGradient>
        <linearGradient id="lsc-s" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="1" stopColor="#d9b571" />
        </linearGradient>
        <radialGradient id="lsc-core" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.6" stopColor="#fff6dc" stopOpacity="0.8" />
          <stop offset="1" stopColor="#fff6dc" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="34" fill="url(#lsc-core)" opacity="0.7" />
      {/* 斜めの小さな光 */}
      <g opacity="0.85">
        <path d="M60 60 L84 36 L64 58 Z M60 60 L84 84 L62 64 Z M60 60 L36 84 L56 62 Z M60 60 L36 36 L58 56 Z" fill="url(#lsc-s)" />
      </g>
      {/* 4方向の大きな光（半面ずつ明暗で立体に） */}
      <path d="M60 4 L66 54 L60 60 Z" fill="url(#lsc-g)" />
      <path d="M60 4 L54 54 L60 60 Z" fill="#fff3d0" />
      <path d="M116 60 L66 66 L60 60 Z" fill="url(#lsc-g)" />
      <path d="M116 60 L66 54 L60 60 Z" fill="#fff3d0" />
      <path d="M60 116 L54 66 L60 60 Z" fill="url(#lsc-g)" />
      <path d="M60 116 L66 66 L60 60 Z" fill="#f3dcab" />
      <path d="M4 60 L54 54 L60 60 Z" fill="url(#lsc-g)" />
      <path d="M4 60 L54 66 L60 60 Z" fill="#f3dcab" />
      <circle cx="60" cy="60" r="4" fill="#fff" />
    </svg>
  );
}
