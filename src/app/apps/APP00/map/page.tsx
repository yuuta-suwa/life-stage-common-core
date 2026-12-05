import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { A0, QUESTS, SECTIONS } from "@/features/app00/content";
import { loadProfile, loadQuests, progressOf, questState, STATE_LABEL, type QuestState } from "@/features/app00/data";
import { Landscape } from "@/features/app00/landscape";
import { A0Pic } from "@/features/app00/cine";
import { CHAPTER_PHOTOS, QUEST_PHOTOS } from "@/features/app00/photos";
import { IconCheck, IconLock } from "@/features/app00/icons";
import { ScrollTo } from "@/features/app00/scroll-to";

const MARK: Record<QuestState, string> = { locked: "", not_started: "○", in_progress: "◐", draft: "◐", hold: "Ⅱ", completed: "✦", editing: "◐" };

/** S03 JOURNEY MAP｜15 QUEST を一本の光の道に（一覧表示への切り替えあり） */
export default async function JourneyMap({ searchParams }: { searchParams: Promise<{ view?: string; cleared?: string }> }) {
  await requirePage({ kind: "app", code: "APP00" }, `${A0}/map`);
  const sp = await searchParams;
  const supabase = await createClient();
  const profile = await loadProfile(supabase);
  if (!profile?.onboarded_at) redirect(A0);
  const quests = await loadQuests(supabase);
  const p = progressOf(quests);
  const current = p.next ?? 15;
  const just = Number(sp.cleared) || 0;
  // 光の道は「確定済みの最後の地点」まで（現在地の手前まで）
  const litPct = Math.min(100, (p.completed.length / 15) * 100 + (p.done ? 0 : 100 / 30));

  return (
    <>
      <Landscape scene={p.scene} />
      <main className="a0-main">
        <div className="a0-row" style={{ justifyContent: "space-between" }}>
          <div>
            <p className="a0-eyebrow">JOURNEY MAP</p>
            <h1 className="a0-title">旅の地図</h1>
          </div>
          <div className="a0-row">
            <Link className={`a0-btn small ${sp.view === "list" ? "ghost" : "navy"}`} href={`${A0}/map`} aria-current={sp.view !== "list" ? "page" : undefined}>地図</Link>
            <Link className={`a0-btn small ${sp.view === "list" ? "navy" : "ghost"}`} href={`${A0}/map?view=list`} aria-current={sp.view === "list" ? "page" : undefined}>一覧</Link>
          </div>
        </div>
        <p className="a0-muted a0-small">✦ 確定済み ｜ ◐ 進行中・下書き ｜ ○ 未開始 ｜ Ⅱ 中断中 ｜ 鍵 まだ開いていません</p>

        {sp.view === "list" ? (
          <div className="a0-panel" style={{ marginTop: 12 }}>
            {SECTIONS.map((s) => (
              <section key={s.id} style={{ marginBottom: 18 }}>
                <ChapterBanner id={s.id} en={s.en} ja={s.ja} />
                <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                  {s.quests.map((n) => {
                    const q = QUESTS[n - 1];
                    const st = questState(quests, n);
                    return (
                      <li key={n} style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 0", borderBottom: "1px dashed #e4d7b9" }}>
                        <A0Pic photo={QUEST_PHOTOS[n]} sizes="72px" className="a0-lthumb" />
                        <span className="a0-en" style={{ width: 34, color: "var(--a0-gold-ink)" }}>{String(n).padStart(2, "0")}</span>
                        <span style={{ flex: 1, minWidth: 0 }}>{st === "locked" ? <>{q.en}</> : <Link className="a0-link" href={`${A0}/quest/${n}`}>{q.en}</Link>}<br /><span className="a0-small a0-muted">{q.ja}</span></span>
                        <span className="a0-chip">{MARK[st]} {STATE_LABEL[st]}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          <div className="a0-map2" data-testid="a0-map">
            <div className="a0-mline" />
            <div className="a0-mlit" style={{ height: `${litPct}%` }} />
            {SECTIONS.map((s) => (
              <div key={s.id}>
                <div className="a0-msec photo"><ChapterBanner id={s.id} en={s.en} ja={s.ja} /></div>
                {s.quests.map((n) => {
                  const q = QUESTS[n - 1];
                  const st = questState(quests, n);
                  const side = n % 2 ? "left" : "right";
                  const cls = `a0-mrow ${side} ${st === "completed" ? "completed" : n === current ? "current" : st === "locked" ? "locked" : ""}${just && n === just + 1 ? " just" : ""}`;
                  const inner = (
                    <>
                      <A0Pic photo={QUEST_PHOTOS[n]} sizes="(min-width: 700px) 240px, 40vw" className="a0-mthumb" />
                      <b>{q.en}</b>
                      <small>{q.ja}</small>
                      <span className="a0-mstate">{st === "completed" ? <span style={{ width: 14, display: "inline-block" }}><IconCheck /></span> : st === "locked" ? <span style={{ width: 14, display: "inline-block" }}><IconLock /></span> : MARK[st]} {STATE_LABEL[st]}</span>
                    </>
                  );
                  return (
                    <div key={n} className={cls} id={`q-${n}`}>
                      {st === "locked" ? <div className="a0-mcard" aria-disabled="true">{inner}</div> : <Link className="a0-mcard" href={`${A0}/quest/${n}`}>{inner}</Link>}
                      {st === "locked" ? <span className="a0-pin" aria-label={`QUEST ${n}（まだ開いていません）`}>{String(n).padStart(2, "0")}</span>
                        : <Link className="a0-pin" href={`${A0}/quest/${n}`} aria-label={`QUEST ${n} ${q.en}（${STATE_LABEL[st]}）`}>{String(n).padStart(2, "0")}</Link>}
                    </div>
                  );
                })}
              </div>
            ))}
            <ScrollTo id={`q-${current}`} />
          </div>
        )}
      </main>
    </>
  );
}

/** CHAPTER の写真バナー（章ごとに異なる世界観） */
function ChapterBanner({ id, en, ja }: { id: keyof typeof CHAPTER_PHOTOS; en: string; ja: string }) {
  const c = CHAPTER_PHOTOS[id];
  return (
    <div className="a0-chap" data-testid={`a0-chap-${id}`}>
      <A0Pic photo={c} sizes="(min-width: 1000px) 560px, 92vw" />
      <span className="shade" aria-hidden="true" />
      <span className="tx"><span className="lb">{c.label}</span><b>{en}</b><small>{ja}｜{c.world}</small></span>
    </div>
  );
}
