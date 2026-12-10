"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { A0 } from "./content";
import { Compass } from "@/features/program/compass";
import { IconBook, IconGrowth, IconHome, IconMap, IconRecord, IconSettings } from "./icons";

/** iPhone は下部ナビ、iPad 横・PC は左ナビ（ビジュアル指示書 §25） */
const ITEMS = [
  { href: A0, label: "HOME", ja: "ホーム", icon: IconHome, match: (p: string) => p === A0 },
  { href: `${A0}/map`, label: "QUEST", ja: "旅の地図", icon: IconMap, match: (p: string) => p.startsWith(`${A0}/map`) || p.startsWith(`${A0}/quest`) || p.startsWith(`${A0}/victory`) || p.startsWith(`${A0}/statement`) },
  { href: `${A0}/daily`, label: "RECORD", ja: "日々の記録", icon: IconRecord, match: (p: string) => /\/(daily|commitment|practice)/.test(p) },
  { href: `${A0}/growth`, label: "GROWTH", ja: "成長", icon: IconGrowth, match: (p: string) => p.startsWith(`${A0}/growth`) },
  { href: `${A0}/book`, label: "BOOK", ja: "人生の本", icon: IconBook, match: (p: string) => /\/(book|final|finale|next)/.test(p) },
];

/** iPhone 用：画面上部の「LIFE STAGE ホームへ戻る」（iPad・PC は左ナビの先頭に表示） */
export function A0HomeBar() {
  return (
    <Link href="/account" className="a0-ls-home bar a0-noprint" aria-label="LIFE STAGE Program のホームへ戻る" data-testid="a0-ls-home-bar">
      <Compass size={22} /><span><b>LIFE STAGE</b><small>ホームへ戻る</small></span>
    </Link>
  );
}

export function A0Nav() {
  const path = usePathname();
  return (
    <nav className="a0-nav a0-noprint" aria-label="APP00 メニュー">
      <Link href="/account" className="a0-ls-home in-nav" aria-label="LIFE STAGE Program のホームへ戻る" data-testid="a0-ls-home"><Compass size={26} /><span><b>LIFE STAGE</b><small>ホームへ戻る</small></span></Link>
      <Link href={A0} className="a0-brand"><b>APP00</b><span>SELF DISCOVERY</span></Link>
      {ITEMS.map((i) => {
        const on = i.match(path);
        const Icon = i.icon;
        return (
          <Link key={i.href} href={i.href} aria-current={on ? "page" : undefined} aria-label={`${i.label}（${i.ja}）`}>
            <Icon />
            <span>{i.label}</span>
          </Link>
        );
      })}
      <Link href={`${A0}/settings`} className="a0-settings-link" aria-current={path.startsWith(`${A0}/settings`) ? "page" : undefined} aria-label="SETTINGS（設定・プライバシー）">
        <IconSettings />
        <span>SETTINGS</span>
      </Link>
    </nav>
  );
}
