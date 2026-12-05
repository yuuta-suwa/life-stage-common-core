"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { errorCode } from "@/lib/errors";
import { BASE } from "@/features/discovery/progress";
import { ITEM_KEY } from "@/features/discovery/content";

async function guard() {
  await requirePage({ kind: "app", code: "APP02_DISCOVERY" }, BASE);
  return createClient();
}

/** 演出を見終えた（またはスキップした）：最後に見た工程数を実際の完了数に合わせる（サーバーが値を決める） */
export async function markProgressSeen(): Promise<{ ok: boolean }> {
  const supabase = await guard();
  const { error } = await supabase.rpc("discovery_mark_progress_seen");
  return { ok: !error };
}

/** 100% COMPLETE 演出を見た（ログインのたびに自動再生しないための記録） */
export async function markCompletionSeen(): Promise<{ ok: boolean }> {
  const supabase = await guard();
  const { error } = await supabase.rpc("discovery_mark_completion_seen");
  return { ok: !error };
}

/** 本人による修了の確認（10 クエスト完了＋13 条件の成立が条件。サーバーが判定） */
export async function completeDiscovery() {
  const supabase = await guard();
  const { error } = await supabase.rpc("discovery_complete");
  if (error) redirect(`${BASE}/quest/10/D23?error=${errorCode(error)}`);
  revalidatePath(BASE);
  redirect(BASE);
}

export type SaveResult = { ok: true; status: "answered" | "hold" | "empty"; version: number } | { ok: false; code: string };

/**
 * 回答の自動保存。expected＝画面が持っている版（別の端末で先に保存されていれば CONFLICT）。
 * 値の検証・保存可否（解放済みのクエストか）はサーバー（RPC）が判定する。
 */
export async function saveAnswer(key: string, value: unknown, hold: boolean, expected: number): Promise<SaveResult> {
  if (typeof key !== "string" || !ITEM_KEY.test(key) || !Number.isInteger(expected) || expected < 0) return { ok: false, code: "INVALID_REQUEST" };
  const supabase = await guard();
  const { data, error } = await supabase.rpc("discovery_save_answer", { p_key: key, p_value: value ?? null, p_hold: hold === true, p_expected: expected });
  if (error || !data) return { ok: false, code: errorCode(error) };
  const r = data as { status: "answered" | "hold" | "empty"; version: number };
  return { ok: true, status: r.status, version: r.version };
}

/** クエストの完了（必須回答の充足はサーバーが判定。未達なら記録せず、未達項目を表示する） */
export async function completeQuest(formData: FormData) {
  const n = Number(formData.get("quest"));
  if (!Number.isInteger(n) || n < 1 || n > 10) redirect(`${BASE}?error=INVALID_REQUEST`);
  const supabase = await guard();
  const { data, error } = await supabase.rpc("discovery_complete_quest", { p_quest: n });
  if (error) redirect(`${BASE}/quest/${n}?error=${errorCode(error)}`);
  const r = (data ?? {}) as { missing?: unknown[]; cleared_now?: boolean };
  if (Array.isArray(r.missing) && r.missing.length > 0) redirect(`${BASE}/quest/${n}?error=DISCOVERY_QUEST_INCOMPLETE`);
  revalidatePath(BASE, "layout");
  // クリア演出は HOME が記録（最後に見た工程数）から判定して再生する
  redirect(BASE);
}

/** BOOK の生成（内容はサーバーが本人の回答から作る。画面からは内容を受け取らない） */
export async function generateBook() {
  const supabase = await guard();
  const { data, error } = await supabase.rpc("discovery_book_generate");
  if (error) redirect(`${BASE}/book?error=${errorCode(error)}`);
  const v = Number((data as { version_no?: number } | null)?.version_no);
  revalidatePath(`${BASE}/book`);
  redirect(`${BASE}/book?v=${Number.isInteger(v) ? v : ""}`);
}

/** BOOK の内容を本人が確認し、保存を確定する（Q10 の完了条件） */
export async function confirmBook(formData: FormData) {
  const v = Number(formData.get("version"));
  if (!Number.isInteger(v) || v < 1) redirect(`${BASE}/book?error=INVALID_REQUEST`);
  const supabase = await guard();
  const { error } = await supabase.rpc("discovery_book_confirm", { p_version: v });
  if (error) redirect(`${BASE}/book?v=${v}&error=${errorCode(error)}`);
  revalidatePath(`${BASE}/book`);
  redirect(`${BASE}/book?v=${v}&ok=confirmed`);
}
