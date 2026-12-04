import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { A0, READY_ITEMS } from "@/features/app00/content";
import { loadProfile, loadQuests } from "@/features/app00/data";
import { Landscape } from "@/features/app00/landscape";
import { Flash } from "@/features/app00/record-tabs";
import { SubmitButton } from "@/components/submit-button";
import { handoffToApp01 } from "../actions";

/**
 * S19 NEXT JOURNEY：APP01 へ進む準備（READY 12項目）と、本人の同意による引き継ぎ。
 * APP01 の権限は自動付与しない。APP01 の入力は上書きしない（APP01 では参照用として表示される）。
 */
export default async function NextPage({ searchParams }: { searchParams: Promise<{ handoff?: string; error?: string }> }) {
  const access = await requirePage({ kind: "app", code: "APP00" }, `${A0}/next`);
  const sp = await searchParams;
  const supabase = await createClient();
  const profile = await loadProfile(supabase);
  if (!profile?.onboarded_at) redirect(A0);
  const quests = await loadQuests(supabase);
  const hasApp01 = access.apps.some((a) => a.code === "APP01" && a.granted);
  const finished = Boolean(quests.get(15)?.confirmed_at);
  const ready = READY_ITEMS.map((r) => ({ ...r, ok: r.quests.every((n) => quests.get(n)?.confirmed_at) }));
  const { data: sent } = await supabase.from("app_snapshots").select("id, created_at").eq("app_code", "APP00").eq("snapshot_type", "self_discovery").order("created_at", { ascending: false }).limit(1);
  const lastSent = (sent ?? [])[0];

  return (
    <>
      <Landscape scene="summit" />
      <div className="a0-veil" />
      <main className="a0-main narrow">
        <p className="a0-eyebrow">NEXT JOURNEY</p>
        <h1 className="a0-title">次の旅へ ― APP01 THE FINAL DISCOVERY</h1>
        <p className="a0-muted">APP00 で見つけた「自分」をもとに、APP01 で人生の設計図を描いていきます。</p>
        {sp.handoff === "ok" ? <p className="a0-notice ok" role="status">APP01 に引き継ぎました。APP01 では参照用として表示され、APP01 の回答は上書きされません。</p> : null}
        {sp.handoff === "failed" ? <p className="a0-notice error" role="alert">引き継ぎを完了できませんでした。APP01 の利用権限があるか確認してください。APP00 のデータは失われていません。</p> : null}
        <Flash error={sp.error} />

        <section className="a0-panel" style={{ marginTop: 14 }} data-testid="a0-ready">
          <p className="a0-eyebrow">READY ｜ {ready.filter((r) => r.ok).length} / 12</p>
          <ul style={{ listStyle: "none", padding: 0, margin: 0 }} className="a0-grid2">
            {ready.map((r) => (
              <li key={r.label} className="a0-row" style={{ gap: 8, padding: "6px 0" }}>
                <span className={`a0-chip ${r.ok ? "gold" : ""}`} aria-hidden="true">{r.ok ? "✦" : "・"}</span>
                <span className="a0-small">{r.label}</span>
              </li>
            ))}
          </ul>
          <p className="a0-small a0-muted" style={{ marginBottom: 0 }}>未完了があっても、次へ進むことは止めません。気になる項目は BOOK や QUEST で見直せます。</p>
        </section>

        <section className="a0-panel ivory" style={{ marginTop: 14 }}>
          <p className="a0-eyebrow">HANDOFF ｜ APP01 への引き継ぎ</p>
          {!finished ? (
            <p className="a0-muted">QUEST 15 を確定すると、APP01 へ引き継げるようになります。</p>
          ) : !hasApp01 ? (
            <p className="a0-muted">APP01 の利用権限がまだありません。権限は自動では付与されません。管理者に APP01 の利用開始を依頼してください（APP00 の内容は、そのまま保存されています）。</p>
          ) : (
            <form action={handoffToApp01} className="a0-stack">
              <p className="a0-small" style={{ margin: 0 }}>引き継ぐもの：現在地・人生年表の要約・勝利の記録・基本的欲求・価値観・人間性・ROOTS・ROMAN・人生の条件・LEGACY・自己発見の言葉（確定した版のみ）。</p>
              <p className="a0-small a0-muted" style={{ margin: 0 }}>引き継いだ内容は APP01 で「APP00 からの参照」として表示されます。APP01 のあなたの回答を自動で書き換えることはありません。</p>
              {lastSent ? <p className="a0-small a0-muted" style={{ margin: 0 }}>前回の引き継ぎ：{new Date(lastSent.created_at).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" })}（もう一度引き継ぐと、最新の内容が追加されます）</p> : null}
              <label className="a0-row" style={{ gap: 10 }}><input type="checkbox" name="consent" required style={{ width: 22, height: 22 }} /> 上の内容を APP01 に引き継ぐことに同意します</label>
              <SubmitButton className="a0-btn primary big">APP01 に引き継ぐ</SubmitButton>
            </form>
          )}
        </section>
        <section className="a0-next-journey" aria-labelledby="a0-nj" data-testid="a0-next-journey">
          <p className="a0-eyebrow">NEXT JOURNEY</p>
          <h2 id="a0-nj" className="a0-title-en">APP01｜THE FINAL DISCOVERY</h2>
          <p style={{ fontFamily: "var(--a0-serif)", fontSize: 18, margin: "6px 0 14px" }}>自分を知る旅から、自分が望む人生を描く旅へ。</p>
          <div className="a0-row">
            <Link className="a0-btn" href={`${A0}/book`}>MY SELF DISCOVERY BOOKを見る</Link>
            {hasApp01
              ? <Link className="a0-btn gold" href="/apps/APP01" data-testid="a0-start-app01">APP01を始める →</Link>
              : <span className="a0-small">APP01 は利用開始の手続き後に始められます（管理者にご確認ください）</span>}
            <Link className="a0-btn" href={A0}>HOMEへ戻る</Link>
          </div>
          <p className="a0-small" style={{ margin: "12px 0 0" }}>APP01 への移行はあなたの選択です。上の「APP01 に引き継ぐ」を行わなくても APP01 は始められます。引き継いだ内容が APP01 の回答を上書きすることはありません。</p>
        </section>
      </main>
    </>
  );
}
