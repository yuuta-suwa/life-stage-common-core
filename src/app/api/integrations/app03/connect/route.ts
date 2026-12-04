import { NextResponse, type NextRequest } from "next/server";
import { requireApi } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { apiError, badRequest, checkMutationRequest, readJson } from "@/lib/api";
import { validApp03LinkInput } from "@/lib/app03-link";

export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  const bad = checkMutationRequest(req); if (bad) return bad;
  const guard = await requireApi({ kind: "app", code: "APP03" });
  if ("response" in guard) return guard.response;
  if (Number(req.headers.get("Content-Length") || 0) > 4096) return badRequest();
  const input = await readJson(req) as { state?: unknown; hint?: unknown } | null;
  if (!input || !validApp03LinkInput(input.state, input.hint)) return badRequest();
  const db = await createClient();
  const { data, error } = await db.rpc("issue_app03_link_proof", { p_state: input.state, p_token_hint: input.hint });
  if (error) return apiError(error);
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
