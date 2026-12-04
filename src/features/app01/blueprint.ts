import "server-only";
import { randomUUID } from "node:crypto";
import { errorCode } from "@/lib/errors";
import type { createClient } from "@/lib/supabase/server";
import { BlueprintIncompleteError, buildBlueprint, stageStates } from "./logic";
import { answersByStage, loadBlueprintState, loadLatestConfirmed, loadStageRows } from "./data";

type Client = Awaited<ReturnType<typeof createClient>>;

/** 最新の確定内容から MY LIFE BLUEPRINT（完成版スナップショット）を作る */
export async function createBlueprintSnapshot(supabase: Client) {
  const confirmed = answersByStage(await loadLatestConfirmed(supabase));
  try {
    const payload = buildBlueprint(confirmed, randomUUID());
    const { error } = await supabase.rpc("confirm_snapshot", {
      p_app_code: "APP01", p_snapshot_type: "life_blueprint", p_schema_version: "1.0", p_payload: payload,
    });
    if (error) return { ok: false as const, code: errorCode(error) };
    return { ok: true as const };
  } catch (e) {
    if (e instanceof BlueprintIncompleteError) return { ok: false as const, code: "BLUEPRINT_INCOMPLETE", missing: e.missing };
    throw e;
  }
}

/**
 * 修了後（LEVEL10 確定済み）に個別のステージを更新したとき、MY LIFE BLUEPRINT（成果物）を最新の確定内容で作り直す。
 * 旧版は superseded として保持され、APP02 側には「更新のお知らせ」として伝わる（APP02 の計画は上書きしない）。
 */
export async function refreshBlueprintIfCompleted(supabase: Client) {
  const states = stageStates(await loadStageRows(supabase));
  const { snapshot } = await loadBlueprintState(supabase);
  if (!snapshot || states[10] !== "confirmed") return { ok: true as const };
  return createBlueprintSnapshot(supabase);
}
