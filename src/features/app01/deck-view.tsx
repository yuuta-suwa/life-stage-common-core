"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { messageFor } from "@/lib/errors";
import type { DeckSetting } from "@/features/app01/book-works";
import { saveBookWork } from "@/app/apps/APP01/book/actions";

export type Slide = { id: string; kind: "cover" | "quote" | "list" | "image" | "stats" | "timeline"; eyebrow: string; title: string; lines: string[]; image?: string | null; empty?: string };

function SlideBody({ s, n, total }: { s: Slide; n: number; total: number }) {
  const lines = s.lines.filter(Boolean);
  const empty = !s.title && !lines.length && !s.image;
  return (
    <div className={`a1-slide k-${s.kind}`}>
      {s.image && (s.kind === "cover" || s.kind === "image") ? (
        // eslint-disable-next-line @next/next/no-img-element -- 本人の非公開画像（署名付き URL）
        <img className="bg" src={s.image} alt="" />
      ) : null}
      <div className="in">
        <p className="eb">{s.eyebrow}</p>
        {s.kind === "quote" ? <h2 className="qt">{s.title ? `「${s.title}」` : ""}</h2> : <h2>{s.title}</h2>}
        {s.kind === "image" && !s.image ? <p className="em">{s.empty}</p> : null}
        {lines.length ? (
          s.kind === "cover" || s.kind === "quote" ? <p className="sub">{lines.join("　")}</p>
            : <ol className={s.kind}>{lines.map((l, i) => <li key={i} style={{ "--i": i } as React.CSSProperties}>{l}</li>)}</ol>
        ) : null}
        {empty || (!lines.length && ["list", "stats", "timeline"].includes(s.kind)) ? <p className="em">{s.empty ?? "確定した回答がありません"}</p> : null}
      </div>
      <span className="pg">{n} / {total}</span>
    </div>
  );
}

/** 16:9 の人生プレゼン（ページの選択・順序・非表示を本人が設定。全画面で発表） */
export function DeckView({ slides, titles, initial }: { slides: Slide[]; titles: Record<string, string>; initial: DeckSetting }) {
  const [pages, setPages] = useState<DeckSetting>(initial);
  const [cur, setCur] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const shown = pages.filter((p) => !p.hidden).map((p) => slides.find((s) => s.id === p.id)!).filter(Boolean);
  const at = Math.min(cur, Math.max(shown.length - 1, 0));

  const persist = async (next: DeckSetting) => {
    setPages(next);
    const r = await saveBookWork("presentation", { pages: next });
    setNote(r.ok ? "ページ構成を保存しました" : messageFor(r.code).ja);
  };
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= pages.length) return;
    const n = [...pages];
    [n[i], n[j]] = [n[j], n[i]];
    void persist(n);
  };
  const go = useCallback((d: number) => setCur((c) => Math.max(0, Math.min(shown.length - 1, c + d))), [shown.length]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!stage.current?.contains(document.activeElement) && document.fullscreenElement !== stage.current) return;
      if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); go(1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [go]);

  return (
    <div className="a1-deck" data-testid="a1-presentation">
      <div className="a1-deck-stage" ref={stage} tabIndex={0} aria-roledescription="スライド" aria-label={`${at + 1} / ${shown.length} 枚目`}
        onClick={(e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); go(e.clientX - r.left > r.width / 2 ? 1 : -1); }}>
        {shown.length ? <SlideBody key={shown[at].id} s={shown[at]} n={at + 1} total={shown.length} /> : <p className="em">表示するページがありません</p>}
      </div>
      <div className="a1-deck-bar ls-no-print">
        <button type="button" className="ls-btn ghost small" onClick={() => go(-1)} disabled={at === 0}>← 前へ</button>
        <span className="ls-small">{shown.length ? at + 1 : 0} / {shown.length}</span>
        <button type="button" className="ls-btn ghost small" onClick={() => go(1)} disabled={at >= shown.length - 1}>次へ →</button>
        <button type="button" className="ls-btn primary small" onClick={() => void stage.current?.requestFullscreen?.()}>全画面で発表する</button>
      </div>
      <details className="a1-deck-edit ls-no-print">
        <summary>ページの選択・順序を変える</summary>
        <ol>
          {pages.map((p, i) => (
            <li key={p.id} className={p.hidden ? "off" : ""}>
              <label><input type="checkbox" checked={!p.hidden} onChange={() => void persist(pages.map((x) => (x.id === p.id ? { ...x, hidden: !x.hidden } : x)))} /> {titles[p.id]}</label>
              <span>
                <button type="button" aria-label={`${titles[p.id]} を上へ`} onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
                <button type="button" aria-label={`${titles[p.id]} を下へ`} onClick={() => move(i, 1)} disabled={i === pages.length - 1}>↓</button>
              </span>
            </li>
          ))}
        </ol>
        {note ? <p className="ls-small ls-sub" role="status">{note}</p> : null}
      </details>
      <p className="ls-small ls-sub">スライドは、あなたが確定した回答だけで作っています。空欄を推測で埋めることはしません。</p>
    </div>
  );
}
