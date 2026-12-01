"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requirePage } from "@/lib/access";
import { errorCode } from "@/lib/errors";
import { A0, APP00_CONSENT_VERSION, CURRICULUM_VERSION, DAILY_QUESTIONS, type Answers, type Discovery } from "@/features/app00/content";

type R<T = object> = ({ ok: true } & T) | { ok: false; code: string };
const NO = z.number().int().min(1).max(15);
const UUID = z.string().uuid();
const fail = (error: unknown) => ({ ok: false as const, code: errorCode(error) });

async function guard(path = A0) {
  const access = await requirePage({ kind: "app", code: "APP00" }, path);
  return { access, supabase: await createClient() };
}
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/* ---------- 旅の開始・設定 ---------- */
export async function startJourney(f: FormData) {
  const { supabase } = await guard(`${A0}/onboarding`);
  if (f.get("consent") !== "on") redirect(`${A0}/onboarding?step=privacy&error=CONSENT_REQUIRED`);
  const { error } = await supabase.rpc("a0_save_profile", { p_data: { consent_version: APP00_CONSENT_VERSION, opening_seen: true } });
  if (error) redirect(`${A0}/onboarding?step=privacy&error=${errorCode(error)}`);
  revalidatePath(A0, "layout");
  redirect(f.get("measure") === "on" ? `${A0}/growth?measure=start&first=1` : `${A0}?welcome=1`);
}

export async function markOpeningSeen(): Promise<R> {
  const { supabase } = await guard();
  const { error } = await supabase.rpc("a0_save_profile", { p_data: { opening_seen: true } });
  return error ? fail(error) : { ok: true };
}

export async function setFlag(flag: string): Promise<R> {
  if (!/^[a-z0-9_]{1,40}$/.test(flag)) return { ok: false, code: "INVALID_REQUEST" };
  const { supabase } = await guard();
  const { error } = await supabase.rpc("a0_save_profile", { p_data: { flag } });
  return error ? fail(error) : { ok: true };
}

export async function saveSettings(f: FormData) {
  const { supabase } = await guard(`${A0}/settings`);
  const { error } = await supabase.rpc("a0_save_profile", { p_data: { reduce_motion: f.get("reduce_motion") === "on", sound_on: f.get("sound_on") === "on" } });
  revalidatePath(A0, "layout");
  redirect(`${A0}/settings?${error ? `error=${errorCode(error)}` : "ok=1"}`);
}

/* ---------- QUEST ---------- */
export type SaveResult = { ok: true; updatedAt: string; status: string } | { ok: false; code: string; server?: { answers: Answers; discovery: Discovery; treasure: string; updatedAt: string } };

async function serverCopy(supabase: Awaited<ReturnType<typeof createClient>>, no: number) {
  const { data } = await supabase.from("a0_quests").select("answers, discovery, treasure, updated_at").eq("quest_no", no).maybeSingle();
  return data ? { answers: data.answers as Answers, discovery: data.discovery as Discovery, treasure: data.treasure as string, updatedAt: String(data.updated_at) } : undefined;
}

export async function saveQuest(no: number, answers: Answers | null, step: string | null, expected: string | null): Promise<SaveResult> {
  if (!NO.safeParse(no).success || (answers !== null && (typeof answers !== "object" || Array.isArray(answers)))) return { ok: false, code: "INVALID_REQUEST" };
  const { supabase } = await guard(`${A0}/quest/${no}`);
  const { data, error } = await supabase.rpc("a0_save_quest", { p_no: no, p_answers: answers, p_step: step, p_expected: expected });
  if (error) {
    const code = errorCode(error);
    return { ok: false, code, server: code === "CONFLICT" ? await serverCopy(supabase, no) : undefined };
  }
  const r = data as { updated_at: string; status: string };
  return { ok: true, updatedAt: String(r.updated_at), status: r.status };
}

