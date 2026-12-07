import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { BOOK_ITEMS } from "@/features/app01/book-items";
import { loadBookWorks } from "@/features/app01/book-works";
import { hasApp01Consent, loadBlueprintState, loadLatestConfirmed } from "@/features/app01/data";
import { Pic } from "@/features/app01/v3";
import { HOME_PHOTO, STAGE_PHOTOS, type Photo } from "@/features/app01/photos";

/** BOOK｜成果物の一覧。確定した回答から作る（再入力なし）。未承認の成果物は「未作成」と明示する */
export default async function BookPage() {
  const access = await requirePage({ kind: "app", code: "APP01" }, "/apps/APP01/book");
  const supabase = await createClient();
  if (!(await hasApp01Consent(supabase))) redirect("/apps/APP01");
  const [latest, bp, works] = await Promise.all([loadLatestConfirmed(supabase), loadBlueprintState(supabase), loadBookWorks(supabase)]);
  const ready: Record<string, boolean> = {
    discovery: Object.keys(latest).length > 0, vision: Boolean(latest[3]), budget: Boolean(latest[2]), story: Boolean(latest[9]),
    blueprint: Boolean(bp.snapshot), message: Boolean(bp.snapshot),
    statement: works.statement?.version ? true : false, principles: works.principles?.version ? true : false, presentation: Boolean(bp.snapshot),
  };
  /** 各成果物の表紙写真（象徴的な演出。本人の画像・回答ではない） */
  const COVER: Record<string, Photo> = {
    discovery: STAGE_PHOTOS[1], vision: STAGE_PHOTOS[3], budget: STAGE_PHOTOS[2], story: STAGE_PHOTOS[10], blueprint: STAGE_PHOTOS[9],
    message: HOME_PHOTO, statement: STAGE_PHOTOS[4], principles: STAGE_PHOTOS[7], presentation: STAGE_PHOTOS[8],
  };
  const name = access.display_name ?? "";
  return (
    <>
      <section className="a1-lbook" data-testid="a1-lifebook">
        <div className="a1-lbook-cover" aria-hidden="true">
          <span className="frame" />
          <span className="foil sm">LIFE STAGE ｜ APP01</span>
          <span className="rule" />
          <span className="foil title">MY<br />LIFE<br />BOOK</span>
          <span className="rule" />
          <span className="foil nm">{name}</span>
        </div>
        <div className="a1-lbook-copy">
          <p className="ls-eyebrow">MY LIFE BOOK｜成果物</p>
          <h1>THE STORY OF MY FUTURE</h1>
          <p>確定した回答から自動でまとめます。成果物ごとに入力し直す必要はありません。未確定の内容は作りません。</p>
        </div>
      </section>
      <div className="a1-book-grid a1-shelf">
        {BOOK_ITEMS.map((b) => {
          const pending = b.status === "pending";
          const body = (
            <>
              <div className="cover"><Pic photo={COVER[b.key] ?? HOME_PHOTO} sizes="(min-width: 900px) 360px, 92vw" className="ph" /><span className="spine" aria-hidden="true" /><b>{b.en}</b></div>
              <div className="body">
                <span className="ls-serif" style={{ fontSize: 17 }}>{b.ja}</span>
                <span className="ls-small ls-sub">{b.note}｜元にする回答：{b.source}</span>
                <span className={`ls-pill ${pending ? "none" : ready[b.key] ? "done" : "doing"}`}>{pending ? "近日公開" : ready[b.key] ? "表示できます" : b.key === "statement" || b.key === "principles" ? "書いてみる" : "確定後に作成"}</span>
              </div>
            </>
          );
          return pending ? <div key={b.key} className="a1-art" aria-disabled="true" style={{ opacity: 0.75 }}>{body}</div> : <Link key={b.key} className="a1-art" href={b.href}>{body}</Link>;
        })}
      </div>
    </>
  );
}
