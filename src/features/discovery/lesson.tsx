import type { Block, Lesson } from "./content";
import { photoOf, photoSrc, valuePhoto, type PhotoSlot } from "./photos";

const VALUE_HEAD = /^0([1-7])｜(.+)$/;

/** 教育写真（遅延読込・寸法予約・装飾扱い）。仮配置の写真はその旨を小さく示す */
function Photo({ p, className }: { p: PhotoSlot; className?: string }) {
  return (
    <figure className={`x-photo${className ? ` ${className}` : ""}`} data-slot={p.slot} data-status={p.status}>
      {/* eslint-disable-next-line @next/next/no-img-element -- 固定の教育写真（静的ファイル） */}
      <img src={photoSrc(p.slot)} width={p.w} height={p.h} alt="" loading="lazy" decoding="async" />
      {p.status === "reference" ? <figcaption>参考写真（仮配置）</figcaption> : null}
    </figure>
  );
}

/** 「人生における具体的な価値」：見出し（01｜恋愛 など）ごとに写真付きのカードにする（本文は原文のまま） */
function ValuesView({ lesson, ability }: { lesson: Lesson; ability: number }) {
  const groups: { no: number; label: string; lines: string[] }[] = [];
  const rest: Block[] = [];
  for (const b of lesson.blocks) {
    const m = b.t === "p" ? VALUE_HEAD.exec(b.x) : null;
    if (m) groups.push({ no: Number(m[1]), label: m[2], lines: [] });
    else if (b.t === "p" && groups.length) groups[groups.length - 1].lines.push(b.x);
    else rest.push(b);
  }
  return (
    <>
      {rest.map((b, i) => <BlockView key={`r${i}`} b={b} />)}
      <ol className="x-values" data-testid="dsc-values">
        {groups.map((g, i) => {
          const ph = valuePhoto(ability, g.label, i);
          return (
            <li key={g.no} style={{ "--i": i } as React.CSSProperties}>
              {ph ? <Photo p={ph} /> : null}
              <div className="tx">
                <p className="no">{String(g.no).padStart(2, "0")}</p>
                <h4>{g.label}</h4>
                {g.lines.map((x, j) => <p key={j}>{x}</p>)}
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}

/** 「能力の有無による未来比較」：同じ条件の A（磨かなかった場合）と B（磨いた場合）を並べる（本文は原文のまま） */
function CompareView({ lesson, ability }: { lesson: Lesson; ability: number }) {
  const xs = lesson.blocks.map((b) => (b.t === "p" ? b.x : null));
  const a = xs.indexOf("WITHOUT DEVELOPMENT");
  const b = xs.indexOf("WITH DEVELOPMENT");
  const m = xs.indexOf("教育メッセージ");
  const end = m > b ? m : lesson.blocks.length;
  const ps = (from: number, to: number) => lesson.blocks.slice(from, to).map((x, i) => <BlockView key={i} b={x} />);
  const side = (k: "a" | "b", from: number, to: number, n: number) => {
    const ph = photoOf(ability, n);
    return (
      <div className={`x-cmp-${k}`}>
        {ph ? <Photo p={ph} className="sq" /> : null}
        <p className="en">{xs[from]}</p>
        <h4>{xs[from + 1]}</h4>
        {ps(from + 2, to)}
      </div>
    );
  };
  return (
    <>
      {ps(0, a)}
      <div className="x-compare" data-testid="dsc-compare">
        {side("a", a, b, 9)}
        {side("b", b, end, 10)}
      </div>
      <p className="x-note">写真は同じ人物・同じ条件で、関わり方の違いだけを表した教育上の例です。未来や結果を保証するものではありません。</p>
      {m > b ? <div className="x-message">{ps(m, lesson.blocks.length)}</div> : null}
    </>
  );
}

/** 教材本文の表示（教材パックの本文をそのまま。省略・言い換えをしない） */
export function LessonView({ lesson, level = 2, hideTitle = false, ability = null }: { lesson: Lesson; level?: 2 | 3; hideTitle?: boolean; ability?: number | null }) {
  const H = level === 2 ? "h2" : "h3";
  const xs = lesson.blocks.map((b) => (b.t === "p" ? b.x : ""));
  const kind = !ability ? null
    : xs.includes("WITHOUT DEVELOPMENT") && xs.includes("WITH DEVELOPMENT") ? "compare"
    : xs.filter((x) => VALUE_HEAD.test(x)).length >= 3 ? "values" : null;
  return (
    <section className="dsc-lesson" data-src={lesson.src}>
      {hideTitle ? null : <H className="dsc-lesson-h">{lesson.title}</H>}
      {kind === "values" ? <ValuesView lesson={lesson} ability={ability!} />
        : kind === "compare" ? <CompareView lesson={lesson} ability={ability!} />
        : lesson.blocks.map((b, i) => <BlockView key={i} b={b} />)}
    </section>
  );
}

function BlockView({ b }: { b: Block }) {
  if (b.t === "p") return <p>{b.x}</p>;
  if (b.t === "list") {
    return (
      <dl className="dsc-lesson-list">
        {b.items.map((it, i) => (
          <div key={i} style={{ "--i": i } as React.CSSProperties}>
            <dt>{it.h}</dt>
            <dd>{it.d}</dd>
          </div>
        ))}
      </dl>
    );
  }
  const [head, ...rows] = b.rows;
  return (
    <div className="dsc-table-wrap" role="region" aria-label="表" tabIndex={0}>
      <table className="dsc-table">
        {head ? (
          <thead>
            <tr>{head.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr>
          </thead>
        ) : null}
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>{r.map((c, j) => (j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j}>{c}</td>))}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 長い教材は折りたたみ（最初の 1 節は開いた状態） */
export function Lessons({ lessons, ability = null }: { lessons: Lesson[]; ability?: number | null }) {
  if (lessons.length === 0) return null;
  return (
    <div className="dsc-lessons" data-testid="dsc-lessons">
      {lessons.map((l, i) =>
        i === 0 ? (
          <div key={l.src} className="dsc-panel"><LessonView lesson={l} ability={ability} /></div>
        ) : (
          <details key={l.src} className="dsc-panel dsc-fold" open={lessons.length <= 3}>
            <summary>{l.title}</summary>
            <LessonView lesson={l} level={3} hideTitle ability={ability} />
          </details>
        ),
      )}
    </div>
  );
}
