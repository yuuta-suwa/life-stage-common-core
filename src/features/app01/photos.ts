/**
 * APP01 ビジュアル Ver.2.1：写実的な写真素材（Pexels・Pexels License：商用可・クレジット不要・改変可）。
 * - 写真は `public/app01/photo/{name}.webp`（標準）と `{name}@2.webp`（高精細端末用）。
 * - タイトル・質問・ボタンは写真に焼き込まず HTML で描画する。
 * - 写真は象徴的な演出であり、本人の願望・経験として扱わない（本人の未来画像は VISION BOARD の登録画像だけ）。
 * - 出典（Pexels の写真 ID）は docs/APP01_VISUAL_V21.md の素材一覧に記録。
 */
export type Photo = { name: string; alt: string; pos?: string };

export const photoSrc = (p: Photo) => `/app01/photo/${p.name}.webp`;
/** 実ファイルの幅：キービジュアル（home・l01〜l10）は 1280／2560px、カードは 640／1200px */
const isKey = (p: Photo) => p.name === "home" || /^l\d\d$/.test(p.name);
export const photoSrcSet = (p: Photo) =>
  p.name === "route" ? "/app01/photo/route.webp 1600w, /app01/photo/route@2.webp 2560w" : isKey(p) ? `/app01/photo/${p.name}.webp 1280w, /app01/photo/${p.name}@2.webp 2560w` : `/app01/photo/${p.name}.webp 640w, /app01/photo/${p.name}@2.webp 1200w`;

export const HOME_PHOTO: Photo = { name: "home", alt: "海の上に広がる、雲間から差し込む朝の光", pos: "50% 45%" };

/** 各ステージのキービジュアル（ステージごとに独立。使い回さない） */
export const STAGE_PHOTOS: Record<number, Photo & { theme: string }> = {
  1: { name: "l01", alt: "大きな窓から外の景色を望む、自然光の差し込む白い部屋", pos: "50% 50%", theme: "人生には、まだ知らない可能性が広がっている。" },
  2: { name: "l02", alt: "電卓を使いながらノートに計画を書き込む手元", pos: "50% 55%", theme: "望む暮らしを実現するために必要な経済的条件を理解する。" },
  3: { name: "l03", alt: "白い壁に並ぶ額装された写真", pos: "50% 50%", theme: "自分が望む未来を、実際に体験しているように感じる。" },
  4: { name: "l04", alt: "窓辺の光が差し込む静かなテーブルと開いたノート", pos: "50% 45%", theme: "自分は何のために、その人生を実現したいのか。" },
  5: { name: "l05", alt: "地平線まで続く一本の道と青空", pos: "50% 60%", theme: "自分が望む未来と、現在地との差を理解する。" },
  6: { name: "l06", alt: "扉の向こうから差し込むあたたかな光", pos: "50% 55%", theme: "自分が挑戦する理由を、自分の意思で明確にする。" },
  7: { name: "l07", alt: "明るいオフィスで意見を交わすチーム", pos: "50% 45%", theme: "自分の人生の可能性を広げる力を理解する。" },
  8: { name: "l08", alt: "光の差し込む白い階段", pos: "50% 50%", theme: "これから自分がどのように成長していくのか。" },
  9: { name: "l09", alt: "開いたカレンダーとペン", pos: "50% 50%", theme: "未来の願望を、実現に向けた具体的な目標へ変換する。" },
  10: { name: "l10", alt: "柔らかな光の中で開かれた一冊の本", pos: "50% 50%", theme: "自分が望む人生を、自分自身の意思で描き切る。" },
};

