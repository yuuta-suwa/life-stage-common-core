import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Access } from "@/lib/access-policy";
import { resumeStage, stageStates, xp, type StageRow } from "@/features/app01/logic";
import { STAGES } from "@/features/app01/stages";
import { loadProgress } from "@/features/discovery/data";
import { altOf, BASE, displayLevel, imageUrl, nextQuest, questHref } from "@/features/discovery/progress";

/** 各アプリの現在地（実データのみ。取得できないものは null＝「未取得」と表示する） */
export type AppProgress = {
  code: string;
  granted: boolean;
  done: number | null;
  total: number | null;
  unit: string;
  state: "none" | "doing" | "done" | "unknown" | "locked";
  next?: { label: string; href: string };
  /** HOME のカードに使う画像（本人の権限で配信する非公開画像など） */
  image?: { src: string; alt: string };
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

  // APP02 DISCOVERY（10 QUEST）。HOME の APP02 は DISCOVERY（旧 APP02「成長戦略」は HOME から外して保管：D-116）
  if (has("APP02_DISCOVERY")) {
    const { progress } = await loadProgress(supabase);
    if (progress) {
      const done = progress.completed_count;
      const nq = nextQuest(progress);
      const level = displayLevel(progress);
      out.APP02_DISCOVERY = { code: "APP02_DISCOVERY", granted: true, done, total: 10, unit: "QUEST",
        state: progress.completed_at ? "done" : done > 0 ? "doing" : "none",
        next: nq ? { label: `QUEST ${String(nq.no).padStart(2, "0")} ${nq.ja}`, href: questHref(nq.no) } : { label: "DISCOVERY を開く", href: BASE },
        image: { src: imageUrl(level, true), alt: altOf(level) } };
    } else out.APP02_DISCOVERY = { code: "APP02_DISCOVERY", granted: true, done: null, total: 10, unit: "QUEST", state: "unknown" };
  } else out.APP02_DISCOVERY = { code: "APP02_DISCOVERY", granted: false, done: null, total: 10, unit: "QUEST", state: "locked" };

  // APP03（外部サイト）：進捗は取得できない
  out.APP03 = { code: "APP03", granted: has("APP03"), done: null, total: null, unit: "", state: has("APP03") ? "unknown" : "locked" };

  // 次に取り組むもの：進行中の APP01 → 進行中の APP00 → 未開始で権限のあるもの（APP00→APP01→APP02 DISCOVERY）
  const order = ["APP01", "APP00", "APP02_DISCOVERY"];
  const cont = order.map((c) => out[c]).find((p) => p.granted && p.state === "doing")
    ?? ["APP00", "APP01", "APP02_DISCOVERY"].map((c) => out[c]).find((p) => p.granted && p.state === "none")
    ?? null;
  return { apps: out, continueWith: cont };
}
