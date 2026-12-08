import Link from "next/link";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { Flash, formatDateTime } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { PrintButton } from "@/components/copy-button";
import { loadBooks, loadOutline, loadProgress, loadVisionUrls } from "@/features/discovery/data";
import { BASE, displayLevel } from "@/features/discovery/progress";
import { bookCells, bookChapters, bookMap, bookMotivation, bookStartYear, bookVision } from "@/features/discovery/book";
import { AbilityMap, MotivationChart, VisionGrid } from "@/features/discovery/views";
import { BookProgress } from "@/features/discovery/book-progress";
import { confirmBook, generateBook } from "../actions";

export const metadata = { title: "APP02 DISCOVERY｜PERSONAL DISCOVERY BOOK" };

/**
 * D21 PERSONAL DISCOVERY BOOK：生成（サーバーが本人の回答から作る）→ アプリ内で確認 → 保存の確定 → PDF（端末の印刷）・履歴。
 * 生成・確認・保存までがクエスト 10 の完了条件（C13）。新しく生成しても以前の版は上書きしない。
 */
export default async function DiscoveryBook({ searchParams }: { searchParams: Promise<{ v?: string; error?: string; ok?: string }> }) {
  await requirePage({ kind: "app", code: "APP02_DISCOVERY" }, `${BASE}/book`);
  const sp = await searchParams;
  const supabase = await createClient();
  const [books, outline, { progress }] = await Promise.all([loadBooks(supabase), loadOutline(supabase), loadProgress(supabase)]);

  const title = (
    <header className="dsc-title dsc-noprint">
      <p className="en">QUEST 10｜PERSONAL DISCOVERY BOOK</p>
      <h1>PERSONAL DISCOVERY BOOK<span>｜私の可能性発見ブック</span></h1>
    </header>
  );
  const back = (
    <p className="dsc-links dsc-noprint">
      <Link className="ls-btn ghost" href={`${BASE}/quest/10`}>QUEST 10 の一覧へ</Link>
      <Link className="ls-btn ghost" href={BASE}>HOME</Link>
    </p>
  );
  if (!books || !outline || !progress) {
    return (
      <>
        {title}
        <div className="dsc-panel" role="alert" data-testid="dsc-content-error"><p>ブックを読み込めませんでした。時間をおいて再読み込みしてください。記録は失われていません。</p></div>
        {back}
      </>
    );
  }
  const unlocked = progress.completed_count >= 9;
  const selected = books.find((b) => String(b.version_no) === sp.v) ?? books[0] ?? null;

  return (
    <>
      {title}
      <Flash error={sp.error} />
      {sp.ok === "confirmed" ? <div className="notice ok dsc-noprint" role="status" data-testid="dsc-book-confirmed">ブックを保存しました。<span className="en">Your book has been saved.</span></div> : null}

      <section className="dsc-panel dsc-noprint" aria-labelledby="dsc-bv-h" data-testid="dsc-book-versions">
        <h2 id="dsc-bv-h" className="dsc-h">VERSIONS<span>｜生成と履歴</span></h2>
        {!unlocked ? (
          <p>クエスト 9 まで完了すると、ブックを生成できます。</p>
        ) : (
          <form action={generateBook}>
            <p>これまでの回答と APP00・APP01 の確定記録から、ブックを{books.length ? "新しい版として再" : ""}生成します。以前の版は残ります。</p>
            <SubmitButton className="ls-btn gold">{books.length ? "最新の回答で再生成する" : "ブックを生成する"}</SubmitButton>
          </form>
        )}
        {books.length ? (
          <ul className="dsc-versions">
            {books.map((b) => (
              <li key={b.version_no} aria-current={b.version_no === selected?.version_no ? "true" : undefined}>
                <Link href={`${BASE}/book?v=${b.version_no}`}>第 {b.version_no} 版</Link>
                <span>{formatDateTime(b.generated_at)}</span>
                <span className={b.confirmed_at ? "ok" : "wait"}>{b.confirmed_at ? "保存済み" : "未確認"}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {selected ? (
        <>
          <div className="dsc-panel dsc-noprint dsc-book-actions" data-testid="dsc-book-actions" data-version={selected.version_no} data-confirmed={selected.confirmed_at ? "1" : "0"}>
            {selected.confirmed_at ? (
              <p>第 {selected.version_no} 版は {formatDateTime(selected.confirmed_at)} に保存済みです。</p>
            ) : (
              <form action={confirmBook}>
                <input type="hidden" name="version" value={selected.version_no} />
                <p>内容を最後まで確かめてから保存してください。修正したい場合は各クエストの回答を直し、再生成できます。</p>
                <SubmitButton className="ls-btn gold">この内容で保存する</SubmitButton>
              </form>
            )}
            <PrintButton label="PDF で保存（印刷）" className="ls-btn ghost" />
          </div>
          <BookBody outline={outline} book={selected} level={displayLevel(progress)} urls={await loadVisionUrls(supabase, bookVision(selected.snapshot).map((v) => v.key))} />
        </>
      ) : null}
      {back}
    </>
  );
}

function BookBody({ outline, book, level, urls }: { outline: NonNullable<Awaited<ReturnType<typeof loadOutline>>>; book: NonNullable<Awaited<ReturnType<typeof loadBooks>>>[number]; level: number; urls: Record<string, string> }) {
  const snap = book.snapshot;
  const chapters = bookChapters(outline, snap);
  const cells = bookCells(snap);
  const start = bookStartYear(snap);
  const vision = bookVision(snap);
  return (
    <article className="dsc-book" data-testid="dsc-book" data-version={book.version_no}>
      <header className="dsc-book-cover">
        <p className="en">APP02 DISCOVERY</p>
        <h2>PERSONAL DISCOVERY BOOK</h2>
        <p className="ja">私の可能性発見ブック</p>
        {snap.name ? <p className="nm">{snap.name}</p> : null}
        <p className="meta">第 {book.version_no} 版｜{formatDateTime(book.generated_at)}</p>
        <BookProgress level={level} cleared={Array.from({ length: Math.min(level, 10) }, (_, i) => i + 1)} compact />
      </header>
      {chapters.map((c) => (
        <section key={c.no} className="dsc-book-ch" data-chapter={c.no}>
          <h3><span className="no">CHAPTER {String(c.no).padStart(2, "0")}</span>{c.en}<small>{c.ja}</small></h3>
          {c.charts.includes("vision") && vision.length ? <VisionGrid entries={vision} urls={urls} testId="dsc-book-vision" /> : null}
          {c.charts.includes("motivation") ? <MotivationChart rows={bookMotivation(outline.abilities, snap)} /> : null}
          {c.charts.includes("map") ? <AbilityMap rows={bookMap(outline.abilities, snap)} /> : null}
          {c.sections.map((s, i) => (
            <div key={i} className="dsc-book-sec">
              {s.title ? <h4>{s.title}</h4> : null}
              {s.items.length === 0 ? <p className="dsc-note">記録はありません。</p> : (
                <dl>
                  {s.items.map((it, j) => (
                    <div key={j} data-state={it.state}>
                      <dt>{it.label}</dt>
                      <dd>{it.value || "未回答"}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          ))}
          {c.charts.includes("cells") ? (
            <div className="dsc-table-wrap" role="region" aria-label="10ヵ年70マス" tabIndex={0}>
              <table className="dsc-cells ro" data-testid="dsc-book-cells">
                <thead><tr><th scope="col">能力</th>{Array.from({ length: 10 }, (_, i) => <th key={i} scope="col">YEAR {String(i + 1).padStart(2, "0")}{start ? <small>{start + i}</small> : null}</th>)}</tr></thead>
                <tbody>
                  {outline.abilities.map((a) => (
                    <tr key={a.no}><th scope="row">{a.ja}</th>{Array.from({ length: 10 }, (_, i) => <td key={i}>{cells[`${a.no}-${i + 1}`] ?? ""}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>
      ))}
    </article>
  );
}
