import Link from "next/link";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { Flash, PageHeader } from "@/components/ui";
import { STAGE_LABEL, STATUS_LABEL, SV_BASE, kindLabel, type SvLog } from "@/features/self-value/content";

type SP = { view?: string; q?: string; stage?: string; from?: string; to?: string; ok?: string; error?: string };
const isDate = (v?: string) => Boolean(v && /^\d{4}-\d{2}-\d{2}$/.test(v));

/** 恩感ログ一覧：進行中／完了／すべて、検索、期間・段階で絞り込み（仕様 §05） */
export default async function SvLogs({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePage({ kind: "app", code: "SELF_VALUE" }, `${SV_BASE}/logs`);
  const sp = await searchParams;
  const view = sp.view === "completed" || sp.view === "all" ? sp.view : "open";
  const supabase = await createClient();
  let q = supabase.from("sv_logs")
    .select("id, counterpart, kind, content, recognized_on, stage, status, next_meet_on, completed_on, commit_due")
    .order("recognized_on", { ascending: false }).order("created_at", { ascending: false }).limit(200);
  if (view === "open") q = q.in("status", ["active", "on_hold"]);
  if (view === "completed") q = q.eq("status", "completed");
  if (sp.stage && /^[0-3]$/.test(sp.stage)) q = q.eq("stage", Number(sp.stage));
  if (isDate(sp.from)) q = q.gte("recognized_on", sp.from!);
  if (isDate(sp.to)) q = q.lte("recognized_on", sp.to!);
  const { data } = await q;
  const keyword = (sp.q ?? "").trim().toLowerCase().slice(0, 50);
  const rows = ((data ?? []) as Pick<SvLog, "id" | "counterpart" | "kind" | "content" | "recognized_on" | "stage" | "status" | "next_meet_on" | "completed_on" | "commit_due">[])
    .filter((r) => !keyword || `${r.counterpart} ${r.content}`.toLowerCase().includes(keyword));
  const tab = (v: string, label: string) => (
    <Link className={`btn small ${view === v ? "" : "ghost"}`} href={`${SV_BASE}/logs?view=${v}`} aria-current={view === v ? "page" : undefined}>{label}</Link>
  );

  return (
    <>
      <PageHeader en="GRATITUDE LOGS" ja="恩感ログ" desc="気づいた恩と、三の礼の進み具合の一覧です。本人だけが見られます。">
        <Link className="btn gold" href={`${SV_BASE}/logs/new`}>＋ 新規登録</Link>
      </PageHeader>
      <Flash ok={sp.ok} error={sp.error} />
      <div className="toolbar">{tab("open", "進行中")}{tab("completed", "完了")}{tab("all", "すべて")}</div>
      <form method="get" className="card sv-filter">
        <input type="hidden" name="view" value={view} />
        <div className="row">
          <div className="field"><label htmlFor="q">相手・内容で検索</label><input id="q" name="q" defaultValue={sp.q ?? ""} maxLength={50} /></div>
          <div className="field"><label htmlFor="stage">段階</label>
            <select id="stage" name="stage" defaultValue={sp.stage ?? ""}>
              <option value="">すべて</option>
              {STAGE_LABEL.map((l, i) => <option key={i} value={i}>{l}</option>)}
            </select></div>
          <div className="field"><label htmlFor="from">認識日（から）</label><input id="from" name="from" type="date" defaultValue={sp.from ?? ""} /></div>
          <div className="field"><label htmlFor="to">認識日（まで）</label><input id="to" name="to" type="date" defaultValue={sp.to ?? ""} /></div>
        </div>
        <button className="btn small" type="submit">絞り込む</button>
      </form>

      {rows.length ? (
        <ul className="sv-list">
          {rows.map((r) => (
            <li key={r.id} className="card">
              <Link href={`${SV_BASE}/logs/${r.id}`} className="sv-list-link">
                <div className="sv-steps" aria-label={STAGE_LABEL[r.stage]}>
                  {[1, 2, 3].map((n) => <span key={n} className={r.stage >= n ? "done" : ""}>{["", "一", "二", "三"][n]}</span>)}
                </div>
                <div className="sv-list-body">
                  <b>{r.counterpart}さん</b> <span className="badge">{STATUS_LABEL[r.status]}</span> <span className="small muted">{kindLabel(r.kind)}</span>
                  <div className="small sv-clamp">{r.content}</div>
                  <div className="small muted">
                    認識日 {r.recognized_on}
                    {r.completed_on ? `／完了 ${r.completed_on}` : ""}
                    {r.next_meet_on && r.status !== "completed" ? `／次に会う予定 ${r.next_meet_on}` : ""}
                    {r.commit_due && r.status !== "completed" ? `／コミット期限 ${r.commit_due}` : ""}
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="card"><p>該当する恩感ログはありません。</p><Link className="btn gold" href={`${SV_BASE}/logs/new`}>＋ 恩に気づいたら記録する</Link></div>
      )}
    </>
  );
}
