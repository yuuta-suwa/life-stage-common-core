import Link from "next/link";
import { requirePage } from "@/lib/access";
import { SV_BASE } from "@/features/self-value/content";

/** APP03 自己価値最大化の外枠。各ページでも requirePage を呼ぶ（レイアウトだけで守らない） */
export default async function SelfValueLayout({ children }: { children: React.ReactNode }) {
  await requirePage({ kind: "app", code: "SELF_VALUE" }, SV_BASE);
  return (
    <div className="app01 sv">
      <nav className="app01-nav no-print" aria-label="APP03 自己価値最大化 メニュー">
        <span className="app01-brand">APP03<b>SELF VALUE MAXIMIZATION</b></span>
        <Link href={SV_BASE}>HOME</Link>
        <Link href={`${SV_BASE}/logs`}>恩感ログ</Link>
        <Link href={`${SV_BASE}/logs/new`}>＋ 新規登録</Link>
        <Link href={`${SV_BASE}/learn`}>三の礼とは</Link>
        <Link href={`${SV_BASE}/reflection`}>振り返り・AI分析</Link>
      </nav>
      <main className="narrow app01-main">{children}</main>
    </div>
  );
}
