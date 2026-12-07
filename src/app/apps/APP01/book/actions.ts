"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requirePage } from "@/lib/access";
import { errorCode } from "@/lib/errors";
import { normalizeDeck, normalizeWork, type WorkKind } from "@/features/app01/book-works";

export type WorkResult = { ok: true; version?: number; status?: string } | { ok: false; code: string };
const isKind = (k: unknown): k is WorkKind => k === "statement" || k === "principles" || k === "presentation";

async function guard(kind: WorkKind) {
  await requirePage({ kind: "app", code: "APP01" }, `/apps/APP01/book/${kind}`);
  return createClient();
}

/** 自動保存（本人の回答・プレゼン設定）。サーバー側で設問 ID と長さを検証する */
export async function saveBookWork(kind: WorkKind, raw: unknown): Promise<WorkResult> {
  if (!isKind(kind)) return { ok: false, code: "INVALID_REQUEST" };
  const supabase = await guard(kind);
  const content = kind === "presentation" ? { pages: normalizeDeck(raw) } : normalizeWork(kind, raw);
  const { data, error } = await supabase.rpc("app01_save_book_work", { p_kind: kind, p_content: content });
  if (error) return { ok: false, code: errorCode(error) };
  return { ok: true, status: (data as { status?: string })?.status };
}

/** 本人による確定（版を上げて履歴に残す） */
export async function confirmBookWork(kind: WorkKind): Promise<WorkResult> {
  if (!isKind(kind)) return { ok: false, code: "INVALID_REQUEST" };
  const supabase = await guard(kind);
  const { data, error } = await supabase.rpc("app01_confirm_book_work", { p_kind: kind });
  if (error) return { ok: false, code: errorCode(error) };
  revalidatePath("/apps/APP01/book");
  revalidatePath(`/apps/APP01/book/${kind}`);
  revalidatePath("/apps/APP01/book/presentation");
  return { ok: true, version: (data as { version?: number })?.version };
}
