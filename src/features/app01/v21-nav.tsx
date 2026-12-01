"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const A = "/apps/APP01";
const ICON: Record<string, React.ReactNode> = {
  HOME: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /></svg>,
  QUEST: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M4 20c4-1 4-6 8-7s4-6 8-9" /><circle cx="4" cy="20" r="1.6" /><circle cx="12" cy="13" r="1.6" /><circle cx="20" cy="4" r="1.6" /></svg>,
  VICTORY: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="12" cy="9" r="5" /><path d="M9 13l-2 8 5-3 5 3-2-8" /></svg>,
  BOOK: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M4 5c3-1 6-1 8 1v14c-2-2-5-2-8-1z" /><path d="M20 5c-3-1-6-1-8 1v14c2-2 5-2 8-1z" /></svg>,
  "MY PAGE": <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>,
};

/** APP01 の正式ナビ（Ver.2.1：HOME / QUEST / VICTORY / BOOK / MY PAGE）。権限のないメンターは受け取った共有のみ */
export function App01Nav({ hasApp }: { hasApp: boolean }) {
  const path = usePathname();
  const items = hasApp
    ? [
        { k: "HOME", href: A, match: (p: string) => p === A },
        { k: "QUEST", href: `${A}/quest`, match: (p: string) => p.startsWith(`${A}/quest`) || p.startsWith(`${A}/level`) },
        { k: "VICTORY", href: `${A}/victory`, match: (p: string) => p.startsWith(`${A}/victory`) },
        { k: "BOOK", href: `${A}/book`, match: (p: string) => p.startsWith(`${A}/book`) || p.startsWith(`${A}/discovery`) || p.startsWith(`${A}/final`) },
        { k: "MY PAGE", href: `${A}/mypage`, match: (p: string) => ["/mypage", "/shares", "/received", "/app00"].some((x) => p.startsWith(`${A}${x}`)) },
      ]
    : [{ k: "MY PAGE", href: `${A}/received`, match: () => true }];
  return (
    <nav className="a1-nav ls-no-print" aria-label="APP01 メニュー">
      <div className="a1-app"><small>APP01</small><b>THE FINAL DISCOVERY</b></div>
      {items.map((i) => (
        <Link key={i.k} href={i.href} aria-current={i.match(path) ? "page" : undefined}>
          {ICON[i.k]}<span>{i.k}</span>
        </Link>
      ))}
    </nav>
  );
}
