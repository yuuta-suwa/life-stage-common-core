import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePage } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { isOwnVisionKey, visionImages } from "@/features/app01/logic";
import { hasApp01Consent, loadLatestConfirmed, signedVisionUrls } from "@/features/app01/data";
import { ArtifactSheet, Unset } from "@/features/app01/artifact";
import { PrintButton } from "@/features/app00/print-button";

/** MY VISION BOARD｜画像と本人の言葉が主役のギャラリー（LEVEL03 の確定版。編集は LEVEL03 で） */
export default async function VisionArtifact() {
  const access = await requirePage({ kind: "app", code: "APP01" }, "/apps/APP01/book/vision");
  const supabase = await createClient();
  if (!(await hasApp01Consent(supabase))) redirect("/apps/APP01");
  const latest = await loadLatestConfirmed(supabase);
  const c = latest[3];
  const imgs = c ? visionImages(c.answers).filter((i) => isOwnVisionKey(i.key, access.user_id!)) : [];
  const urls = await signedVisionUrls(supabase, imgs.map((i) => i.key));
  return (
    <ArtifactSheet en="MY VISION BOARD" ja="ビジョンボード｜望む未来の暮らし・体験・仕事・家族・貢献" sources={c ? `LEVEL03 第${c.version}版` : "LEVEL03（未確定）"}
      actions={<><Link className="ls-btn ghost small" href="/apps/APP01/level/3">編集する（LEVEL03）</Link><PrintButton label="PDF で保存" /></>}>
      {imgs.length ? (
        <div className="a1-gallery">
          {imgs.map((i) => (
            <figure key={i.key}>
              {/* eslint-disable-next-line @next/next/no-img-element -- 署名付き URL（短時間）。画像最適化サービスは使わない（費用0円） */}
              {urls[i.key] ? <img src={urls[i.key]} alt={i.caption || i.desire || "ビジョンボードの画像"} loading="lazy" /> : <div style={{ aspectRatio: "4 / 3", display: "grid", placeItems: "center", background: "#eaf4fb" }}><Unset text="画像を読み込めませんでした" /></div>}
              <figcaption>
                {i.desire ? <b className="ls-serif">{i.desire}</b> : null}
                {i.caption ? <div>{i.caption}</div> : null}
                <div className="ls-small ls-sub">{[i.when && `時期：${i.when}`, i.who && `誰と：${i.who}`, i.feeling && `気持ち：${i.feeling}`].filter(Boolean).join("　")}</div>
              </figcaption>
            </figure>
          ))}
        </div>
      ) : <p><Unset text={c ? "確定した LEVEL03 に画像がありません（文章だけでも LEVEL03 は進められます）。" : "LEVEL03 を確定すると、ここにビジョンボードがまとまります。"} /></p>}
    </ArtifactSheet>
  );
}
