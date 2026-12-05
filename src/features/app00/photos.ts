import { BOOK_CHAPTERS, type SceneId, type SectionId } from "./content";

/**
 * APP00 ビジュアル Ver.2.1（THE DISCOVERY OF MY LIFE）の写真素材。
 * - Pexels（Pexels License：商用利用可・クレジット不要・改変可）。出典 ID は docs/APP00_VISUAL_V21.md。
 * - `public/app00/photo/{name}.webp`（標準）と `{name}@2.webp`（高精細端末用）。
 * - 文字・ボタンは写真に焼き込まず HTML で重ねる。写真は象徴的な演出であり、本人の経験・人生として扱わない。
 * - ChatGPT 等で制作した素材に差し替える場合は、同じファイル名で置き換えるだけで反映される（docs/APP00_VISUAL_V21.md の制作指示）。
 */
export type A0Photo = { name: string; alt: string; pos?: string };

const KEY = new Set(["dawn"]);
const isKey = (p: A0Photo) => KEY.has(p.name) || /^(q\d\d|ch-|vj-)/.test(p.name);
export const a0Src = (p: A0Photo) => `/app00/photo/${p.name}.webp`;
export const a0SrcSet = (p: A0Photo) =>
  isKey(p) ? `/app00/photo/${p.name}.webp 1600w, /app00/photo/${p.name}@2.webp 2560w` : `/app00/photo/${p.name}.webp 640w, /app00/photo/${p.name}@2.webp 1200w`;

/** 全 15 QUEST のキービジュアル（QUEST ごとに独立）と、CLEAR の一文（指示書 §22） */
export const QUEST_PHOTOS: Record<number, A0Photo & { clear: string }> = {
  1: { name: "q01", alt: "朝の光が差し込む部屋の窓から見える街並み", pos: "50% 50%", clear: "人生の現在地が、整理されました。" },
  2: { name: "q02", alt: "柔らかな照明のプライベートシアター", pos: "50% 55%", clear: "映画から得た発見が、記録されました。" },
  3: { name: "q03", alt: "穏やかな海に沈む夕日の光", pos: "50% 50%", clear: "大切にしたい時間が、明確になりました。" },
  4: { name: "q04", alt: "テーブルに並ぶ古い手紙と写真", pos: "50% 50%", clear: "人生の記憶が、タイムラインにつながりました。" },
  5: { name: "q05", alt: "山の尾根道を歩いていく人たち", pos: "50% 60%", clear: "乗り越えてきた経験が、一つの軌跡になりました。" },
  6: { name: "q06", alt: "感謝のカードを書く手元", pos: "50% 50%", clear: "大切な人とのつながりが、見えるようになりました。" },
  7: { name: "q07", alt: "ろうそくの灯るリビングでくつろぐ時間", pos: "50% 50%", clear: "自分の欲求への理解が、深まりました。" },
  8: { name: "q08", alt: "重厚な書斎の机と椅子", pos: "50% 55%", clear: "大切な価値観が、整理されました。" },
  9: { name: "q09", alt: "明るいデスクでノートに考えを書き出す手元", pos: "50% 45%", clear: "思考・感情・行動の関係が、つながりました。" },
  10: { name: "q10", alt: "庭で子どもたちに植物の手入れを教える年配の男性", pos: "50% 40%", clear: "大切にしたい在り方が、記録されました。" },
  11: { name: "q11", alt: "カーテンを開け、部屋に光を迎え入れる人", pos: "50% 50%", clear: "新しい可能性が、広がりました。" },
  12: { name: "q12", alt: "夕暮れの空に浮かぶ気球と広い大地", pos: "50% 50%", clear: "未来への浪漫が、見えるようになりました。" },
  13: { name: "q13", alt: "設計図とスケッチが広がるデザインデスク", pos: "50% 50%", clear: "自分らしい人生の条件が、整理されました。" },
  14: { name: "q14", alt: "仲間と一緒に木を植える人たち", pos: "50% 45%", clear: "未来に残したい価値が、明確になりました。" },
  15: { name: "q15", alt: "自然光の中で開かれた一冊の本", pos: "50% 50%", clear: "あなた自身の人生の本が、完成しました。" },
};

/** 5 CHAPTER のキービジュアル（CHAPTER ごとに異なる世界観） */
export const CHAPTER_PHOTOS: Record<SectionId, A0Photo & { label: string; world: string }> = {
  awakening: { name: "ch-awakening", alt: "カーテン越しに差し込む朝の光", pos: "50% 40%", label: "PROLOGUE", world: "新しい朝、自分の人生を見つめる時間" },
  roots: { name: "ch-roots", alt: "箱に収められた古い家族写真", pos: "50% 50%", label: "CHAPTER 01", world: "人生の記憶と経験をたどるドキュメンタリー" },
  roman: { name: "ch-roman", alt: "朝の大地に浮かぶたくさんの気球", pos: "50% 50%", label: "CHAPTER 02", world: "現実の世界に広がる、未知の可能性" },
  legacy: { name: "ch-legacy", alt: "苗木を植える仲間たちの手", pos: "50% 50%", label: "CHAPTER 03", world: "人とのつながり、社会、次の世代への貢献" },
  discovery: { name: "ch-discovery", alt: "温かな光の中で開かれた本", pos: "50% 50%", label: "FINAL CHAPTER", world: "自分の人生が、一冊の本として完成する" },
};

