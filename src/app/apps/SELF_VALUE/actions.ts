"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requirePage } from "@/lib/access";
import { errorCode } from "@/lib/errors";
import { SV_BASE, isYm } from "@/features/self-value/content";

const UUID = z.string().uuid();
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const back = (f: FormData, fallback: string) => {
  const b = str(f, "back");
  return b.startsWith(`${SV_BASE}`) && !b.includes("//") ? b : fallback;
};
const withParam = (url: string, key: string, value: string) => `${url}${url.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(value)}`;

async function guard(path: string) {
  await requirePage({ kind: "app", code: "SELF_VALUE" }, path);
  return createClient();
}

function logData(f: FormData) {
  return {
    counterpart: str(f, "counterpart"), kind: str(f, "kind") || "direct", content: str(f, "content"), amount: str(f, "amount"),
    received_on: str(f, "received_on"), recognized_on: str(f, "recognized_on"), related_goal: str(f, "related_goal"),
    next_meet_on: str(f, "next_meet_on"), memo: str(f, "memo"), commitment: str(f, "commitment"), commit_due: str(f, "commit_due"),
    share_scope: "private",
  };
}
function stageData(f: FormData) {
  return {
    practiced_on: str(f, "practiced_on"), content: str(f, "rei_content"), channel: str(f, "channel"), applied: str(f, "applied"),
    growth: str(f, "growth"), achieved_goal: str(f, "achieved_goal"), result: str(f, "result"), achieved_on: str(f, "achieved_on"),
    next_meet_on: str(f, "stage_next_meet_on"),
  };
}

/** 新規登録（client_key で再送信しても二重登録しない）。一の礼を同時に記録できる */
export async function createLog(f: FormData) {
  const supabase = await guard(`${SV_BASE}/logs/new`);
  const key = UUID.safeParse(str(f, "client_key"));
  if (!key.success) redirect(`${SV_BASE}/logs/new?error=INVALID_REQUEST`);
  const { data, error } = await supabase.rpc("sv_save_log", { p_id: null, p_client_key: key.data, p_data: logData(f) });
  if (error) redirect(`${SV_BASE}/logs/new?error=${errorCode(error)}`);
  const id = (data as { id: string; duplicate_request?: boolean }).id;
  if (f.get("with_rei1") === "on" && !(data as { duplicate_request?: boolean }).duplicate_request) {
    const s = await supabase.rpc("sv_record_stage", { p_log: id, p_stage: 1, p_data: stageData(f) });
    if (s.error) redirect(`${SV_BASE}/logs/${id}?error=${errorCode(s.error)}`);
  }
  revalidatePath(SV_BASE, "layout");
  redirect(`${SV_BASE}/logs/${id}?ok=${encodeURIComponent("登録")}`);
}

export async function updateLog(f: FormData) {
  const id = UUID.safeParse(str(f, "id"));
  if (!id.success) redirect(`${SV_BASE}/logs?error=INVALID_REQUEST`);
  const supabase = await guard(`${SV_BASE}/logs/${id.data}`);
  const { error } = await supabase.rpc("sv_save_log", { p_id: id.data, p_client_key: null, p_data: logData(f) });
  revalidatePath(SV_BASE, "layout");
  redirect(`${SV_BASE}/logs/${id.data}?${error ? `error=${errorCode(error)}&edit=1` : `ok=${encodeURIComponent("修正")}`}`);
}

export async function recordStage(f: FormData) {
  const id = UUID.safeParse(str(f, "id"));
  const stage = z.coerce.number().int().min(1).max(3).safeParse(f.get("stage"));
  if (!id.success || !stage.success) redirect(`${SV_BASE}/logs?error=INVALID_REQUEST`);
  const supabase = await guard(`${SV_BASE}/logs/${id.data}`);
  const { error } = await supabase.rpc("sv_record_stage", { p_log: id.data, p_stage: stage.data, p_data: stageData(f) });
  revalidatePath(SV_BASE, "layout");
  const label = ["", "一の礼", "二の礼", "三の礼"][stage.data];
  redirect(`${SV_BASE}/logs/${id.data}?${error ? `error=${errorCode(error)}&open=${stage.data}` : `ok=${encodeURIComponent(label)}`}#rei${stage.data}`);
}

export async function clearStage(f: FormData) {
  const id = UUID.safeParse(str(f, "id"));
  const stage = z.coerce.number().int().min(1).max(3).safeParse(f.get("stage"));
  if (!id.success || !stage.success) redirect(`${SV_BASE}/logs?error=INVALID_REQUEST`);
  const supabase = await guard(`${SV_BASE}/logs/${id.data}`);
  const { error } = await supabase.rpc("sv_clear_stage", { p_log: id.data, p_stage: stage.data });
  revalidatePath(SV_BASE, "layout");
  redirect(`${SV_BASE}/logs/${id.data}?${error ? `error=${errorCode(error)}` : `ok=${encodeURIComponent("取り消し")}`}`);
}