export async function saveDiscovery(no: number, discovery: Discovery | null, treasure: string | null, expected: string | null): Promise<SaveResult> {
  if (!NO.safeParse(no).success) return { ok: false, code: "INVALID_REQUEST" };
  const { supabase } = await guard(`${A0}/quest/${no}`);
  const { data, error } = await supabase.rpc("a0_save_discovery", { p_no: no, p_discovery: discovery, p_treasure: treasure, p_expected: expected });
  if (error) {
    const code = errorCode(error);
    return { ok: false, code, server: code === "CONFLICT" ? await serverCopy(supabase, no) : undefined };
  }
  const r = data as { updated_at: string; status: string };
  return { ok: true, updatedAt: String(r.updated_at), status: r.status };
}

export async function setHold(no: number, hold: boolean): Promise<R> {
  if (!NO.safeParse(no).success) return { ok: false, code: "INVALID_REQUEST" };
  const { supabase } = await guard();
  const { error } = await supabase.rpc("a0_set_hold", { p_no: no, p_hold: hold });
  revalidatePath(A0, "layout");
  return error ? fail(error) : { ok: true };
}

export async function confirmQuest(no: number): Promise<R<{ version: number; firstTime: boolean }>> {
  if (!NO.safeParse(no).success) return { ok: false, code: "INVALID_REQUEST" };
  const { supabase } = await guard(`${A0}/quest/${no}`);
  const { data, error } = await supabase.rpc("a0_confirm_quest", { p_no: no });
  revalidatePath(A0, "layout");
  if (error) return fail(error);
  const r = data as { version: number; first_time?: boolean };
  return { ok: true, version: r.version, firstTime: Boolean(r.first_time) };
}

/* ---------- VICTORY JOURNEY ---------- */
const Victory = z.object({
  category: z.enum(["achievement", "challenge", "overcome", "contribution", "continuation", "growth"]),
  period: z.enum(["childhood", "student", "adult", "present"]),
  age_label: z.string().max(40).default(""),
  title: z.string().trim().min(1).max(200),
  action: z.string().max(2000).default(""),
  result: z.string().max(2000).default(""),
  strength: z.string().max(500).default(""),
  included: z.boolean().optional(),
});
export async function saveVictory(id: string | null, clientKey: string | null, data: unknown): Promise<R<{ id: string }>> {
  const v = Victory.safeParse(data);
  if (!v.success || (id && !UUID.safeParse(id).success) || (clientKey && !UUID.safeParse(clientKey).success)) return { ok: false, code: v.success ? "INVALID_REQUEST" : "REQUIRED_MISSING" };
  const { supabase } = await guard(`${A0}/victory`);
  const { data: r, error } = await supabase.rpc("a0_save_victory", { p_id: id, p_client_key: id ? null : clientKey ?? randomUUID(), p_data: v.data });
  revalidatePath(`${A0}/victory`);
  return error ? fail(error) : { ok: true, id: (r as { id: string }).id };
}
export async function deleteVictory(id: string): Promise<R> {
  if (!UUID.safeParse(id).success) return { ok: false, code: "INVALID_REQUEST" };
  const { supabase } = await guard(`${A0}/victory`);
  const { error } = await supabase.rpc("a0_delete_victory", { p_id: id });
  revalidatePath(`${A0}/victory`);
  return error ? fail(error) : { ok: true };
}
export async function reorderVictories(ids: string[]): Promise<R> {
  if (!Array.isArray(ids) || ids.length > 300 || !ids.every((i) => UUID.safeParse(i).success)) return { ok: false, code: "INVALID_REQUEST" };
  const { supabase } = await guard(`${A0}/victory`);
  const { error } = await supabase.rpc("a0_reorder_victories", { p_ids: ids });
  return error ? fail(error) : { ok: true };
}
export async function saveJourney(template: string | null, reflection: Record<string, string> | null): Promise<R> {
  if (template && !["stairway", "journey", "roots", "ascent"].includes(template)) return { ok: false, code: "INVALID_REQUEST" };
  const { supabase } = await guard(`${A0}/victory`);
  const { error } = await supabase.rpc("a0_save_journey", { p_template: template, p_reflection: reflection });
  return error ? fail(error) : { ok: true };
}
export async function confirmJourney(): Promise<R<{ version: number }>> {
  const { supabase } = await guard(`${A0}/victory`);
  const { data, error } = await supabase.rpc("a0_confirm_journey");
  revalidatePath(A0, "layout");
  return error ? fail(error) : { ok: true, version: (data as { version: number }).version };
}

