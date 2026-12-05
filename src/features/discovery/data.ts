import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { parseProgress, type DiscoveryProgress } from "./progress";

/** 進捗の読み込み。失敗時は 0% と見せない（記録が消えたように見せない） */
export async function loadProgress(supabase: SupabaseClient): Promise<{ progress: DiscoveryProgress | null; error: boolean }> {
  const { data, error } = await supabase.rpc("discovery_progress");
  if (error) return { progress: null, error: true };
  const progress = parseProgress(data);
  return { progress, error: !progress };
}
