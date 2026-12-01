import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { Landscape } from "@/features/app00/landscape";
import { A0 } from "@/features/app00/content";

type Scope = { owner_name?: string; chapters?: { no: number; en: string; ja: string; sections: { title: string; text: string }[] }[] };

/**
 * 担当メンターの閲覧画面：本人が選んで共有した BOOK の章だけを読める（閲覧のみ・編集不可）。
 * RLS により、有効な担当関係があり、解除・期限切れでない共有だけが返る。APP00 の利用権限は不要。
 */
export default async function ReceivedPage() {
  const access = await requirePage({ kind: "active" }, `${A0}/received`);
  const supabase = await createClient();
  const { data: shares } = await supabase
    .from("data_shares")
    .select("id, scope, created_at")
    .eq("grantee_id", access.user_id!)
    .eq("app_code", "APP00")
    .eq("status", "active")
    .order("created_at", { ascending: false });
  return (
    <>
      <Landscape scene="book" />
      <div className="a0-veil" />
      <main className="a0-main narrow">
        <p className="a0-eyebrow">RECEIVED</p>
        <h1 className="a0-title">共有された BOOK</h1>
        <p className="a0-muted">本人が選んだ章だけが表示されます。閲覧のみで、本人の内容を編集することはできません。</p>
        {!(shares ?? []).length ? <p className="a0-panel a0-muted">現在閲覧できる共有はありません。解除された共有や担当外の共有は表示されません。</p> : null}
        {(shares ?? []).map((s) => {
          const sc = (s.scope ?? {}) as Scope;
          return (
            <section key={s.id} className="a0-panel" style={{ marginTop: 14 }}>
              <p className="a0-eyebrow">{sc.owner_name || "利用者"} さんの BOOK ｜ {new Date(s.created_at).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" })} 共有</p>
              {(sc.chapters ?? []).map((c) => (
                <article key={c.no} className="a0-book-page" style={{ marginTop: 10 }}>
                  <p className="a0-eyebrow">CHAPTER {String(c.no).padStart(2, "0")}</p>
                  <h2>{c.en}</h2>
                  <p className="a0-muted a0-small" style={{ margin: "2px 0 8px" }}>{c.ja}</p>
                  {c.sections.map((x, i) => <section key={i}><h3>{x.title}</h3><p className="a0-pre" style={{ margin: 0, fontFamily: "var(--a0-serif)", lineHeight: 1.9 }}>{x.text}</p></section>)}
                </article>
              ))}
            </section>
          );
        })}
      </main>
    </>
  );
}
