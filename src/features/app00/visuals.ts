import type { SceneId } from "./content";

/**
 * 章（CHAPTER）ごとの実写キービジュアルの差し込み口（Ver.2.0 §07・§17）。
 * 画像は ChatGPT 画像生成等で制作し、public/app00/key/ に置いて src を設定すると、SVG の風景の上に重ねて表示される。
 * 未設定（null）の間は、章ごとに異なる SVG の風景を表示する（同じ背景の使い回しはしない）。
 * 画像に文字・ボタンを焼き込まない（UI の文字は HTML で描画）。制作指示は docs/APP00_VISUAL_ASSETS.md。
 */
export const KEY_VISUALS: Record<SceneId, { src: string | null; alt: string }> = {
  dawn: { src: null, alt: "夜明け前の静かな窓辺" },
  awakening: { src: null, alt: "朝の自然光が差し込む窓辺" },
  roots: { src: null, alt: "深く根を張る大樹と、記憶の写真や手紙" },
  roman: { src: null, alt: "広い海と未来の地平線" },
  legacy: { src: null, alt: "人と人とのつながりと、未来へ広がる温かな光" },
  summit: { src: null, alt: "完成した人生の本と、未来へ続く光" },
  book: { src: null, alt: "上質な革装丁の人生の本" },
};
