import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { hasApp01Consent, loadStageRows, signedVisionUrls } from "@/features/app01/data";
import { isOwnVisionKey, stageStates, visionImages } from "@/features/app01/logic";
import { desiresFrom, imagesFor, isDesireId, normalizeVisionInputs } from "@/features/app01/v2";
import { BackToBoard, VisionAssist, VisionImages } from "@/features/app01/vision-board";

/** 願望ごとの画像生成アシスト（STEP02〜05）と完成画像の登録・管理（STEP06） */
export default async function VisionDesirePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isDesireId(id)) notFound();
  const access = await requirePage({ kind: "app", code: "APP01" }, `/apps/APP01/vision/${id}`);
  const supabase = await createClient();
  if (!(await hasApp01Consent(supabase))) redirect("/apps/APP01");
  const rows = await loadStageRows(supabase);
  if (stageStates(rows)[3] === "locked") redirect("/apps/APP01/vision");
  const desires = desiresFrom(rows.find((r) => r.stage_no === 1)?.answers);
  const desire = desires.find((d) => d.id === id);
  if (!desire) {
    return (
      <>
        <div className="notice warn">この願望は LEVEL01 で削除・変更された可能性があります。登録済みの画像は削除されずに残っています。</div>
        <BackToBoard />
      </>
    );
  }
  const all = visionImages(rows.find((r) => r.stage_no === 3)?.answers ?? {}).filter((i) => isOwnVisionKey(i.key, access.user_id!));
  const mine = imagesFor(id, all, desires).map((x) => x.img);
  const [{ data: ws }, urls] = await Promise.all([
    supabase.from("app01_vision_workspace").select("inputs, prompt, updated_at").eq("desire_id", id).maybeSingle(),
    signedVisionUrls(supabase, mine.map((i) => i.key)),
  ]);
  const inputs = normalizeVisionInputs(ws?.inputs);

  return (
    <>
      <div className="a1-head">
        <p className="ls-eyebrow">VISION BOARD｜画像生成アシスト</p>
        <h1>{desire.name}</h1>
        <p>{desire.priority ? `優先したい願望 ${desire.priority}` : desire.source}｜未来の場面を具体化して、ChatGPT に渡す文章を作りましょう。</p>
      </div>
      <ol className="v2-steps" aria-label="ビジョンボード作成の流れ">
        <li>願望を選ぶ</li><li className="on">イメージを具体化</li><li className="on">表現方法</li><li className="on">プロンプト作成</li><li className="on">ChatGPT で生成</li><li>画像を登録</li><li>ボードに反映</li><li>LIFE STORY に活用</li>
      </ol>
      <VisionAssist desire={desire} initialInputs={inputs} initialPrompt={ws?.prompt ?? ""} savedAt={ws?.updated_at ?? null} />
      <VisionImages userId={access.user_id!} desire={desire} images={mine} urls={urls} total={all.length} prompt={ws?.prompt ?? ""} />
      <div className="v2-actions" style={{ marginTop: 20 }}>
        <BackToBoard />
        <Link className="ls-btn ghost" href="/apps/APP01/vision?mode=future">MY FUTURE を見る</Link>
      </div>
    </>
  );
}
