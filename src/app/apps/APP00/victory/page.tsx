import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { A0 } from "@/features/app00/content";
import { loadProfile, loadQuests, loadVictories, questState } from "@/features/app00/data";
import { Landscape } from "@/features/app00/landscape";
import { VictoryEditor } from "@/features/app00/victory-editor";
import type { Template } from "@/features/app00/journey-art";

/** S10 VICTORY JOURNEY（QUEST 05 の内部機能）。これまでの経験を、自分が見返したくなる作品に */
export default async function VictoryPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const access = await requirePage({ kind: "app", code: "APP00" }, `${A0}/victory`);
  const sp = await searchParams;
  const supabase = await createClient();
  const profile = await loadProfile(supabase);
  if (!profile?.onboarded_at) redirect(A0);
  const quests = await loadQuests(supabase);
  if (questState(quests, 5) === "locked") redirect(`${A0}/quest/5`);
  const [victories, { data: journey }] = await Promise.all([
    loadVictories(supabase),
    supabase.from("a0_journey").select("template, reflection, version").maybeSingle(),
  ]);
  return (
    <>
      <Landscape scene="roots" />
      <div className="a0-veil" />
      <main className="a0-main">
        <p className="a0-eyebrow">QUEST 05 ｜ VICTORY JOURNEY</p>
        <h1 className="a0-title">あなたは、ここまで歩いてきた。</h1>
        <p className="a0-lead">本人が記録した経験だけで、あなたの人生の歩みを一つの作品にします。経験に優劣や順位はありません。</p>
        <p className="a0-small"><Link className="a0-link" href={`${A0}/quest/5`}>← QUEST 05 に戻る</Link></p>
        <div style={{ marginTop: 16 }}>
          <VictoryEditor
            initial={victories.map((v) => ({ id: v.id, category: v.category, period: v.period, age_label: v.age_label, title: v.title, action: v.action, result: v.result, strength: v.strength, included: v.included }))}
            template={((journey?.template as Template) ?? "stairway")}
            reflection={(journey?.reflection as Record<string, string>) ?? {}}
            version={journey?.version ?? 0}
            played={Boolean(profile.flags?.vj_played)}
            name={access.display_name ?? ""}
            fromQuest={sp.from === "quest"}
          />
        </div>
      </main>
    </>
  );
}
