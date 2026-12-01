import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { QUESTS, SECTIONS, type Answers, type Discovery, type SceneId } from "./content";

export type A0Profile = {
  onboarded_at: string | null; opening_seen_at: string | null; reduce_motion: boolean; sound_on: boolean;
  flags: Record<string, string>; final_text: string; final_confirmed_at: string | null;
};
export type A0Quest = {
  quest_no: number; status: "in_progress" | "hold" | "completed"; step: string; answers: Answers; discovery: Discovery;
  treasure: string; version: number; confirmed_at: string | null; updated_at: string;
};
export type A0Victory = {
  id: string; category: string; period: string; age_label: string; title: string; action: string; result: string;
  strength: string; sort_order: number; included: boolean;
};

export async function loadProfile(supabase: SupabaseClient): Promise<A0Profile | null> {
  const { data } = await supabase.from("a0_profile").select("onboarded_at, opening_seen_at, reduce_motion, sound_on, flags, final_text, final_confirmed_at").maybeSingle();
  return (data as A0Profile | null) ?? null;
}

export async function loadQuests(supabase: SupabaseClient): Promise<Map<number, A0Quest>> {
  const { data } = await supabase.from("a0_quests").select("quest_no, status, step, answers, discovery, treasure, version, confirmed_at, updated_at");
  return new Map(((data ?? []) as A0Quest[]).map((q) => [q.quest_no, q]));
}

export async function loadVictories(supabase: SupabaseClient): Promise<A0Victory[]> {
  const { data } = await supabase.from("a0_victories").select("id, category, period, age_label, title, action, result, strength, sort_order, included").order("sort_order");
  return (data ?? []) as A0Victory[];
}

/** 進捗：確定済みの QUEST、次に進む QUEST、風景（ビジュアル指示書 §4：進捗に連動） */
export function progressOf(quests: Map<number, A0Quest>) {
  const completed = QUESTS.filter((q) => quests.get(q.no)?.confirmed_at).map((q) => q.no);
  let next = 1;
  while (next <= 15 && quests.get(next)?.confirmed_at) next++;
  const done = next > 15;
  const section = SECTIONS.find((s) => s.quests.includes(Math.min(next, 15)))!;
  const scene: SceneId = done ? "summit" : section.scene;
  return { completed, next: done ? null : next, done, section, scene };
}

export type QuestState = "locked" | "not_started" | "in_progress" | "draft" | "hold" | "completed" | "editing";
/** 各 QUEST の状態（色だけでなく文字・アイコンでも示す） */
export function questState(quests: Map<number, A0Quest>, no: number): QuestState {
  const row = quests.get(no);
  const open = no === 1 || Boolean(quests.get(no - 1)?.confirmed_at);
  if (!open) return "locked";
  if (!row) return "not_started";
  if (row.status === "completed") return "completed";
  if (row.status === "hold") return "hold";
  if (row.confirmed_at) return "editing";
  return Object.keys(row.answers ?? {}).length ? "draft" : "in_progress";
}
export const STATE_LABEL: Record<QuestState, string> = {
  locked: "まだ開いていません", not_started: "未開始", in_progress: "進行中", draft: "下書き保存済み",
  hold: "中断中", completed: "確定済み", editing: "修正中（再確定が必要）",
};

export function treasuresOf(quests: Map<number, A0Quest>): Record<number, string> {
  return Object.fromEntries([...quests.values()].filter((q) => q.confirmed_at && q.treasure.trim()).map((q) => [q.quest_no, q.treasure]));
}

/** 日本時間の今日（YYYY-MM-DD） */
export function todayJst(): string {
  return new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
}