/* ---------- DAILY VICTORY・SELF COMMITMENT・30 DAYS ---------- */
export async function addDaily(f: FormData) {
  const { supabase } = await guard(`${A0}/daily`);
  const answers = Object.fromEntries(DAILY_QUESTIONS.map((q) => [q.key, str(f, q.key).slice(0, 2000)]));
  const key = UUID.safeParse(str(f, "client_key"));
  const { error } = await supabase.rpc("a0_add_daily", { p_client_key: key.success ? key.data : randomUUID(), p_date: str(f, "on_date") || null, p_answers: answers });
  revalidatePath(`${A0}/daily`);
  redirect(`${A0}/daily?${error ? `error=${errorCode(error)}` : "ok=1"}`);
}
export async function deleteDaily(f: FormData) {
  const { supabase } = await guard(`${A0}/daily`);
  const id = UUID.safeParse(str(f, "id"));
  const { error } = id.success ? await supabase.rpc("a0_delete_daily", { p_id: id.data }) : { error: { message: "INVALID_REQUEST" } };
  revalidatePath(`${A0}/daily`);
  redirect(`${A0}/daily?${error ? `error=${errorCode(error)}` : "ok=deleted"}`);
}
export async function saveCommitment(f: FormData) {
  const { supabase } = await guard(`${A0}/commitment`);
  const id = UUID.safeParse(str(f, "id"));
  const data = { promise: str(f, "promise"), reason: str(f, "reason"), due_on: str(f, "due_on"), condition: str(f, "condition"),
    result: str(f, "result"), learning: str(f, "learning"), improvement: str(f, "improvement") };
  const key = UUID.safeParse(str(f, "client_key"));
  const { error } = await supabase.rpc("a0_save_commitment", { p_id: id.success ? id.data : null, p_client_key: id.success ? null : key.success ? key.data : randomUUID(), p_data: data });
  revalidatePath(`${A0}/commitment`);
  redirect(`${A0}/commitment?${error ? `error=${errorCode(error)}` : "ok=1"}`);
}
export async function deleteCommitment(f: FormData) {
  const { supabase } = await guard(`${A0}/commitment`);
  const id = UUID.safeParse(str(f, "id"));
  const { error } = id.success ? await supabase.rpc("a0_delete_commitment", { p_id: id.data }) : { error: { message: "INVALID_REQUEST" } };
  revalidatePath(`${A0}/commitment`);
  redirect(`${A0}/commitment?${error ? `error=${errorCode(error)}` : "ok=deleted"}`);
}
export async function savePractice(f: FormData) {
  const { supabase } = await guard(`${A0}/practice`);
  const day = z.coerce.number().int().min(1).max(30).safeParse(f.get("day"));
  if (!day.success) redirect(`${A0}/practice?error=INVALID_REQUEST`);
  const { error } = await supabase.rpc("a0_save_practice", { p_day: day.data, p_date: str(f, "practiced_on") || null, p_note: str(f, "note") });
  revalidatePath(`${A0}/practice`);
  redirect(`${A0}/practice?${error ? `error=${errorCode(error)}` : `ok=${day.data}`}#day-${day.data}`);
}

/* ---------- 3 SCORE ---------- */
export async function saveScore(f: FormData) {
  const timing = z.enum(["start", "end", "app01_end"]).safeParse(f.get("timing"));
  if (!timing.success) redirect(`${A0}/growth?error=INVALID_REQUEST`);
  const { supabase } = await guard(`${A0}/growth`);
  const answers = Array.from({ length: 15 }, (_, i) => Number(f.get(`s${i}`)));
  const { error } = await supabase.rpc("a0_save_score", { p_timing: timing.data, p_answers: answers });
  revalidatePath(`${A0}/growth`);
  redirect(`${A0}/growth?${error ? `error=${errorCode(error)}&measure=${timing.data}` : `ok=${timing.data}`}`);
}

