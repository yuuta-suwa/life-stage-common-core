import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { requireApi } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { loadProgress } from "@/features/discovery/data";
import { allowedImageLevels, fileNameOf } from "@/features/discovery/progress";

/**
 * 進捗ビジュアルの配信（DISCOVERY の利用権限がある本人だけ）。
 * - 到達済みの段階＋事前読み込み用の次の 1 段階だけを返す。100% COMPLETE は正式修了後だけ。
 * - 未認可・範囲外は区別しない一般的な 404（存在を示さない）。
 */
const DIR = path.join(process.cwd(), "assets", "app02", "discovery", "progress");
const notFound = () => new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(req: NextRequest, { params }: { params: Promise<{ level: string }> }) {
  const g = await requireApi({ kind: "app", code: "APP02_DISCOVERY" });
  if ("response" in g) return notFound();
  const { level: raw } = await params;
  if (!/^(10|[0-9])$/.test(raw)) return notFound();
  const level = Number(raw);
  const { progress } = await loadProgress(await createClient());
  if (!progress || !allowedImageLevels(progress).includes(level)) return notFound();
  const small = req.nextUrl.searchParams.get("w") === "960";
  try {
    const body = await readFile(path.join(DIR, fileNameOf(level, small)));
    return new NextResponse(new Uint8Array(body), {
      headers: {
        "Content-Type": "image/webp",
        // 本人のブラウザだけに短時間保存（共有キャッシュには載せない）
        "Cache-Control": "private, max-age=600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return notFound();
  }
}
