import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Access } from "@/lib/access-policy";
import { resumeStage, stageStates, xp, type StageRow } from "@/features/app01/logic";
import { STAGES } from "@/features/app01/stages";

/** 各アプリの現在地（実データのみ。取得できないものは null＝「未取得」と表示する） */
export type AppProgress = {
  code: string;
  granted: boolean;
  done: number | null;
  total: number | null;
  unit: string;
  state: "none" | "doing" | "done" | "unknown" | "locked";
  next?: { label: string; href: string };
};

const pct = (p: AppProgress) => (p.done === null || !p.total ? null : Math.round((p.done / p.total) * 100));
export { pct as progressPercent };

export async function loadJourney(supabase: SupabaseClient, access: Access) {
  const has = (code: string) => access.apps.some((a) => a.code === code && a.granted);
  const out: Record<string, AppProgress> = {};

  // APP00 SELF DISCOVERY（15 QUEST）
  if (has("APP00")) {
    const { data } = await supabase.from("a0_quests").select("quest_no, confirmed_at");
    const done = (data ?? []).filter((q) => q.confirmed_at).length;
    const next = Math.min(15, done + 1);
    out.APP00 = { code: "APP00", granted: true, done, total: 15, unit: "QUEST", state: done >= 15 ? "done" : (data ?? []).length ? "doing" : "none",
      next: done >= 15 ? { label: "BOOK を開く", href: "/apps/APP00/book" } : { label: `QUEST ${String(next).padStart(2, "0")} に進む`, href: `/apps/APP00/quest/${next}` } };
  } else out.APP00 = { code: "APP00", granted: false, done: null, total: 15, unit: "QUEST", state: "locked" };

  // APP01 THE FINAL DISCOVERY（10 LEVEL）
  if (has("APP01")) {
    const { data } = await supabase.from("app01_stage_answers").select("stage_no, answers, status, version, needs_recheck, first_confirmed_at, updated_at, confirmed_at");
    const rows = (data ?? []) as StageRow[];
    const states = stageStates(rows);
    const done = Object.values(states).filter((s) => s === "confirmed").length;
    const resume = resumeStage(states);
    const st = STAGES.find((s) => s.no === resume)!;
    out.APP01 = { code: "APP01", granted: true, done, total: 10, unit: "LEVEL", state: done >= 10 ? "done" : rows.length ? "doing" : "none",
      next: { label: `LEVEL ${String(resume).padStart(2, "0")} ${st.title}`, href: `/apps/APP01/level/${resume}` } };
    (out.APP01 as AppProgress & { xp?: number }).xp = xp(rows).xp;
  } else out.APP01 = { code: "APP01", granted: false, done: null, total: 10, unit: "LEVEL", state: "locked" };

  // APP02 SELF-REALIZATION ENGINE（8 STEP）
  if (has("APP02")) {
    const { data } = await supabase.from("app02_steps").select("step_code, status");
    const done = (data ?? []).filter((s) => s.status === "done").length;
    out.APP02 = { code: "APP02", granted: true, done, total: 8, unit: "STEP", state: done >= 8 ? "done" : (data ?? []).length ? "doing" : "none", next: { label: "APP02 を続ける", href: "/apps/APP02" } };
  } else out.APP02 = { code: "APP02", granted: false, done: null, total: 8, unit: "STEP", state: "locked" };

  // APP03（外部サイト）：進捗は取得できない
  out.APP03 = { code: "APP03", granted: has("APP03"), done: null, total: null, unit: "", state: has("APP03") ? "unknown" : "locked" };

  // 次に取り組むもの：進行中の APP01 → 進行中の APP00 → 未開始で権限のあるもの（APP00→APP01→APP02）
  const order = ["APP01", "APP00", "APP02"];
  const cont = order.map((c) => out[c]).find((p) => p.granted && p.state === "doing")
    ?? ["APP00", "APP01", "APP02"].map((c) => out[c]).find((p) => p.granted && p.state === "none")
    ?? null;
  return { apps: out, continueWith: cont };
}
