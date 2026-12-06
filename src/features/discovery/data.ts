import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { parseProgress, type DiscoveryProgress } from "./progress";
import {
  parseAnswers, parseBook, parseConditions, parseOutline, parseProfile, parseScreen,
  type Answers, type Book, type Condition, type Outline, type Profile, type Screen,
} from "./content";
import { errorCode } from "@/lib/errors";

/** 進捗の読み込み。失敗時は 0% と見せない（記録が消えたように見せない） */
export async function loadProgress(supabase: SupabaseClient): Promise<{ progress: DiscoveryProgress | null; error: boolean }> {
  const { data, error } = await supabase.rpc("discovery_progress");
  if (error) return { progress: null, error: true };
  const progress = parseProgress(data);
  return { progress, error: !progress };
}


/** 教材の目次（解放済みのクエストの画面だけ）。失敗時は null（教材を表示しない。回答は失われない） */
export async function loadOutline(supabase: SupabaseClient): Promise<Outline | null> {
  const { data, error } = await supabase.rpc("discovery_outline");
  if (error) return null;
  return parseOutline(data);
}

/** 画面の教材と本人の回答。未解放は code=DISCOVERY_PREVIOUS_QUEST_INCOMPLETE */
export async function loadScreen(supabase: SupabaseClient, key: string): Promise<{ screen: Screen; answers: Answers } | { code: string }> {
  const { data, error } = await supabase.rpc("discovery_screen", { p_key: key });
  if (error) return { code: errorCode(error) };
  return parseScreen(data) ?? { code: "DISCOVERY_CONTENT_UNAVAILABLE" };
}

export async function loadAnswers(supabase: SupabaseClient): Promise<Answers | null> {
  const { data, error } = await supabase.rpc("discovery_my_answers");
  return error ? null : parseAnswers(data);
}

export async function loadQuestStatus(supabase: SupabaseClient, quest: number) {
  const { data, error } = await supabase.rpc("discovery_quest_status", { p_quest: quest });
  if (error || !data) return null;
  const r = data as { cleared?: boolean; unlocked?: boolean; missing?: unknown };
  return { cleared: r.cleared === true, unlocked: r.unlocked === true, missing: Array.isArray(r.missing) ? r.missing.map(String) : [] };
}

export async function loadConditions(supabase: SupabaseClient): Promise<Condition[] | null> {
  const { data, error } = await supabase.rpc("discovery_conditions");
  return error ? null : parseConditions(data);
}

export async function loadProfile(supabase: SupabaseClient): Promise<Profile | null> {
  const { data, error } = await supabase.rpc("discovery_profile");
  return error ? null : parseProfile(data);
}

/** 本人の BOOK の版（新しい順。RLS で本人の行だけ） */
export async function loadBooks(supabase: SupabaseClient): Promise<Book[] | null> {
  const { data, error } = await supabase
    .from("discovery_books")
    .select("version_no, content_version, generated_at, confirmed_at, snapshot")
    .order("version_no", { ascending: false })
    .limit(50);
  if (error) return null;
  return (data ?? []).map(parseBook).filter((b): b is Book => !!b);
}

/** ビジョンボード画像の短時間の署名付き URL（Storage の RLS：本人の APP01 フォルダ・APP01 権限がある場合のみ。取得できなければ空） */
export async function loadVisionUrls(supabase: SupabaseClient, keys: string[]): Promise<Record<string, string>> {
  if (!keys.length) return {};
  const { data, error } = await supabase.storage.from("user-files").createSignedUrls(keys.slice(0, 60), 60 * 30);
  if (error || !data) return {};
  const out: Record<string, string> = {};
  for (const d of data) if (d.path && d.signedUrl && !d.error) out[d.path] = d.signedUrl;
  return out;
}
