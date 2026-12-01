import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { A0 } from "@/features/app00/content";
import { loadProfile, loadQuests, loadVictories } from "@/features/app00/data";
import { Finale } from "@/features/app00/finale";

/** S18 GRAND FINALE：FINAL DISCOVERY 確定後に再生（いつでも見返せる） */
export default async function FinalePage() {
  const access = await requirePage({ kind: "app", code: "APP00" }, `${A0}/finale`);
  const supabase = await createClient();
  const profile = await loadProfile(supabase);
  if (!profile?.final_confirmed_at) redirect(`${A0}/final`);
  const [quests, victories] = await Promise.all([loadQuests(supabase), loadVictories(supabase)]);
  return (
    <Finale
      name={access.display_name ?? ""}
      victories={victories.filter((v) => v.included).map((v) => v.title)}
      statements={[
        { en: "ROOTS", text: quests.get(11)?.treasure ?? "" },
        { en: "ROMAN", text: quests.get(13)?.treasure ?? "" },
        { en: "LEGACY", text: quests.get(14)?.treasure ?? "" },
      ]}
      finalText={profile.final_text}
      still={profile.reduce_motion}
      soundOn={profile.sound_on}
    />
  );
}
