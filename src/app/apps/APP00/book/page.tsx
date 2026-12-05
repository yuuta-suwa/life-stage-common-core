import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { A0 } from "@/features/app00/content";
import { loadProfile } from "@/features/app00/data";
import { buildBook, type Book, type BookChapter } from "@/features/app00/book";
import { Landscape } from "@/features/app00/landscape";
import { A0Pic } from "@/features/app00/cine";
import { chapterPhoto } from "@/features/app00/photos";
import { Flash } from "@/features/app00/record-tabs";
import { PrintButton } from "@/features/app00/print-button";
import { SubmitButton } from "@/components/submit-button";
import { revokeBookShare, saveBookVersion, shareBook } from "../actions";

type SP = { ch?: string; view?: string; a?: string; b?: string; ok?: string; error?: string };

function Chapter({ c }: { c: BookChapter }) {
  return (
    <article className="a0-book-page a0-chapter a0-ed" id={`ch-${c.no}`} key={c.no} data-testid="a0-book-chapter">
      <figure className="a0-ed-plate"><A0Pic photo={chapterPhoto(c.no)} sizes="(min-width: 1000px) 920px, 100vw" /><figcaption>CHAPTER {String(c.no).padStart(2, "0")}</figcaption></figure>
      <header className="a0-ed-head">
        <span className="a0-ed-no" aria-hidden="true">{String(c.no).padStart(2, "0")}</span>
        <div><p className="a0-eyebrow">CHAPTER {String(c.no).padStart(2, "0")}</p><h2>{c.en}</h2><p className="a0-ed-ja">{c.ja}</p></div>
      </header>
      {!c.complete ? <p className="a0-chip">未完成の章 ― 関係する QUEST を確定すると完成します</p> : null}
      {c.sections.length ? c.sections.map((s, i) => (
        <section key={i} className="a0-ed-sec"><h3>{s.title}</h3><p className="a0-pre a0-ed-text">{s.text}</p></section>
      )) : <p className="a0-muted">まだ内容がありません。推測で埋めることはしません。</p>}
    </article>
  );
}

