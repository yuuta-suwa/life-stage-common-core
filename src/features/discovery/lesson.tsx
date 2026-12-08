import type { Block, Lesson } from "./content";

/** 教材本文の表示（教材パックの本文をそのまま。省略・言い換えをしない） */
export function LessonView({ lesson, level = 2, hideTitle = false }: { lesson: Lesson; level?: 2 | 3; hideTitle?: boolean }) {
  const H = level === 2 ? "h2" : "h3";
  return (
    <section className="dsc-lesson" data-src={lesson.src}>
      {hideTitle ? null : <H className="dsc-lesson-h">{lesson.title}</H>}
      {lesson.blocks.map((b, i) => (
        <BlockView key={i} b={b} />
      ))}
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
export function Lessons({ lessons }: { lessons: Lesson[] }) {
  if (lessons.length === 0) return null;
  return (
    <div className="dsc-lessons" data-testid="dsc-lessons">
      {lessons.map((l, i) =>
        i === 0 ? (
          <div key={l.src} className="dsc-panel"><LessonView lesson={l} /></div>
        ) : (
          <details key={l.src} className="dsc-panel dsc-fold" open={lessons.length <= 3}>
            <summary>{l.title}</summary>
            <LessonView lesson={l} level={3} hideTitle />
          </details>
        ),
      )}
    </div>
  );
}
