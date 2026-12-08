import { requirePage } from "@/lib/access";
import { programFonts } from "@/features/program/fonts";
import { ProgramHeader } from "@/features/program/header";
import { DiscoveryNav } from "@/features/discovery/nav";
import "@/features/program/program.css";
import "@/features/discovery/discovery.css";

/**
 * APP02 DISCOVERY の外枠。管理者が利用権限を付与した本人だけ（未認可者には一般的な 403。名称も出さない）。
 * 各ページ・画像ルートでも改めて権限を確認する（レイアウトだけで守らない）。
 */
export default async function DiscoveryLayout({ children }: { children: React.ReactNode }) {
  const access = await requirePage({ kind: "app", code: "APP02_DISCOVERY" }, "/apps/APP02_DISCOVERY");
  return (
    <div className={`ls-root dsc ${programFonts}`}>
      <ProgramHeader access={access} />
      <DiscoveryNav />
      <main className="dsc-main">{children}</main>
    </div>
  );
}
