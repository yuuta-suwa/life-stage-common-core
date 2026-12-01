import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { A0, questByNo } from "@/features/app00/content";
import { loadProfile, loadQuests } from "@/features/app00/data";
import { Landscape } from "@/features/app00/landscape";

const KINDS = {
  roots: { quest: 11, next: 12, en: "ROOTS STATEMENT", ja: "あなたの原点", scene: "roots" as const, sub: "大樹の根が広がり、あなたの原点と価値観が現れる。" },
  roman: { quest: 13, next: 14, en: "ROMAN STATEMENT", ja: "あなたが望む人生", scene: "roman" as const, sub: "地平線から朝日が昇り、あなたの願いが現れる。" },
  legacy: { quest: 14, next: 15, en: "LEGACY STATEMENT", ja: "あなたが届けたい価値", scene: "legacy" as const, sub: "一つの光が周りへ広がり、届けたい価値が現れる。" },
};

/** S11 ROOTS / ROMAN / LEGACY：STATEMENT 確定時に初回だけ演出（通常の閲覧は静止） */
export default async function StatementPage({ params, searchParams }: { params: Promise<{ kind: string }>; searchParams: Promise<{ first?: string }> }) {
  const { kind } = await params;
  const k = KINDS[kind as keyof typeof KINDS];
  if (!k) notFound();
  await requirePage({ kind: "app", code: "APP00" }, `${A0}/statement/${kind}`);
  const sp = await searchParams;
  const supabase = await createClient();
  const profile = await loadProfile(supabase);
  if (!profile?.onboarded_at) redirect(A0);
  const quests = await loadQuests(supabase);
  const row = quests.get(k.quest);
  if (!row?.confirmed_at) redirect(`${A0}/quest/${k.quest}`);
  const play = sp.first === "1";
  const extra = kind === "roman" ? quests.get(12)?.treasure : null;
  return (
    <>
      <Landscape scene={k.scene} />
      <div className="a0-veil" />
      <main className="a0-main narrow">
        <section className={`a0-statement${play ? " play" : ""}`} data-testid="a0-statement">
          <svg className="a0-st-symbol" viewBox="0 0 360 240" aria-hidden="true">
            {kind === "roots" ? (
              <g>
                <circle cx="180" cy="80" r="60" fill="#b5cfa9" opacity="0.9" />
                <circle cx="135" cy="100" r="40" fill="#a9c6a2" opacity="0.9" />
                <circle cx="225" cy="100" r="42" fill="#9fbd9a" opacity="0.9" />
                <path d="M170 150 C 172 120, 168 110, 165 100 L195 100 C 192 110, 188 120, 190 150 Z" fill="#8f7a52" />
                <g className="a0-st-root" stroke="#a2875a" strokeWidth="4" fill="none" strokeLinecap="round">
                  <path d="M180 150 C 160 175, 120 190, 70 215" />
                  <path d="M180 150 C 200 175, 240 190, 290 215" />
                  <path d="M180 150 C 176 185, 165 205, 150 232" />
                  <path d="M180 150 C 186 185, 198 205, 212 232" />
                </g>
              </g>
            ) : kind === "roman" ? (
              <g clipPath="url(#a0-roman-clip)">
                <defs><clipPath id="a0-roman-clip"><circle cx="180" cy="130" r="108" /></clipPath></defs>
                <rect x="0" y="0" width="360" height="150" fill="#fdf1dc" />
                <rect x="0" y="150" width="360" height="90" fill="#bcd9e6" />
                <g className="a0-st-sun"><circle cx="180" cy="150" r="54" fill="#fbe6b8" /><circle cx="180" cy="150" r="32" fill="#fffaf0" /></g>
                <rect x="0" y="150" width="360" height="90" fill="#a9cde3" opacity="0.85" />
                <g stroke="#fffaf0" strokeWidth="3" strokeLinecap="round"><line x1="140" y1="170" x2="220" y2="170" /><line x1="120" y1="190" x2="240" y2="190" /><line x1="100" y1="212" x2="260" y2="212" /></g>
              </g>
            ) : (
              <g fill="none" stroke="#e8cf92" strokeWidth="3">
                <circle className="a0-st-ring" cx="180" cy="120" r="30" />
                <circle className="a0-st-ring r2" cx="180" cy="120" r="30" />
                <circle className="a0-st-ring r3" cx="180" cy="120" r="30" />
                <circle cx="180" cy="120" r="70" opacity="0.5" />
                <circle cx="180" cy="120" r="110" opacity="0.3" />
                <circle cx="180" cy="120" r="12" fill="#fff6dc" stroke="none" />
              </g>
            )}
          </svg>
          <div className="a0-st-text">
            <p className="a0-eyebrow">{k.en}</p>
            <h1 className="a0-title">{k.ja}</h1>
            <p className="a0-small a0-muted">{k.sub}</p>
            <hr className="a0-goldline" />
            <p className="a0-treasure-text a0-pre" style={{ fontFamily: "var(--a0-serif)", fontSize: "clamp(19px, 2.8vw, 24px)", lineHeight: 2, color: "var(--a0-navy)" }}>{row.treasure}</p>
            {extra ? <details style={{ marginTop: 12 }}><summary className="a0-link a0-small">ROMAN COLLECTION（QUEST 12）を見る</summary><p className="a0-pre">{extra}</p></details> : null}
            <div className="a0-row" style={{ justifyContent: "center", marginTop: 18 }}>
              <Link className="a0-btn primary big" href={`${A0}/map?cleared=${k.quest}`}>次の QUEST へ（{String(k.next).padStart(2, "0")} {questByNo(k.next)!.en}）</Link>
              <Link className="a0-btn ghost" href={A0}>ホームへ</Link>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
