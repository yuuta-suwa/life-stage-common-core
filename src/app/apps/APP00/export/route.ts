import { NextResponse } from "next/server";
import { requireApi } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";

/** GET /apps/APP00/export — APP00 の本人データだけを JSON で書き出す（RLS により本人の行のみ） */
export async function GET() {
  const g = await requireApi({ kind: "app", code: "APP00" });
  if ("response" in g) return g.response;
  const supabase = await createClient();
  const tables = ["a0_profile", "a0_quests", "a0_quest_history", "a0_victories", "a0_journey", "a0_journey_history", "a0_daily", "a0_commitments", "a0_practice", "a0_scores", "a0_book_versions"] as const;
  const out: Record<string, unknown> = { app: "APP00", exported_at: new Date().toISOString() };
  for (const t of tables) {
    const { data, error } = await supabase.from(t).select("*");
    if (error) return NextResponse.json({ error: { code: "INTERNAL_ERROR" } }, { status: 500 });
    out[t] = data;
  }
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(out, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="app00-self-discovery-${date}.json"`,
      "cache-control": "no-store",
    },
  });
}
