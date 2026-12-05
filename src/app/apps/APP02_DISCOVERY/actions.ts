"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { errorCode } from "@/lib/errors";
import { BASE } from "@/features/discovery/progress";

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

/** 本人による修了の確認（10 工程すべて完了が条件。サーバーが判定） */
export async function completeDiscovery() {
  const supabase = await guard();
  const { error } = await supabase.rpc("discovery_complete");
  if (error) redirect(`${BASE}?error=${errorCode(error)}`);
  revalidatePath(BASE);
  redirect(BASE);
}
