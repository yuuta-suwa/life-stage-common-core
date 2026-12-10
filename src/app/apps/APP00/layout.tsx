import { Cinzel, Noto_Sans_JP, Noto_Serif_JP } from "next/font/google";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { A0 } from "@/features/app00/content";
import { loadProfile } from "@/features/app00/data";
import { A0HomeBar, A0Nav } from "@/features/app00/nav";
import "@/features/app00/app00.css";
import "@/features/app00/app00-v2.css";
import "@/features/app00/app00-v3.css";

// 書体は自前配信（CSP の font-src 'self' のまま）。和文は分割配信のため preload しない
const cinzel = Cinzel({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--a0-font-en", display: "swap" });
const serif = Noto_Serif_JP({ subsets: ["latin"], weight: ["500", "700"], variable: "--a0-font-serif", display: "swap", preload: false });
const sans = Noto_Sans_JP({ subsets: ["latin"], weight: ["400", "700"], variable: "--a0-font-sans", display: "swap", preload: false });

/**
 * APP00 の外枠。ここでは「有効な利用者」であることだけ確認する（担当メンターが共有を見る画面のため）。
 * 本人用の各ページは requirePage({ kind: "app", code: "APP00" }) で改めて守る（レイアウトだけで守らない）。
 * 演出 OFF の設定は .a0-still（OS の「視差効果を減らす」にも対応）。
 */
export default async function App00Layout({ children }: { children: React.ReactNode }) {
  const access = await requirePage({ kind: "active" }, A0);
  const granted = access.apps.some((a) => a.code === "APP00" && a.granted);
  const profile = granted ? await loadProfile(await createClient()) : null;
  return (
    <div className={`a0-root ${cinzel.variable} ${serif.variable} ${sans.variable}${profile?.reduce_motion ? " a0-still" : ""}`}>
      {granted ? <A0HomeBar /> : null}
      <div className={`a0-frame${granted ? "" : " solo"}`}>
        {granted ? <A0Nav /> : null}
        <div>{children}</div>
      </div>
    </div>
  );
}
