"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requirePage } from "@/lib/access";
import { errorCode } from "@/lib/errors";
import { isOwnVisionKey, visionImages, type Answers, type VisionImage } from "@/features/app01/logic";
import { MAX_VISION_IMAGES, isDesireId, normalizeVisionInputs } from "@/features/app01/v2";
import { refreshBlueprintIfCompleted } from "@/features/app01/blueprint";

const BASE = "/apps/APP01";


async function guard() {
  const access = await requirePage({ kind: "app", code: "APP01" }, `${BASE}/vision`);
  return { access, supabase: await createClient() };
}

export type VisionResult = { ok: true; images?: VisionImage[]; updatedAt?: string } | { ok: false; code: string };

/** 画像生成アシストの入力途中の内容を保存（ChatGPT へ移動しても失わない）。回答の確定状態には影響しない */
export async function saveVisionWorkspace(desireId: string, inputs: unknown, prompt: string): Promise<VisionResult> {
  const { supabase } = await guard();
  if (!isDesireId(desireId) || typeof prompt !== "string") return { ok: false, code: "INVALID_REQUEST" };
  const { data, error } = await supabase.rpc("app01_save_vision_workspace", {
    p_desire_id: desireId, p_inputs: normalizeVisionInputs(inputs), p_prompt: prompt.slice(0, 6000),
  });
  if (error) return { ok: false, code: errorCode(error) };
  return { ok: true, updatedAt: (data as { updated_at?: string })?.updated_at };
}

const text = (n: number) => z.string().max(n).optional();
const opSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("add"), key: z.string().max(300), desire_id: z.string().max(40), caption: text(200), prompt: text(1500) }),
  z.object({
    type: z.literal("update"), key: z.string().max(300),
    fields: z.object({ caption: text(200), desire_id: z.string().max(40).optional(), when: text(100), who: text(500), feeling: text(500) }),
  }),
  z.object({ type: z.literal("remove"), key: z.string().max(300) }),
  z.object({ type: z.literal("move"), key: z.string().max(300), dir: z.union([z.literal(-1), z.literal(1)]) }),
  z.object({ type: z.literal("main"), key: z.string().max(300) }),
]);
export type VisionOp = z.infer<typeof opSchema>;

/**
 * ビジョンボード画像の登録・差し替え・並び替え・削除・メイン画像の設定。
 * 毎回サーバー側で最新の LEVEL03 を読み込んでから1件の操作を適用する（別端末での変更を上書きしない）。
 * LEVEL03 が確定済みなら、変更後にそのまま確定し直す（画像の変更で他のステージを要確認にしない）。
 */
export async function visionImageOp(raw: VisionOp): Promise<VisionResult> {
  const { access, supabase } = await guard();
  const parsed = opSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, code: "INVALID_REQUEST" };
  const op = parsed.data;
  if (!isOwnVisionKey(op.key, access.user_id!)) return { ok: false, code: "INVALID_REQUEST" };
  if ((op.type === "add" || (op.type === "update" && op.fields.desire_id)) && !isDesireId(op.type === "add" ? op.desire_id : op.fields.desire_id)) {
    return { ok: false, code: "INVALID_REQUEST" };
  }

  const { data: row } = await supabase.from("app01_stage_answers").select("answers, status, first_confirmed_at")
    .eq("user_id", access.user_id!).eq("stage_no", 3).maybeSingle();
  const answers = ((row?.answers ?? {}) as Answers);
  let images = visionImages(answers);
  const at = images.findIndex((i) => i.key === op.key);

  switch (op.type) {
    case "add": {
      if (at >= 0) return { ok: true, images };
      if (images.length >= MAX_VISION_IMAGES) return { ok: false, code: "VISION_LIMIT" };
      const first = !images.some((i) => i.desire_id === op.desire_id);
      images = [...images, {
        key: op.key, desire_id: op.desire_id, caption: op.caption ?? "", ...(op.prompt ? { prompt: op.prompt } : {}),
        ...(first ? { main: true } : {}), added_at: new Date().toISOString(),
      }];
      break;
    }
    case "update":
      if (at < 0) return { ok: false, code: "NOT_FOUND" };
      images = images.map((img, i) => (i === at ? { ...img, ...Object.fromEntries(Object.entries(op.fields).filter(([, v]) => v !== undefined)) } : img));
      break;
    case "remove":
      if (at < 0) return { ok: true, images };
      images = images.filter((_, i) => i !== at);
      break;
    case "move": {
      // 同じ願望の画像の中で前後を入れ替える
      const same = images.map((img, i) => ({ img, i })).filter((x) => (x.img.desire_id ?? "") === (images[at]?.desire_id ?? ""));
      const pos = same.findIndex((x) => x.i === at);
      const to = same[pos + op.dir];
      if (at < 0 || !to) return { ok: true, images };
      const next = [...images];
      [next[at], next[to.i]] = [next[to.i], next[at]];
      images = next;
      break;
    }
    case "main": {
      if (at < 0) return { ok: false, code: "NOT_FOUND" };
      const did = images[at].desire_id;
      images = images.map((img, i) => {
        if (img.desire_id !== did) return img;
        const { main: _m, ...rest } = img;
        void _m;
        return i === at ? { ...rest, main: true } : rest;
      });
      break;
    }
  }

  const { error } = await supabase.rpc("app01_save_draft", { p_stage: 3, p_answers: { ...answers, images } });
  if (error) return { ok: false, code: errorCode(error) };
  if (row?.status === "confirmed" && row.first_confirmed_at) {
    const { error: e2 } = await supabase.rpc("app01_confirm_stage", { p_stage: 3 });
    if (e2) return { ok: false, code: errorCode(e2) };
    const r = await refreshBlueprintIfCompleted(supabase);
    if (!r.ok) return { ok: false, code: r.code };
  }
  // 回答から外した後でファイルを消す（保存に失敗したときは画像を残す）
  if (op.type === "remove") await supabase.storage.from("user-files").remove([op.key]);
  revalidatePath(BASE, "layout");
  return { ok: true, images };
}
