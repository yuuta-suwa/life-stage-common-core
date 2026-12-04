import type { Metadata } from "next";
import { requirePage } from "@/lib/access";
import { validApp03LinkInput } from "@/lib/app03-link";
import { ConnectButton } from "./connect-button";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "CONNECT｜APP03 と接続", referrer: "no-referrer" };

export default async function Page({ searchParams }: { searchParams: Promise<{ state?: string; hint?: string }> }) {
  const { state, hint } = await searchParams;
  const valid = validApp03LinkInput(state, hint);
  const here = valid ? `/integrations/app03/connect?${new URLSearchParams({ state, hint: hint! })}` : "/integrations/app03/connect";
  const access = await requirePage({ kind: "app", code: "APP03" }, here);
  return <main className="page"><section className="card">
    <h1>CONNECT｜APP03 と接続</h1>
    {valid ? <>
      <p>接続するアカウント：<strong>{access.display_name || access.email || "ログイン中のアカウント"}</strong></p>
      <p>このアカウントを、先ほど開いた APP03 MAKE IT REAL の自分のアカウントに接続します。</p>
      <p>管理者による ID の入力は不要です。接続後は APP03 で APP01・APP02 の記録を同期できます。</p>
      <p>人生設計や成長計画を渡すには、各アプリでの「APP03 に引き継ぐ」への同意が引き続き必要です。接続だけではデータの提供・認定は行いません。</p>
      <ConnectButton state={state} hint={hint!} />
    </> : <p>接続手続きが正しくありません。APP03 の「接続する」からやり直してください。</p>}
    <p><a href="/account">別のアカウントを確認する／接続せず戻る</a></p>
  </section></main>;
}
