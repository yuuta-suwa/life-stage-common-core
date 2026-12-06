import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { Flash } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { COPY, FINAL_MESSAGE } from "@/features/app01/copy";
import { loadApp03Transfer, loadBlueprintState, loadStageRows } from "@/features/app01/data";
import { isBlueprintStale, stageStates } from "@/features/app01/logic";
import { handoffToApp02, handoffToApp03, retryHandoff, retryHandoffApp03 } from "../actions";
import { ClearFx } from "@/features/app01/clear-fx";
import { xp } from "@/features/app01/logic";

/** 承認済み最終メッセージ（仕様 §9・変更禁止）と APP02 への引き継ぎ（§10） */
export default async function FinalPage({ searchParams }: { searchParams: Promise<{ error?: string; transfer?: string; transfer3?: string; celebrate?: string }> }) {
  const access = await requirePage({ kind: "app", code: "APP01" }, "/apps/APP01/final");
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ snapshot, transfer }, rows] = await Promise.all([loadBlueprintState(supabase), loadStageRows(supabase)]);
  if (!snapshot) redirect("/apps/APP01/discovery");
  const stale = isBlueprintStale(stageStates(rows), true);
  const transfer3 = await loadApp03Transfer(supabase, snapshot.id);
  // HOME の APP02 は DISCOVERY（D-116）。旧 APP02「成長戦略」への引き継ぎ欄は旧 APP02 の利用者向けに残す
  const hasApp02 = access.apps.some((a) => a.code === "APP02_DISCOVERY" && a.granted);
  const hasLegacyApp02 = access.apps.some((a) => a.code === "APP02" && a.granted);
  // DISCOVERY を開始済みか（本人の回答が 1 件でもあれば「続ける」）
  const app02Started = hasApp02
    ? Boolean((await supabase.from("discovery_answers").select("item_key").limit(1)).data?.length)
    : false;

  return (
    <>
      {sp.celebrate === "1" ? <ClearFx stage={10} final xp={xp(rows).xp} message="自分の人生の目的地が、明確になりました。" /> : null}
      <article className="final-message">
        {FINAL_MESSAGE.map((para, i) => (
          <p key={i} className={i < 2 ? "final-head" : i === FINAL_MESSAGE.length - 1 ? "final-next" : undefined}>
            {para.map((line, j) => (<span key={j}>{line}<br /></span>))}
          </p>
        ))}
      </article>

      {/* Ver.2.0：承認済みの最終メッセージ（上）は変更せず、APP02 への案内を追加する。移行は本人の選択 */}
      <section className="v2-next no-print" aria-labelledby="a1-next-stage" data-testid="a1-next-stage">
        <p className="v2-eyebrow">NEXT STAGE｜APP02</p>
        <h2 id="a1-next-stage">DISCOVERY</h2>
        <p>人生を描くことから、人生を実現するために必要な力の発見へ。</p>
        <p>あなたが描いた人生を実現するために、どのような力が必要で、どの力を身につけたいのか。</p>
        <p>次のクエストで、あなた自身の可能性を発見していきましょう。</p>
        <div className="v2-actions">
          {hasApp02
            ? <Link className="ls-btn gold" href="/apps/APP02_DISCOVERY" data-testid="a1-start-app02">{app02Started ? "APP02を続ける" : "APP02を始める"} →</Link>
            : <span className="v2-pill warn" data-testid="a1-app02-denied">APP02 の利用権限がまだ付与されていません。管理者にお問い合わせください。</span>}
          <Link className="ls-btn ghost" href="/apps/APP01">APP01ホームへ戻る</Link>
        </div>
        <p className="ls-small" style={{ marginTop: 10, color: "#cfdcef" }}>APP02 へ進まなくても、APP01 の修了状態はそのまま保持されます。APP02（DISCOVERY）は、APP01 で確定した内容を本人の画面で自動的に引き継ぎます（APP01 のデータは変更しません）。</p>
      </section>

      {hasLegacyApp02 ? <div className="card no-print">
        <h2 className="section-title">以前の APP02<span>｜SELF-REALIZATION ENGINE（成長戦略）への引き継ぎ</span></h2>
        <Flash error={sp.error} />
        {stale ? (
          <div className="notice warn">
            {COPY.blueprintStale} 再完成するまで、APP02 への引き継ぎは行えません。
            <div style={{ marginTop: 8 }}><Link className="btn small gold" href="/apps/APP01/level/10">LEVEL10 で再確認する</Link></div>
          </div>
        ) : transfer?.status === "succeeded" ? (
          <>
            <div className="notice ok">あなたの人生設計（確定版）を APP02 に引き継ぎました。<span className="en">Handed over to APP02.</span></div>
            {hasApp02 ? <Link className="btn gold" href="/apps/APP02">{COPY.app02Cta}</Link>
              : <p className="small muted">APP02 の利用権限が付与されると、APP02 から引き継いだ内容を利用できます。</p>}
          </>
        ) : transfer?.status === "failed" ? (
          <>
            <div className="notice warn">
              {COPY.app02Failed}
              {transfer.last_error === "TARGET_APP_ACCESS_DENIED" ? "（APP02 の利用権限がまだ付与されていません。管理者にご確認ください）" : ""}
            </div>
            <form action={retryHandoff}>
              <input type="hidden" name="transfer_id" value={transfer.id} />
              <SubmitButton className="btn gold">{COPY.app02Retry}</SubmitButton>
            </form>
          </>
        ) : (
          <form action={handoffToApp02}>
            <p>APP02 では、あなたの最新の確定版の人生設計だけを、学習計画の土台として使います。APP01 の内容が書き換えられることはありません。</p>
            <label className="check"><input type="checkbox" name="consent" required /> 人生設計（確定版）を APP02 に引き継ぐことに同意します</label>
            <div style={{ marginTop: 12 }}><SubmitButton className="btn gold">{COPY.app02Cta}</SubmitButton></div>
          </form>
        )}
        <p className="small muted">人生設計を編集して再度完成させた場合は、新しい版をもう一度引き継ぎます。</p>
      </div> : null}
      <div className="card no-print" id="app03">
        <h2 className="section-title">APP03<span>｜MAKE IT REAL に渡す（任意）</span></h2>
        {stale ? (
          <div className="notice warn">{COPY.blueprintStale} 再完成するまで、APP03 には渡せません。</div>
        ) : transfer3?.status === "succeeded" ? (
          <div className="notice ok">人生設計（確定版）を、APP03 で読み込める状態にしました。APP03 の「APP01：理想を参照」を押すと、APP03 で表示されます。<span className="en">Ready for APP03.</span><br /><span className="small">APP03 に表示されないときは、管理者に「APP03 連携の設定（連携トークンと本人照合）」が済んでいるか確認してもらってください。</span></div>
        ) : transfer3?.status === "failed" ? (
          <>
            <div className="notice warn">
              人生設計は保存されています。APP03 への受け渡しを再試行してください。
              {transfer3.last_error === "TARGET_APP_ACCESS_DENIED" ? "（APP03 の利用権限がまだ付与されていません。管理者にご確認ください）" : ""}
            </div>
            <form action={retryHandoffApp03}>
              <input type="hidden" name="transfer_id" value={transfer3.id} />
              <SubmitButton className="btn">受け渡しを再試行する</SubmitButton>
            </form>
          </>
        ) : (
          <form action={handoffToApp03}>
            <p>APP03（実践・実績・認定のアプリ）で、あなたの理想を見ながら実践できるように、人生設計の一部を渡します。</p>
            <ul className="small">
              <li><b>渡す内容</b>：人生の目的、優先したい願望、目標と期限、優先して身につけたい力、最初の行動と開始日</li>
              <li><b>渡さない内容</b>：未来家計簿・資産、現実とのギャップ（お金・人間関係など）の詳細、ビジョンボードの画像</li>
              <li>APP03 では参照用として表示され、認定にはなりません。APP01 の内容が書き換えられることはありません。</li>
            </ul>
            <label className="check"><input type="checkbox" name="consent_app03" required /> 上記の内容を APP03 に渡すことに同意します</label>
            <div style={{ marginTop: 12 }}><SubmitButton className="btn">APP03 に渡す</SubmitButton></div>
          </form>
        )}
      </div>
      <div className="row no-print"><Link className="btn ghost" href="/apps/APP01/discovery">MY LIFE DISCOVERY へ戻る</Link></div>
    </>
  );
}
