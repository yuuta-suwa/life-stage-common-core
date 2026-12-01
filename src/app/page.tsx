import { connection } from "next/server";
import { getAccess } from "@/lib/access";
import { isSupabaseConfigured } from "@/lib/env";
import { signInWithGoogle } from "@/app/auth/actions";
import { Opening } from "@/features/program/opening";
import { programFonts } from "@/features/program/fonts";
import "@/features/program/program.css";

/**
 * 共通の入口（既存の公開 URL「/」）。毎回 OPENING を表示する（Ver.2.1）。
 * Login：有効なセッションがあれば再認証せず HOME（/account）へ。未ログインは既存の Google 認証 → HOME。
 * 招待されていない・停止中などは HOME 側の既存の判定で /status に案内される。
 */

export default async function Home() {
  await connection(); // 常にリクエスト時に判定（ビルド時の静的化を防ぐ）
  if (!isSupabaseConfigured()) {
    return (
      <main className="narrow">
        <div className="notice warn">
          Supabase の接続設定（NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY）が未設定です。README の手順を参照してください。
          <span className="en">Supabase environment variables are not configured.</span>
        </div>
      </main>
    );
  }
  const access = await getAccess();
  const authed = access.authenticated;
  const dest = authed && access.status !== "active" ? "/status" : "/account";
  return (
    <div className={`ls-root ${programFonts}`}>
      <Opening mode="page" authed={authed} dest={dest} googleAction={signInWithGoogle} />
    </div>
  );
}
