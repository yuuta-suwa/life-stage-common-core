"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const A = "/apps/APP01";
const ICON: Record<string, React.ReactNode> = {
  HOME: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /></svg>,
  QUEST: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M4 20c4-1 4-6 8-7s4-6 8-9" /><circle cx="4" cy="20" r="1.6" /><circle cx="12" cy="13" r="1.6" /><circle cx="20" cy="4" r="1.6" /></svg>,
  VICTORY: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="12" cy="9" r="5" /><path d="M9 13l-2 8 5-3 5 3-2-8" /></svg>,
  BOOK: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M4 5c3-1 6-1 8 1v14c-2-2-5-2-8-1z" /><path d="M20 5c-3-1-6-1-8 1v14c2-2 5-2 8-1z" /></svg>,
  VISION: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="10" r="2" /><path d="M21 16l-5-5-9 8" /></svg>,
  "MY PAGE": <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>,
};

/** APP01 のナビ（Ver.2.0：HOME / STAGE / VISION BOARD / MY LIFE ＋ MY PAGE）。権限のないメンターは受け取った共有のみ */
export function App01Nav({ hasApp }: { hasApp: boolean }) {
  const path = usePathname();
  const items = hasApp
    ? [
        { k: "HOME", ja: "ホーム", icon: "HOME", href: A, match: (p: string) => p === A },
        { k: "STAGE", ja: "人生創造クエスト", icon: "QUEST", href: `${A}/quest`, match: (p: string) => ["/quest", "/level", "/victory"].some((x) => p.startsWith(`${A}${x}`)) },
        { k: "VISION BOARD", ja: "ビジョンボード", icon: "VISION", href: `${A}/vision`, match: (p: string) => p.startsWith(`${A}/vision`) || p.startsWith(`${A}/book/vision`) },
        { k: "MY LIFE", ja: "私の人生設計", icon: "BOOK", href: `${A}/book`, match: (p: string) => (p.startsWith(`${A}/book`) && !p.startsWith(`${A}/book/vision`)) || p.startsWith(`${A}/discovery`) || p.startsWith(`${A}/final`) },
        { k: "MY PAGE", ja: "共有・設定", icon: "MY PAGE", href: `${A}/mypage`, match: (p: string) => ["/mypage", "/shares", "/received", "/app00"].some((x) => p.startsWith(`${A}${x}`)) },
      ]
    : [{ k: "MY PAGE", ja: "受け取った共有", icon: "MY PAGE", href: `${A}/received`, match: () => true }];
  return (
    <nav className="a1-nav ls-no-print" aria-label="APP01 メニュー">
      <div className="a1-app"><small>APP01</small><b>THE FINAL DISCOVERY</b></div>
      {items.map((i) => (
        <Link key={i.k} href={i.href} aria-current={i.match(path) ? "page" : undefined}>
          {ICON[i.icon]}<span className="a1-nav-t"><span>{i.k}</span><small>{i.ja}</small></span>
        </Link>
      ))}
    </nav>
  );
}
