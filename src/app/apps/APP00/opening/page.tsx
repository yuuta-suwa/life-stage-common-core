import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { A0 } from "@/features/app00/content";
import { loadProfile } from "@/features/app00/data";
import { Opening } from "@/features/app00/opening";

/** S00 OPENING：初回はフル演出、2回目以降は短縮。旅を始めていなければ ONBOARDING へ */
export default async function OpeningPage({ searchParams }: { searchParams: Promise<{ replay?: string }> }) {
  await requirePage({ kind: "app", code: "APP00" }, `${A0}/opening`);
  const sp = await searchParams;
  const profile = await loadProfile(await createClient());
  const short = Boolean(profile?.opening_seen_at) && !sp.replay;
  return <Opening short={short} next={profile?.onboarded_at ? A0 : `${A0}/onboarding`} soundOn={Boolean(profile?.sound_on)} />;
}
