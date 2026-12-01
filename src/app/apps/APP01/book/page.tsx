import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { BOOK_ITEMS } from "@/features/app01/book-items";
import { hasApp01Consent, loadBlueprintState, loadLatestConfirmed } from "@/features/app01/data";
import { AppArt } from "@/features/program/app-art";

/** BOOK｜成果物の一覧。確定した回答から作る（再入力なし）。未承認の成果物は「未作成」と明示する */
export default async function BookPage() {
  await requirePage({ kind: "app", code: "APP01" }, "/apps/APP01/book");
  const supabase = await createClient();
  if (!(await hasApp01Consent(supabase))) redirect("/apps/APP01");
  const [latest, bp] = await Promise.all([loadLatestConfirmed(supabase), loadBlueprintState(supabase)]);
  const ready: Record<string, boolean> = {
    discovery: Object.keys(latest).length > 0, vision: Boolean(latest[3]), budget: Boolean(latest[2]), story: Boolean(latest[9]),
    blueprint: Boolean(bp.snapshot), message: Boolean(bp.snapshot),
  };
  const art = (k: string) => (k === "vision" || k === "story" ? "sunrise" : k === "budget" ? "road" : k === "blueprint" || k === "message" ? "summit" : "tree") as "sunrise" | "road" | "summit" | "tree";
  return (
    <>
      <div className="a1-head">
        <p className="ls-eyebrow">BOOK</p>
        <h1>成果物</h1>
        <p>確定した回答から自動でまとめます。成果物ごとに入力し直す必要はありません。未確定の内容は作りません。</p>
      </div>
      <div className="a1-book-grid">
        {BOOK_ITEMS.map((b) => {
          const pending = b.status === "pending";
          const body = (
            <>
              <div className="cover"><AppArt kind={art(b.key)} className="" /><b style={{ position: "absolute" }}>{b.en}</b></div>
              <div className="body">
                <span className="ls-serif" style={{ fontSize: 17 }}>{b.ja}</span>
                <span className="ls-small ls-sub">{b.note}｜元にする回答：{b.source}</span>
                <span className={`ls-pill ${pending ? "none" : ready[b.key] ? "done" : "doing"}`}>{pending ? "未作成（承認待ち）" : ready[b.key] ? "表示できます" : "確定後に作成"}</span>
              </div>
            </>
          );
          return pending ? <div key={b.key} className="a1-art" aria-disabled="true" style={{ opacity: 0.75 }}>{body}</div> : <Link key={b.key} className="a1-art" href={b.href}>{body}</Link>;
        })}
      </div>
    </>
  );
}