export async function setStatus(f: FormData) {
  const id = UUID.safeParse(str(f, "id"));
  const st = z.enum(["active", "on_hold", "cancelled"]).safeParse(f.get("status"));
  if (!id.success || !st.success) redirect(`${SV_BASE}/logs?error=INVALID_REQUEST`);
  const supabase = await guard(`${SV_BASE}/logs/${id.data}`);
  const { error } = await supabase.rpc("sv_set_status", { p_log: id.data, p_status: st.data, p_reason: str(f, "reason") });
  revalidatePath(SV_BASE, "layout");
  redirect(`${SV_BASE}/logs/${id.data}?${error ? `error=${errorCode(error)}` : `ok=${encodeURIComponent("状態の変更")}`}`);
}

export async function deleteLog(f: FormData) {
  const id = UUID.safeParse(str(f, "id"));
  if (!id.success) redirect(`${SV_BASE}/logs?error=INVALID_REQUEST`);
  const supabase = await guard(`${SV_BASE}/logs/${id.data}`);
  const { error } = await supabase.rpc("sv_delete_log", { p_log: id.data });
  revalidatePath(SV_BASE, "layout");
  if (error) redirect(`${SV_BASE}/logs/${id.data}?error=${errorCode(error)}`);
  redirect(`${SV_BASE}/logs?ok=${encodeURIComponent("削除")}`);
}

export async function addPractice(f: FormData) {
  const id = UUID.safeParse(str(f, "id"));
  if (!id.success) redirect(`${SV_BASE}/logs?error=INVALID_REQUEST`);
  const supabase = await guard(`${SV_BASE}/logs/${id.data}`);
  const { error } = await supabase.rpc("sv_add_practice", { p_log: id.data, p_date: str(f, "practiced_on") || null, p_note: str(f, "note") });
  revalidatePath(SV_BASE, "layout");
  redirect(`${SV_BASE}/logs/${id.data}?${error ? `error=${errorCode(error)}` : `ok=${encodeURIComponent("実践記録")}`}#practice`);
}

export async function deletePractice(f: FormData) {
  const id = UUID.safeParse(str(f, "id"));
  const pid = UUID.safeParse(str(f, "practice_id"));
  if (!id.success || !pid.success) redirect(`${SV_BASE}/logs?error=INVALID_REQUEST`);
  const supabase = await guard(`${SV_BASE}/logs/${id.data}`);
  const { error } = await supabase.rpc("sv_delete_practice", { p_id: pid.data });
  revalidatePath(SV_BASE, "layout");
  redirect(`${SV_BASE}/logs/${id.data}?${error ? `error=${errorCode(error)}` : `ok=${encodeURIComponent("実践記録の削除")}`}#practice`);
}

export async function setGoal(f: FormData) {
  const ym = str(f, "ym");
  const raw = str(f, "target");
  const target = raw === "" ? null : Number(raw);
  const dest = back(f, `${SV_BASE}?ym=${ym}`);
  if (!isYm(ym) || (target !== null && (!Number.isInteger(target) || target < 0 || target > 1000))) redirect(withParam(dest, "error", "INVALID_REQUEST"));
  const supabase = await guard(SV_BASE);
  const { error } = await supabase.rpc("sv_set_goal", { p_ym: ym, p_target: target });
  revalidatePath(SV_BASE, "layout");
  redirect(withParam(dest, error ? "error" : "ok", error ? errorCode(error) : "目標"));
}

export async function saveReflection(f: FormData) {
  const ym = str(f, "ym");
  if (!isYm(ym)) redirect(`${SV_BASE}/reflection?error=INVALID_REQUEST`);
  const supabase = await guard(`${SV_BASE}/reflection`);
  const answers = Object.fromEntries(["q1", "q2", "q3", "q4"].map((k) => [k, str(f, k).slice(0, 4000)]));
  const submit = f.get("intent") === "submit";
  const { error } = await supabase.rpc("sv_save_reflection", { p_ym: ym, p_answers: answers, p_ai_memo: str(f, "ai_memo"), p_submit: submit });
  revalidatePath(SV_BASE, "layout");
  redirect(`${SV_BASE}/reflection?ym=${ym}&${error ? `error=${errorCode(error)}` : `ok=${encodeURIComponent(submit ? "提出" : "下書き")}`}`);
}
