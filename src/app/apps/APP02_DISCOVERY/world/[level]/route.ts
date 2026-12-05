import { NextResponse, type NextRequest } from "next/server";
import { requireApi } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { loadProgress } from "@/features/discovery/data";
import { allowedImageLevels, fileNameOf } from "@/features/discovery/progress";

/**
 * 進捗ビジュアルの配信（DISCOVERY の利用権限がある本人だけ）。
 * - 画像は非公開ストレージ（discovery-private）にあり、本人の権限で取得する。読める段階は DB の RLS が決める
 *   （到達済み＋事前読み込み用の次の 1 段階。100% COMPLETE は正式修了後だけ）。ここでも同じ条件を確認する（二重の確認）。
 * - 未認可・範囲外は区別しない一般的な 404（存在を示さない）。
 */
const notFound = () => new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(req: NextRequest, { params }: { params: Promise<{ level: string }> }) {
  const g = await requireApi({ kind: "app", code: "APP02_DISCOVERY" });
  if ("response" in g) return notFound();
  const { level: raw } = await params;
  if (!/^(10|[0-9])$/.test(raw)) return notFound();
  const level = Number(raw);
  const supabase = await createClient();
  const { progress } = await loadProgress(supabase);
  if (!progress || !allowedImageLevels(progress).includes(level)) return notFound();
  const small = req.nextUrl.searchParams.get("w") === "960";
  const { data, error } = await supabase.storage.from("discovery-private").download(`progress/${fileNameOf(level, small)}`);
  if (error || !data) return notFound();
  return new NextResponse(new Uint8Array(await data.arrayBuffer()), {
    headers: {
      "Content-Type": "image/webp",
      // 本人のブラウザだけに短時間保存（共有キャッシュには載せない）
      "Cache-Control": "private, max-age=600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
