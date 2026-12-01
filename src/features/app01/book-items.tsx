/** APP01 の成果物（Ver.2.1 01_APP01_ARCHITECTURE「成果物と共通成長」） */
const I = {
  discovery: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="11" cy="11" r="6" /><path d="M20 20l-4.5-4.5" /></svg>,
  vision: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 16l5-5 4 4 3-3 6 6" /></svg>,
  budget: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="12" cy="12" r="8" /><path d="M12 4v8l6 4" /></svg>,
  story: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M3 17h18" /><circle cx="6" cy="17" r="2" /><circle cx="12" cy="17" r="2" /><circle cx="18" cy="17" r="2" /><path d="M6 13V7M12 13V5M18 13V9" /></svg>,
  blueprint: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M6 3h9l4 4v14H6z" /><path d="M9 11h7M9 15h7M9 7h4" /></svg>,
  statement: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M12 3l2.5 5 5.5.8-4 3.9.9 5.5L12 15.6 7.1 18.2l.9-5.5-4-3.9 5.5-.8z" /></svg>,
  principles: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M12 3v18M5 7h14M7 7l-3 7h6zM17 7l-3 7h6z" /></svg>,
  presentation: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="3" y="4" width="18" height="12" rx="1.5" /><path d="M8 20l4-4 4 4" /></svg>,
  message: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 5h16v11H8l-4 4z" /></svg>,
};

export type BookItem = { key: string; en: string; ja: string; href: string; icon: React.ReactNode; home?: boolean; status: "live" | "pending"; note: string; source: string };

export const BOOK_ITEMS: BookItem[] = [
  { key: "discovery", en: "MY LIFE DISCOVERY", ja: "あなたが明確にした 10 のこと", href: "/apps/APP01/discovery", icon: I.discovery, home: true, status: "live", note: "既存の総復習（10 項目）", source: "LEVEL01〜10 の確定版" },
  { key: "vision", en: "MY VISION BOARD", ja: "ビジョンボード", href: "/apps/APP01/book/vision", icon: I.vision, home: true, status: "live", note: "画像と本人の言葉", source: "LEVEL03 の確定版" },
  { key: "budget", en: "THE COST OF MY DREAM", ja: "幸福の未来家計簿", href: "/apps/APP01/book/budget", icon: I.budget, home: true, status: "live", note: "月額・年額・資産・差額", source: "LEVEL02 の確定版" },
  { key: "story", en: "MY FUTURE LIFE STORY", ja: "未来の人生年表", href: "/apps/APP01/book/story", icon: I.story, home: true, status: "live", note: "目標・期限・最初の行動", source: "LEVEL09（＋LEVEL01・04）の確定版" },
  { key: "blueprint", en: "MY LIFE BLUEPRINT", ja: "人生設計書", href: "/apps/APP01/book/blueprint", icon: I.blueprint, home: true, status: "live", note: "目的地・現在地・距離・手段", source: "完成した人生設計（LEVEL10 確定後）" },
  { key: "message", en: "FINAL MESSAGE", ja: "最終メッセージ・APP02 へ", href: "/apps/APP01/final", icon: I.message, status: "live", note: "承認済みの全文（変更なし）", source: "人生設計の完成後" },
  { key: "statement", en: "MY LIFE STATEMENT", ja: "人生理念", href: "/apps/APP01/book", icon: I.statement, status: "pending", note: "設問 LS01〜05 が承認待ち（INT-008）", source: "—" },
  { key: "principles", en: "DECISION PRINCIPLES", ja: "判断軸", href: "/apps/APP01/book", icon: I.principles, status: "pending", note: "設問 DP01〜05 が承認待ち（INT-009）", source: "—" },
  { key: "presentation", en: "MY LIFE PRESENTATION", ja: "人生プレゼンテーション", href: "/apps/APP01/book", icon: I.presentation, status: "pending", note: "16:9・ページ選択は設計済み・未実装（INT-012）", source: "—" },
];
