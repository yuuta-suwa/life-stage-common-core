import type { SceneId } from "./content";
import { QUEST_PHOTOS, SCENE_PHOTOS, a0Src, a0SrcSet, type A0Photo } from "./photos";

/**
 * 背景（Ver.2.1）：絵本風の SVG の風景を廃止し、場面・QUEST ごとの写真を全面に敷く。
 * - quest を渡すと、その QUEST 固有のキービジュアルを使う（全 QUEST で同じ背景を使い回さない）。
 * - 写真の上に、読みやすさのためのアイボリーの薄い膜（.a0-veil）を重ねる。文字は HTML。
 * - ゆっくりしたズーム（Ken Burns）は .a0-still（演出 OFF）と prefers-reduced-motion で停止する。
 */
export function Landscape({ scene, quest, className = "" }: { scene: SceneId; quest?: number; className?: string }) {
  const p: A0Photo = (quest && QUEST_PHOTOS[quest]) || SCENE_PHOTOS[scene];
  return (
    <div className={`a0-landscape a0-scene-${scene} ${className}`} aria-hidden="true" data-photo={p.name}>
      {/* eslint-disable-next-line @next/next/no-img-element -- 静的 WebP を srcset で出し分け（画像最適化サーバー不使用・費用 0） */}
      <img className="a0-photo" src={a0Src(p)} srcSet={a0SrcSet(p)} sizes="100vw" alt="" decoding="async" fetchPriority="high"
        style={p.pos ? { objectPosition: p.pos } : undefined} />
    </div>
  );
}