/** S16 MY SELF DISCOVERY BOOK：表紙・目次・章別表示・PDF・版の履歴と比較・選んだ章の共有 */
export default async function BookPage({ searchParams }: { searchParams: Promise<SP> }) {
  const access = await requirePage({ kind: "app", code: "APP00" }, `${A0}/book`);
  const sp = await searchParams;
  const supabase = await createClient();
  const profile = await loadProfile(supabase);
  if (!profile?.onboarded_at) redirect(A0);
  const book = await buildBook(supabase);
  const done = book.chapters.filter((c) => c.complete).length;
  const ch = Number(sp.ch);
  const current = book.chapters.find((c) => c.no === ch);

  const tabs = (
    <div className="a0-row a0-noprint" style={{ marginBottom: 14 }}>
      <Link className={`a0-btn small ${!sp.view ? "navy" : "ghost"}`} href={`${A0}/book`}>本を読む</Link>
      <Link className={`a0-btn small ${sp.view === "all" ? "navy" : "ghost"}`} href={`${A0}/book?view=all`}>全章（PDF 用）</Link>
      <Link className={`a0-btn small ${sp.view === "history" ? "navy" : "ghost"}`} href={`${A0}/book?view=history`}>版の履歴</Link>
      <Link className={`a0-btn small ${sp.view === "share" ? "navy" : "ghost"}`} href={`${A0}/book?view=share`}>共有</Link>
    </div>
  );

  let body: React.ReactNode;
  if (sp.view === "all") {
    body = (
      <div className="a0-stack">
        <div className="a0-row a0-noprint"><PrintButton /><span className="a0-small a0-muted">印刷画面で「PDF に保存」を選ぶと、PDF として保存できます。</span></div>
        <Cover book={book} name={access.display_name ?? ""} />
        {book.chapters.map((c) => <Chapter key={c.no} c={c} />)}
      </div>
    );
  } else if (sp.view === "history") {
    const { data: versions } = await supabase.from("a0_book_versions").select("id, version, note, created_at, snapshot").order("version", { ascending: false });
    const vs = (versions ?? []) as { id: string; version: number; note: string; created_at: string; snapshot: Book }[];
    const A = vs.find((v) => String(v.version) === sp.a);
    const B = vs.find((v) => String(v.version) === sp.b);
    body = (
      <div className="a0-stack">
        <Flash ok={sp.ok} error={sp.error} okText="今の BOOK を新しい版として保存しました。" />
        <form action={saveBookVersion} className="a0-panel ivory a0-row">
          <input type="text" name="note" maxLength={200} placeholder="版のメモ（例：旅を終えた日）" style={{ flex: 1, minWidth: 200 }} />
          <SubmitButton className="a0-btn primary">今の内容を版として保存</SubmitButton>
        </form>
        <section className="a0-panel">
          <p className="a0-eyebrow">VERSIONS</p>
          {vs.length ? (
            <form method="get" className="a0-stack">
              <input type="hidden" name="view" value="history" />
              <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                {vs.map((v) => (
                  <li key={v.id} style={{ padding: "8px 0", borderBottom: "1px dashed #e4d7b9" }}>
                    <b className="a0-en">VERSION {v.version}</b> <span className="a0-small a0-muted">{new Date(v.created_at).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" })}</span> {v.note ? `｜${v.note}` : ""}
                  </li>
                ))}
              </ul>
              {vs.length > 1 ? (
                <div className="a0-row">
                  <label>比べる版 <select name="a" defaultValue={sp.a ?? String(vs[1].version)}>{vs.map((v) => <option key={v.version} value={v.version}>{v.version}</option>)}</select></label>
                  <label>と <select name="b" defaultValue={sp.b ?? String(vs[0].version)}>{vs.map((v) => <option key={v.version} value={v.version}>{v.version}</option>)}</select></label>
                  <button className="a0-btn small" type="submit">比較する</button>
                </div>
              ) : null}
            </form>
          ) : <p className="a0-muted">まだ保存した版はありません。</p>}
        </section>
        {A && B ? (
          <section className="a0-panel">
            <p className="a0-eyebrow">COMPARE ｜ VERSION {A.version} → {B.version}</p>
            {B.snapshot.chapters.map((c) => {
              const before = A.snapshot.chapters.find((x) => x.no === c.no);
              const t1 = JSON.stringify(before?.sections ?? []);
              const t2 = JSON.stringify(c.sections);
              if (t1 === t2) return null;
              return (
                <details key={c.no} open style={{ borderBottom: "1px dashed #e4d7b9", padding: "8px 0" }}>
                  <summary><b>CHAPTER {c.no} {c.en}</b>（変更あり）</summary>
                  <div className="a0-grid2">
                    <div><p className="a0-small a0-muted">VERSION {A.version}</p>{(before?.sections ?? []).map((s, i) => <p key={i} className="a0-pre a0-small"><b>{s.title}</b>{"\n"}{s.text}</p>)}</div>
                    <div><p className="a0-small a0-muted">VERSION {B.version}</p>{c.sections.map((s, i) => <p key={i} className="a0-pre a0-small"><b>{s.title}</b>{"\n"}{s.text}</p>)}</div>
                  </div>
                </details>
              );
            })}
          </section>
        ) : null}
      </div>
    );
  } else if (sp.view === "share") {
    const [{ data: targets }, { data: shares }] = await Promise.all([
      supabase.rpc("my_share_targets"),
      supabase.from("data_shares").select("id, grantee_id, scope, status, created_at").eq("app_code", "APP00").eq("owner_id", access.user_id!).order("created_at", { ascending: false }),
    ]);
    const tg = (targets ?? []) as { mentor_id: string; display_name: string; relation?: string }[];
    const REL: Record<string, string> = { mentor: "メンター", trainer: "トレーナー", leader: "リーダー" };
    body = (
      <div className="a0-stack">
        <Flash ok={sp.ok} error={sp.error} okText={sp.ok === "revoked" ? "共有を解除しました。" : "選んだ章を共有しました。"} />
        <section className="a0-panel ivory">
          <p className="a0-eyebrow">SHARE ｜ 本人が選んだ章だけ</p>
          <p className="a0-small a0-muted">共有できるのは、管理者が登録した担当メンターだけです。共有するのは「今の内容」の写しで、メンターがあなたの回答を書き換えることはありません。解除すると新しく見られなくなりますが、すでに相手が手元に控えた内容は取り消せません。</p>
          {tg.length ? (
            <form action={shareBook} className="a0-stack">
              <div className="a0-field"><label htmlFor="grantee">共有する相手</label>
                <select id="grantee" name="grantee" required>{tg.map((t) => <option key={t.mentor_id} value={t.mentor_id}>{t.display_name || "担当者"}{t.relation ? `（${REL[t.relation] ?? t.relation}）` : ""}</option>)}</select></div>
              <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                <legend className="a0-label">共有する章（初期状態は未選択）</legend>
                <div className="a0-grid2">
                  {book.chapters.map((c) => <label key={c.no} className="a0-row" style={{ gap: 8 }}><input type="checkbox" name="chapter" value={c.no} style={{ width: 20, height: 20 }} disabled={!c.sections.length} /> {c.no}. {c.en}{c.sections.length ? "" : "（内容なし）"}</label>)}
                </div>
              </fieldset>
              <SubmitButton className="a0-btn primary" confirm="選んだ章を、選んだ相手に共有します。よろしいですか？">選んだ章を共有する</SubmitButton>
            </form>
          ) : <p className="a0-muted">共有できる担当メンターがまだいません（管理者が担当を登録すると共有できます）。</p>}
        </section>
        <section className="a0-panel">
          <p className="a0-eyebrow">SHARED</p>
          {(shares ?? []).length ? (shares ?? []).map((s) => {
            const sc = s.scope as { chapters?: { no: number; en: string }[] };
            const who = tg.find((t) => t.mentor_id === s.grantee_id);
            return (
              <div key={s.id} className="a0-row" style={{ justifyContent: "space-between", borderBottom: "1px dashed #e4d7b9", padding: "8px 0" }}>
                <span className="a0-small">{who?.display_name || "担当者"}｜{(sc.chapters ?? []).map((c) => c.no).join("・")}章｜{s.status === "active" ? "共有中" : "解除済み"}</span>
                {s.status === "active" ? <form action={revokeBookShare}><input type="hidden" name="id" value={s.id} /><SubmitButton className="a0-btn small ghost">解除</SubmitButton></form> : null}
              </div>
            );
          }) : <p className="a0-muted a0-small">共有はまだありません。</p>}
        </section>
      </div>
    );
  } else if (current) {
    const prev = current.no > 1 ? current.no - 1 : null;
    const next = current.no < 20 ? current.no + 1 : null;
    body = (
      <div className="a0-stack">
        <Chapter c={current} />
        <div className="a0-actions">
          {prev ? <Link className="a0-btn ghost" href={`${A0}/book?ch=${prev}`}>← {prev}章</Link> : <Link className="a0-btn ghost" href={`${A0}/book`}>表紙・目次</Link>}
          <Link className="a0-btn small ghost" href={`${A0}/book`}>目次</Link>
          {next ? <Link className="a0-btn primary" href={`${A0}/book?ch=${next}`}>{next}章 →</Link> : <Link className="a0-btn primary" href={`${A0}/next`}>NEXT JOURNEY へ</Link>}
        </div>
      </div>
    );
  } else {
    body = (
      <div className="a0-stack">
        <Cover book={book} name={access.display_name ?? ""} />
        <section className="a0-panel ivory">
          <p className="a0-eyebrow">CONTENTS ｜ {done} / 20 章 完成</p>
          <ol className="a0-toc">
            {book.chapters.map((c) => (
              <li key={c.no}><Link href={`${A0}/book?ch=${c.no}`}><span>{String(c.no).padStart(2, "0")}</span><span style={{ width: "auto", fontFamily: "var(--a0-en)", color: "var(--a0-navy)" }}>{c.en}</span>{c.complete ? " ✦" : <small className="a0-muted">　未完成</small>}</Link></li>
            ))}
          </ol>
        </section>
      </div>
    );
  }

  return (
    <>
      <Landscape scene="book" />
      <main className="a0-main">
        <p className="a0-eyebrow a0-noprint">MY SELF DISCOVERY BOOK</p>
        <h1 className="a0-title a0-noprint">私の人生の本</h1>
        {tabs}
        {body}
      </main>
    </>
  );
}

function Cover({ book, name }: { book: Book; name: string }) {
  return (
    <div className="a0-bookstage">
      <div className="a0-bookcover a0-leather" data-testid="a0-bookcover">
        <span className="a0-foil-frame" aria-hidden="true" />
        <p className="a0-foil a0-foil-sm">LIFE STAGE ｜ APP00</p>
        <span className="a0-foil-rule" aria-hidden="true" />
        <p className="a0-foil a0-foil-title">MY SELF<br />DISCOVERY<br />BOOK</p>
        <span className="a0-foil-rule" aria-hidden="true" />
        <p className="a0-foil a0-foil-name">{name || book.owner_name}</p>
        <p className="a0-foil a0-foil-sm">{book.completed_at ? `完成日 ${new Date(book.completed_at).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" })}` : "旅の途中"}</p>
      </div>
    </div>
  );
}
