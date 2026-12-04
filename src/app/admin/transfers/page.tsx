import Link from "next/link";
import { requirePage } from "@/lib/access";
import { isSuperAdmin } from "@/lib/access-policy";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, StatusBadge, formatDateTime } from "@/components/ui";

/** 連携転送の状態（転送内容＝個人データは表示しない。状態・エラーのみ） */
export default async function TransfersPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const access = await requirePage({ kind: "admin" }, "/admin/transfers");
  const sp = await searchParams;
  const supabase = await createClient();
  let q = supabase
    .from("data_transfers")
    .select("id, user_id, source_app, target_app, schema_version, status, attempt_count, last_error, source_superseded_at, created_at, completed_at")
    .order("created_at", { ascending: false })
    .limit(200);
  if (sp.status === "failed" || sp.status === "succeeded") q = q.eq("status", sp.status);
  const { data: rows } = await q;
  const ids = [...new Set((rows ?? []).map((r) => r.user_id))];
  const { data: profiles } = ids.length ? await supabase.from("profiles").select("id, email").in("id", ids) : { data: [] };
  const email = new Map((profiles ?? []).map((p) => [p.id, p.email]));
  // APP03 は外部サイトで、共通基盤のデータを連携トークンで取りに来る。トークンが無いと「引き継ぎ成功」でも APP03 には届かない
  const toApp03 = (rows ?? []).some((r) => r.target_app === "APP03");
  const superAdmin = isSuperAdmin(access);
  const { data: tokens } = superAdmin ? await supabase.rpc("admin_list_integration_tokens") : { data: null };
  const tokenRows = (tokens ?? []) as { revoked_at: string | null; last_used_at: string | null }[];
  const active = tokenRows.filter((t) => !t.revoked_at);
  const everUsed = active.some((t) => t.last_used_at);

  return (
    <>
      <PageHeader en="TRANSFERS" ja="連携状況" desc="APP01→APP02、APP02→APP03 の引き継ぎ状況です。内容（個人データ）は表示しません。失敗した転送は本人が再試行できます。" />
      {superAdmin && !active.length ? (
        <div className="notice warn">
          <b>APP03 連携トークンが未発行（または失効）です。</b>この状態では、APP01・APP02 からの引き継ぎが「成功」になっていても、APP03（外部サイト）はデータを読み込めません。
          <Link href="/admin/settings">設定 → 外部アプリ連携</Link>でトークンを発行し、APP03 サイトの設定と「外部アカウントの本人照合」を済ませてください。
        </div>
      ) : superAdmin && toApp03 && !everUsed ? (
        <div className="notice info">APP03 連携トークンはありますが、APP03 からまだ一度も読み込まれていません。APP03 サイトの設定（3 つの値）と「外部アカウントの本人照合」を確認してください。</div>
      ) : !superAdmin && toApp03 ? (
        <div className="notice info">APP03 は外部サイトのため、APP03 側の連携設定（Super Admin が行う連携トークンと本人照合）が済んでいないと、ここで「成功」でも APP03 には表示されません。</div>
      ) : null}
      <div className="row" style={{ marginBottom: 10 }}>
        {[["", "すべて"], ["failed", "失敗"], ["succeeded", "成功"]].map(([k, l]) => (
          <a key={k} className={`btn small ${(sp.status ?? "") === k ? "" : "ghost"}`} href={k ? `?status=${k}` : "?"}>{l}</a>
        ))}
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>利用者</th><th>経路</th><th>版</th><th>状態</th><th>試行</th><th>エラー</th><th>要再確認</th><th>作成</th></tr></thead>
          <tbody>
            {(rows ?? []).map((r) => (
              <tr key={r.id}>
                <td className="small">{email.get(r.user_id) ?? r.user_id.slice(0, 8)}</td>
                <td>{r.source_app} → {r.target_app}</td>
                <td>{r.schema_version}</td>
                <td><StatusBadge status={r.status} /></td>
                <td>{r.attempt_count}</td>
                <td className="mono small">{r.last_error ?? "—"}</td>
                <td>{r.source_superseded_at ? <span className="badge warn">元データ更新</span> : "—"}</td>
                <td className="small">{formatDateTime(r.created_at)}</td>
              </tr>
            ))}
            {!(rows ?? []).length ? <tr><td colSpan={8} className="muted">転送はまだありません。</td></tr> : null}
          </tbody>
        </table>
      </div>
      <p className="small muted" style={{ marginTop: 10 }}>
        ※ 「成功」は、共通基盤で引き継ぎ先が読める状態になったことを示します。APP02 は共通基盤内で直接受け取ります。APP03（外部サイト）は、APP03 側が連携トークンで読み込んだ時点で表示されます。
      </p>
    </>
  );
}