/** LEVEL01：願望の発想を広げるためのカテゴリー（本人の願望ではなく、考えるきっかけ） */
export const DESIRE_CATEGORIES: (Photo & { title: string; hint: string })[] = [
  { name: "d-home", alt: "日差しの中の住まい", title: "住まい・暮らし", hint: "どんな場所で、どんな毎日を過ごしたい？" },
  { name: "d-travel", alt: "飛行機の窓から見える雲と大地", title: "世界への旅", hint: "行ってみたい場所、見てみたい景色は？" },
  { name: "d-people", alt: "家族で囲む食卓", title: "大切な人との時間", hint: "誰と、どんな時間を分かち合いたい？" },
  { name: "d-work", alt: "仲間と仕事に取り組む場面", title: "仕事・事業への挑戦", hint: "どんな仕事で、誰の役に立ちたい？" },
  { name: "d-hobby", alt: "アトリエで絵を描く人", title: "趣味・経験", hint: "心から夢中になれることは？" },
  { name: "d-society", alt: "地域で活動するボランティア", title: "社会への価値提供", hint: "社会や次の世代に何を届けたい？" },
  { name: "d-growth", alt: "本を広げて学ぶ人", title: "自分自身の成長", hint: "どんな自分になっていたい？" },
  { name: "d-achieve", alt: "木漏れ日の差す一本道", title: "人生で成し遂げたいこと", hint: "人生を振り返ったとき、何をやり遂げていたい？" },
];

/** LEVEL02：未来家計簿の支出カテゴリーの写真カード */
export const BUDGET_CARDS: (Photo & { title: string; hint: string })[] = [
  { name: "b-housing", alt: "日の差し込むリビング", title: "住まい", hint: "住居費・光熱費・家具" },
  { name: "b-food", alt: "朝の光の中の食卓", title: "食事", hint: "日々の食事・外食" },
  { name: "b-travel", alt: "飛行機の窓からの景色", title: "旅行", hint: "国内外の旅・移動" },
  { name: "b-health", alt: "海辺で瞑想する人", title: "健康", hint: "運動・医療・休養" },
  { name: "b-education", alt: "本を読む子ども", title: "教育・学び", hint: "子どもの教育・自己投資" },
  { name: "b-family", alt: "家族で過ごすキッチン", title: "大切な人との生活", hint: "家族・贈り物・交際" },
];

/** LEVEL07：6大能力が実際に使われている場面（能力の名称・定義は stages.ts の承認済みの内容） */
export const CAPABILITY_PHOTOS: Record<string, Photo & { scene: string }> = {
  attraction: { name: "c-attract", alt: "人と人が出会い、語り合う場面", scene: "人との出会い、信頼関係、価値提供の場面" },
  recruitment: { name: "c-activate", alt: "共通の目的を持つ仲間が集うミーティング", scene: "共通の目的を持つ仲間が集い、主体的に活動する場面" },
  education: { name: "c-teach", alt: "ワークショップで説明する講師と参加者", scene: "知識や経験を相手に伝え、理解を支援する場面" },
  development: { name: "c-develop", alt: "先輩が後輩の仕事を支援する場面", scene: "一人ひとりの成長を支援する場面" },
  operations: { name: "c-operate", alt: "チームで協力して仕事を進める場面", scene: "チームで協力し、継続的に成果を生み出す場面" },
  management: { name: "c-manage", alt: "会議で方針を話し合う場面", scene: "人材・資金・時間を活用し、価値を創造する場面" },
};

/** LEVEL08：LIFE STAGE 1.0〜5.0 の写真（段階の名称は stages.ts の承認済みの内容） */
export const LIFE_STAGE_PHOTOS: Record<string, Photo & { scene: string }> = {
  "1.0": { name: "s-1", alt: "窓辺でノートに向き合う人", scene: "自分を知り、人生を設計する" },
  "2.0": { name: "s-2", alt: "図書館で一緒に学ぶ二人", scene: "目的を共有し、学びながら成長する" },
  "3.0": { name: "s-3", alt: "仲間と資料を確認しながら働く場面", scene: "基礎を実践し、成果を生み出す" },
  "4.0": { name: "s-4", alt: "人前で発表する人", scene: "応用し、再現できる形にする" },
  "5.0": { name: "s-5", alt: "多くの人が参加するワークショップ", scene: "人を育て、運営し、経営する" },
};
