/** Ver.4.0 の紋章（金の 8 方位の星＋輪）。絵コンテの紋章を SVG で描き直したもの（どの画面サイズでも鮮明） */
export function Emblem({ className = "" }: { className?: string }) {
  const long = (a: number) => `rotate(${a} 60 60)`;
  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <linearGradient id="lse-l" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fbe7b0" />
          <stop offset="1" stopColor="#e2b55c" />
        </linearGradient>
        <linearGradient id="lse-d" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#c48b2c" />
          <stop offset="1" stopColor="#9a6a1e" />
        </linearGradient>
        <linearGradient id="lse-r" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6dc9a" />
          <stop offset="0.5" stopColor="#c99a45" />
          <stop offset="1" stopColor="#f1d38c" />
        </linearGradient>
        <radialGradient id="lse-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff8e6" stopOpacity="0.95" />
          <stop offset="1" stopColor="#fff8e6" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="44" fill="url(#lse-glow)" />
      <circle cx="60" cy="60" r="29" fill="none" stroke="url(#lse-r)" strokeWidth="2.6" />
      <circle cx="60" cy="60" r="25.5" fill="none" stroke="#e9c77f" strokeWidth="0.8" opacity="0.8" />
      {/* 斜めの短い光（半面ずつ明暗） */}
      {[45, 135, 225, 315].map((a) => (
        <g key={a} transform={long(a)}>
          <path d="M60 22 L60 60 L55.5 52 Z" fill="url(#lse-l)" />
          <path d="M60 22 L60 60 L64.5 52 Z" fill="url(#lse-d)" />
        </g>
      ))}
      {/* 4 方位の長い光 */}
      {[0, 90, 180, 270].map((a) => (
        <g key={a} transform={long(a)}>
          <path d="M60 2 L60 60 L53 50 Z" fill="url(#lse-l)" />
          <path d="M60 2 L60 60 L67 50 Z" fill="url(#lse-d)" />
        </g>
      ))}
      <circle cx="60" cy="60" r="3.2" fill="#fff6dc" />
    </svg>
  );
}
