import Link from "next/link";
import { Compass } from "@/features/program/compass";

/** 成果物ページの共通の枠（見出し・元にした回答の版・未確定の明示・PDF） */
export function ArtifactSheet({ en, ja, sources, children, actions }: {
  en: string; ja: string; sources: string; children: React.ReactNode; actions?: React.ReactNode;
}) {
  return (
    <>
      <p className="ls-no-print" style={{ margin: "0 0 10px" }}><Link href="/apps/APP01/book" className="ls-small">← BOOK（成果物）</Link></p>
      <article className="a1-sheet">
        <header className="a1-sheet-head">
          <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
            <Compass size={46} />
            <div style={{ flex: 1, minWidth: 200 }}>
              <p className="ls-eyebrow">APP01｜THE FINAL DISCOVERY</p>
              <h1>{en}</h1>
              <p>{ja}</p>
            </div>
            <div className="ls-no-print" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{actions}</div>
          </div>
          <p className="ls-small ls-sub" style={{ marginTop: 12 }}>元にした回答：{sources}</p>
        </header>
        <div className="a1-sheet-body">{children}</div>
      </article>
    </>
  );
}

export function Unset({ text = "未確定（確定すると表示されます）" }: { text?: string }) {
  return <em className="a1-unset">{text}</em>;
}