/** 背景（場面）。SVG の風景は使わず、場面ごとの写真を全面に敷く */
export const SCENE_PHOTOS: Record<SceneId, A0Photo> = {
  dawn: { name: "dawn", alt: "窓辺でカーテンを開け、朝を迎える人", pos: "50% 40%" },
  awakening: CHAPTER_PHOTOS.awakening,
  roots: CHAPTER_PHOTOS.roots,
  roman: CHAPTER_PHOTOS.roman,
  legacy: CHAPTER_PHOTOS.legacy,
  summit: CHAPTER_PHOTOS.discovery,
  book: CHAPTER_PHOTOS.discovery,
};

/** Q01：6 つの領域（設問 ID ごと） */
export const DOMAIN_PHOTOS: Record<string, A0Photo & { en: string; ja: string }> = {
  "Q01-02": { name: "d-work", alt: "資料とノートで仕事を進める手元", en: "WORK", ja: "仕事" },
  "Q01-03": { name: "d-money", alt: "手のひらの硬貨と芽吹く植物", en: "MONEY", ja: "経済" },
  "Q01-04": { name: "d-health", alt: "公園の小道を走る人", en: "HEALTH", ja: "健康" },
  "Q01-05": { name: "d-people", alt: "笑い合う仲間たち", en: "RELATIONSHIPS", ja: "人間関係" },
  "Q01-06": { name: "d-growth", alt: "シャンデリアの下の図書館", en: "GROWTH", ja: "成長" },
  "Q01-07": { name: "d-time", alt: "壁に掛かった時計", en: "TIME", ja: "時間" },
};

/** Q02：4 作品それぞれの象徴写真（作品の画像・ポスター・出演者の写真は使わない） */
export const MOVIE_PHOTOS: Record<string, A0Photo & { theme: string }> = {
  六本木クラス: { name: "mv-1", alt: "夜の街に灯る飲食店の明かり", theme: "信念を貫き、仲間と夢を追う" },
  最高の人生の見つけ方: { name: "mv-2", alt: "山へ向かって続く一本道", theme: "残された時間で、本当にしたいこと" },
  "ペイ・フォワード": { name: "mv-3", alt: "差し伸べられた手と、それをつかむ手", theme: "受け取った善意を、次の人へ" },
  海賊とよばれた男: { name: "mv-4", alt: "大海原を進む大型タンカー", theme: "信頼と覚悟で、道を切り拓く" },
};

/** Q07：5 つの基本的欲求（content.ts の NEEDS の key） */
export const NEED_PHOTOS: Record<string, A0Photo> = {
  survival: { name: "n-survival", alt: "毛布にくるまり温かな飲み物を持つ手" },
  love: { name: "n-love", alt: "芝生に寝転び笑い合う仲間" },
  power: { name: "n-power", alt: "朝日に照らされた山で景色を見渡す人" },
  freedom: { name: "n-freedom", alt: "山へ続く道で両手を広げる人" },
  fun: { name: "n-fun", alt: "ピクニックで笑い合う友人たち" },
};

/** VICTORY JOURNEY の 4 テンプレート（content.ts の TEMPLATES の value） */
export const TEMPLATE_PHOTOS: Record<string, A0Photo & { mood: string }> = {
  stairway: { name: "vj-stairway", alt: "光の差す天窓へ続く螺旋階段", mood: "経験を一段ずつ刻む階段" },
  journey: { name: "vj-journey", alt: "海へと続く道", mood: "人生の記憶をたどる旅路" },
  roots: { name: "vj-roots", alt: "大地に深く根を張る大樹", mood: "深く根を張る大樹" },
  ascent: { name: "vj-ascent", alt: "雲海の上の頂に立つ人", mood: "挑戦と成長の積み重ね" },
};

/** MISSION の設問に添える写真（Q01 は領域、Q02 は作品、Q07 は欲求） */
export function missionPhoto(questNo: number, qid: string, group?: string): (A0Photo & { caption: string }) | null {
  if (questNo === 1 && DOMAIN_PHOTOS[qid]) { const d = DOMAIN_PHOTOS[qid]; return { ...d, caption: `${d.en}｜${d.ja}` }; }
  if (questNo === 2 && group && MOVIE_PHOTOS[group]) { const m = MOVIE_PHOTOS[group]; return { ...m, caption: `${group}｜${m.theme}` }; }
  if (questNo === 7) { const k = /^Q07-([a-z]+)-/.exec(qid)?.[1]; if (k && NEED_PHOTOS[k]) return { ...NEED_PHOTOS[k], caption: group ?? "" }; }
  return null;
}

/** MY SELF DISCOVERY BOOK：各章の扉写真（その章のもとになる QUEST のキービジュアル。成長の記録は最終章の写真） */
export function chapterPhoto(no: number): A0Photo {
  const src = BOOK_CHAPTERS.find((c) => c.no === no)?.src;
  const q = src?.quests?.[0];
  return q ? QUEST_PHOTOS[q] : CHAPTER_PHOTOS.discovery;
}
