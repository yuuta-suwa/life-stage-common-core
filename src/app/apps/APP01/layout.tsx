import { requirePage } from "@/lib/access";
import { programFonts } from "@/features/program/fonts";
import { ProgramHeader } from "@/features/program/header";
import { App01Nav } from "@/features/app01/v21-nav";
import "@/features/program/program.css";
import "@/features/app01/v21.css";
import "@/features/app01/v2.css";
import "@/features/app01/v3.css";
import "@/features/app01/cathedral.css";

/**
 * APP01 の外枠（Ver.2.1 試作の見た目）。ここでは「有効な利用者」であることのみ確認する（共有を受け取るメンターは APP01 権限が無い場合があるため）。
 * 各ページで改めて requirePage を呼ぶ（レイアウトだけで守らない）。
 */
export default async function App01Layout({ children }: { children: React.ReactNode }) {
  const access = await requirePage({ kind: "active" }, "/apps/APP01");
  const hasApp = access.apps.some((a) => a.code === "APP01" && a.granted);
  return (
    <div className={`ls-root a1 ${programFonts}`}>
      <ProgramHeader access={access} />
      <div className="a1-frame">
        <App01Nav hasApp={hasApp} />
        <main className="a1-main app01">{children}</main>
      </div>
    </div>
  );
}
