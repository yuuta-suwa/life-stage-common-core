"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BASE } from "./progress";

/** APP02 の 4 主要ナビ（Ver.4.0 §05）。現在地を常に示す。リンク先は各ページで改めて権限を確認する */
const ITEMS = [
  { href: BASE, en: "HOME", ja: "ホーム", match: (p: string) => p === BASE },
  { href: `${BASE}/learning`, en: "LEARNING", ja: "学ぶ", match: (p: string) => p.startsWith(`${BASE}/learning`) || p.startsWith(`${BASE}/quest`) },
  { href: `${BASE}/growth`, en: "GROWTH", ja: "成長", match: (p: string) => p.startsWith(`${BASE}/growth`) },
  { href: `${BASE}/book`, en: "LIBRARY", ja: "成果物", match: (p: string) => p.startsWith(`${BASE}/book`) || p.startsWith(`${BASE}/journey`) },
];

export function DiscoveryNav() {
  const path = usePathname() ?? "";
  return (
    <nav className="x-nav" aria-label="APP02 のメニュー" data-testid="dsc-nav">
      {ITEMS.map((it) => {
        const on = it.match(path);
        return (
          <Link key={it.en} href={it.href} aria-current={on ? "page" : undefined} className={on ? "on" : undefined}>
            <b>{it.en}</b><span>{it.ja}</span>
          </Link>
        );
      })}
    </nav>
  );
}
