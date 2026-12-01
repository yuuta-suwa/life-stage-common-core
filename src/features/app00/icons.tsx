/** 線画アイコン（ビジュアル指示書 §3：シンプルな線画） */
const base = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };

export const IconHome = () => (<svg {...base}><path d="M3 11.5 12 4l9 7.5" /><path d="M5.5 10v9.5h13V10" /><path d="M10 19.5v-5h4v5" /></svg>);
export const IconMap = () => (<svg {...base}><path d="M12 21c-3-3.6-6-6.9-6-10.4A6 6 0 0 1 18 10.6C18 14.1 15 17.4 12 21Z" /><circle cx="12" cy="10.5" r="2.2" /></svg>);
export const IconRecord = () => (<svg {...base}><path d="M5 4h10l4 4v12H5z" /><path d="M15 4v4h4" /><path d="M8.5 12.5h7M8.5 16h5" /></svg>);
export const IconGrowth = () => (<svg {...base}><path d="M4 20h16" /><path d="M6 16l4-4 3 3 5-7" /><path d="M15 8h3v3" /></svg>);
export const IconBook = () => (<svg {...base}><path d="M4 5.5c2.5-1 5.5-1 8 .8 2.5-1.8 5.5-1.8 8-.8V19c-2.5-1-5.5-1-8 .8-2.5-1.8-5.5-1.8-8-.8Z" /><path d="M12 6.3V19.8" /></svg>);
export const IconStar = () => (<svg {...base}><path d="m12 3 2.6 5.6 6 .6-4.5 4.1 1.3 6L12 16.3 6.6 19.3l1.3-6L3.4 9.2l6-.6Z" /></svg>);
export const IconSettings = () => (<svg {...base}><circle cx="12" cy="12" r="3" /><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2.1-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2.1 1.2l-2.3-.9-2 3.4 2 1.5A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-.9c.6.5 1.3.9 2.1 1.2L10 21h4l.5-2.6c.8-.3 1.5-.7 2.1-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2Z" /></svg>);
export const IconLock = () => (<svg {...base}><rect x="5" y="10.5" width="14" height="9.5" rx="2" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></svg>);
export const IconCheck = () => (<svg {...base}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>);

/** QUEST の象徴（クリア演出・マップ） */
export function QuestSymbol({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <radialGradient id="a0-sym" cx="0.5" cy="0.45" r="0.55">
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="0.6" stopColor="#efe1b8" />
          <stop offset="1" stopColor="#c5b38b" stopOpacity="0.2" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="56" fill="url(#a0-sym)" />
      <circle cx="60" cy="60" r="38" fill="none" stroke="#b99a52" strokeWidth="1.5" />
      <path d="M60 30 L66 54 L90 60 L66 66 L60 90 L54 66 L30 60 L54 54 Z" fill="#fffaf0" stroke="#b99a52" strokeWidth="1.5" />
    </svg>
  );
}

/** ゴールドの大樹（BOOK の表紙・GRAND FINALE） */
export function TreeEmblem({ size = 96 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" fill="none" stroke="#d9c48e" strokeWidth="1.6" strokeLinecap="round">
      <circle cx="50" cy="40" r="26" />
      <circle cx="36" cy="46" r="14" />
      <circle cx="64" cy="46" r="14" />
      <path d="M50 66V52M50 60l-8-8M50 57l8-7" />
      <path d="M50 66c-3 8-10 12-18 15M50 66c3 8 10 12 18 15M50 66v18" />
    </svg>
  );
}