/* ---------- FINAL DISCOVERY・BOOK・NEXT JOURNEY ---------- */
export async function confirmFinal(f: FormData) {
  const { supabase } = await guard(`${A0}/final`);
  const { error } = await supabase.rpc("a0_confirm_final", { p_text: str(f, "final_text") });
  revalidatePath(A0, "layout");
  if (error) redirect(`${A0}/final?error=${errorCode(error)}`);
  redirect(`${A0}/finale`);
}

export async function saveBookVersion(f: FormData) {
  const { supabase } = await guard(`${A0}/book`);
  const { buildBook } = await import("@/features/app00/book");
  const book = await buildBook(supabase);
  const { error } = await supabase.rpc("a0_save_book_version", { p_snapshot: book, p_note: str(f, "note") });
  revalidatePath(`${A0}/book`);
  redirect(`${A0}/book?view=history&${error ? `error=${errorCode(error)}` : "ok=1"}`);
}

/** NEXT JOURNEY：本人が内容を確認し同意したときだけ APP01 へ確定スナップショットを渡す（APP01 の入力は上書きしない） */
export async function handoffToApp01(f: FormData) {
  const { supabase } = await guard(`${A0}/next`);
  if (f.get("consent") !== "on") redirect(`${A0}/next?error=CONSENT_REQUIRED`);
  const { buildHandoff } = await import("@/features/app00/book");
  const payload = await buildHandoff(supabase, randomUUID(), APP00_CONSENT_VERSION, CURRICULUM_VERSION);
  if (!payload) redirect(`${A0}/next?error=QUEST_LOCKED`);
  const snap = await supabase.rpc("confirm_snapshot", { p_app_code: "APP00", p_snapshot_type: "self_discovery", p_schema_version: "1.0", p_payload: payload });
  if (snap.error) redirect(`${A0}/next?error=${errorCode(snap.error)}`);
  const id = (snap.data as { snapshot_id: string }).snapshot_id;
  const tr = await supabase.rpc("request_transfer", { p_source_snapshot_id: id, p_target_app: "APP01", p_schema_version: "1.0", p_consent_version: APP00_CONSENT_VERSION });
  if (tr.error) redirect(`${A0}/next?error=${errorCode(tr.error)}`);
  const st = (tr.data as { status: string; error?: string }).status;
  redirect(`${A0}/next?handoff=${st === "succeeded" ? "ok" : "failed"}`);
}

/** BOOK の共有：本人が選んだ章だけを、その時点の内容で担当メンターに共有（初期は未選択） */
export async function shareBook(f: FormData) {
  const { supabase } = await guard(`${A0}/book`);
  const grantee = UUID.safeParse(str(f, "grantee"));
  const chapters = f.getAll("chapter").map((c) => Number(c)).filter((n) => Number.isInteger(n) && n >= 1 && n <= 20);
  if (!grantee.success || !chapters.length) redirect(`${A0}/book?view=share&error=INVALID_REQUEST`);
  const { buildBook } = await import("@/features/app00/book");
  const book = await buildBook(supabase);
  const scope = { kind: "app00_book", owner_name: book.owner_name, chapters: book.chapters.filter((c) => chapters.includes(c.no)) };
  const { error } = await supabase.rpc("create_share", { p_grantee_id: grantee.data, p_app_code: "APP00", p_resource_type: "app00_book", p_resource_id: null, p_scope: scope, p_permission: "read", p_expires_at: null });
  revalidatePath(`${A0}/book`);
  redirect(`${A0}/book?view=share&${error ? `error=${errorCode(error)}` : "ok=shared"}`);
}
export async function revokeBookShare(f: FormData) {
  const { supabase } = await guard(`${A0}/book`);
  const id = UUID.safeParse(str(f, "id"));
  const { error } = id.success ? await supabase.rpc("revoke_share", { p_share_id: id.data }) : { error: { message: "INVALID_REQUEST" } };
  revalidatePath(`${A0}/book`);
  redirect(`${A0}/book?view=share&${error ? `error=${errorCode(error)}` : "ok=revoked"}`);
}
