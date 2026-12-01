import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { A0, questByNo, sectionOf } from "@/features/app00/content";
import { loadProfile, loadQuests, questState, treasuresOf } from "@/features/app00/data";
import { treasureContext } from "@/features/app00/ai";
import { Landscape } from "@/features/app00/landscape";
import { QuestRunner } from "@/features/app00/quest-runner";

/** S04〜S09：QUEST INTRODUCTION → STORY → MISSION → AI DISCOVERY → MY TREASURE → QUEST CLEAR（共通エンジン） */
export default async function QuestPage({ params, searchParams }: { params: Promise<{ n: string }>; searchParams: Promise<{ view?: string }> }) {
  const { n } = await params;
  const no = Number(n);
  const quest = Number.isInteger(no) ? questByNo(no) : undefined;
  if (!quest) notFound();
  await requirePage({ kind: "app", code: "APP00" }, `${A0}/quest/${no}`);
  const sp = await searchParams;
  const supabase = await createClient();
  const profile = await loadProfile(supabase);
  if (!profile?.onboarded_at) redirect(A0);
  const quests = await loadQuests(supabase);
  const section = sectionOf(no);
  if (questState(quests, no) === "locked") {
    return (
      <>
        <Landscape scene={section.scene} />
        <div className="a0-veil" />
        <main className="a0-main narrow">
          <div className="a0-panel" style={{ textAlign: "center" }}>
            <p className="a0-eyebrow">QUEST {String(no).padStart(2, "0")} ｜ {quest.en}</p>
            <h1 className="a0-title">この QUEST はまだ開いていません</h1>
            <p className="a0-muted">前の QUEST（{String(no - 1).padStart(2, "0")} {questByNo(no - 1)!.en}）を確定すると開きます。</p>
            <Link className="a0-btn primary" href={`${A0}/quest/${no - 1}`}>前の QUEST へ</Link>
          </div>
        </main>
      </>
    );
  }
  const row = quests.get(no);
  const { count: victoryCount } = no === 5 ? await supabase.from("a0_victories").select("id", { count: "exact", head: true }) : { count: 0 };
  const next = no < 15 ? questByNo(no + 1)! : null;
  const context = treasureContext(treasuresOf(quests), no);
  return (
    <>
      <Landscape scene={section.scene} />
      <div className="a0-veil" />
      <main className="a0-main narrow">
        <QuestRunner
          key={`${no}-${sp.view ?? ""}`}
          quest={quest}
          view={sp.view}
          initial={row ? { answers: row.answers, discovery: row.discovery, treasure: row.treasure, step: row.step, status: row.status, updatedAt: row.updated_at, confirmedAt: row.confirmed_at, version: row.version } : null}
          context={context}
          victoryCount={victoryCount ?? 0}
          next={next ? { no: next.no, en: next.en, ja: next.ja } : null}
        />
      </main>
    </>
  );
}
