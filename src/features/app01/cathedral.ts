import type { StageRow } from "./logic";

/**
 * THE CATHEDRAL OF MY LIFE｜人生設計の大聖堂（クエスト進捗連動型ビジュアル Ver.1.0）
 *
 * - 進捗の唯一の情報源は既存の `app01_stage_answers.first_confirmed_at`（初回確定日時）。大聖堂専用の進捗は持たない。
 * - 進捗率 ＝ 初回クリア済みステージ数 ÷ 10 × 100。XP は既存の xp()（初回確定 1 件につき 100XP）と同じ規則。
 * - 表示・演出・再読み込み・再編集では増えない（読み取りのみ）。修了後の再編集で大聖堂は取り壊さない（初回確定日時は消えない）。
 * - 大聖堂は特定の宗教を示すものではなく、人生設計を築き上げることの象徴。
 * - 画像には文字を入れない。進捗率・XP・メッセージは HTML で重ねる。
 */

/**
 * 仮素材フラグ。現在の 11 枚は発注者の参考画像（一覧画像）から切り出した低解像度（576×432）の仮素材。
 * 本番用の高精細素材（4096×3072 目標）に差し替えたら false にする（表示枠の上限と「仮素材」表示が外れる）。
 */
export const CATHEDRAL_PROVISIONAL = true;

export type CathedralLevel = {
  /** 0〜10（初回クリア済みステージ数） */
  level: number;
  pct: number;
  en: string;
  /** 大聖堂の状態 */
  state: string;
  /** 対応するステージ（0 は開始前） */
  stageNo: number | null;
  stageEn: string;
  stageJa: string;
  message: string;
  /** 新たに完成する建築部分（建築演出で光を当てる高さの目安。画像の上端からの割合 0〜1） */
  buildFrom: number;
  alt: string;
};

export const CATHEDRAL: CathedralLevel[] = [
  { level: 0, pct: 0, en: "THE BEGINNING", state: "建築前・設計図", stageNo: null, stageEn: "", stageJa: "人生設計のはじまり", message: "これから、あなただけの人生を描く旅が始まります。", buildFrom: 0.75, alt: "山並みを望む敷地に、大聖堂の建築範囲が示されている" },
  { level: 1, pct: 10, en: "THE FOUNDATION", state: "基礎工事完成", stageNo: 1, stageEn: "DISCOVER YOUR DESIRES", stageJa: "願望の発見", message: "あなたの願望が、人生設計の礎となりました。", buildFrom: 0.7, alt: "石造りの基礎が完成した敷地" },
  { level: 2, pct: 20, en: "THE PILLARS", state: "土台と柱の建築", stageNo: 2, stageEn: "FUTURE LIFE BUDGET", stageJa: "未来の暮らしの設計", message: "望む暮らしを支えるための条件が、形になり始めました。", buildFrom: 0.45, alt: "基礎の上に石の柱が立ち始めた大聖堂" },
  { level: 3, pct: 30, en: "THE VISION", state: "下層の壁とアーチ", stageNo: 3, stageEn: "MY VISION BOARD", stageJa: "理想の未来の可視化", message: "あなたが望む未来が、目に見える形になりました。", buildFrom: 0.35, alt: "柱と下層の壁、最初のアーチが現れた大聖堂" },
  { level: 4, pct: 40, en: "THE PURPOSE", state: "主構造の形成", stageNo: 4, stageEn: "LIFE PURPOSE", stageJa: "人生の目的の明確化", message: "あなたが大切にしたい人生の目的が、明確になりました。", buildFrom: 0.15, alt: "中央の大きなアーチと主要な構造が形成された大聖堂" },
  { level: 5, pct: 50, en: "THE STRUCTURE", state: "中央空間の形成", stageNo: 5, stageEn: "REALITY GAP ANALYSIS", stageJa: "理想と現実の分析", message: "理想の未来に向けて、何を変える必要があるのかが見えてきました。", buildFrom: 0.12, alt: "外壁と中央の大空間が形になった大聖堂" },
  { level: 6, pct: 60, en: "THE DETERMINATION", state: "屋根と塔の建築", stageNo: 6, stageEn: "PAIN & REWARD", stageJa: "挑戦する理由の確立", message: "あなたが挑戦する理由が、より明確になりました。", buildFrom: 0.08, alt: "屋根と塔の建築が始まった大聖堂" },
  { level: 7, pct: 70, en: "THE POWER", state: "建物全体の形成", stageNo: 7, stageEn: "SIX CORE CAPABILITIES", stageJa: "必要な能力の理解", message: "これから磨いていきたい力が、見えてきました。", buildFrom: 0.05, alt: "建物全体が形になり、塔が高く伸びる大聖堂" },
  { level: 8, pct: 80, en: "THE GROWTH", state: "ステンドグラス・装飾", stageNo: 8, stageEn: "LIFE STAGE GROWTH PATH", stageJa: "成長のロードマップ", message: "あなたの未来と、これからの成長がつながりました。", buildFrom: 0.05, alt: "尖塔とステンドグラスが取り付けられた大聖堂" },
  { level: 9, pct: 90, en: "THE FINAL DESIGN", state: "最終仕上げ", stageNo: 9, stageEn: "MY LIFE ROADMAP", stageJa: "目標と期限の設定", message: "あなたの人生の目的地と、そこへ向かう最初の一歩が決まりました。", buildFrom: 0.05, alt: "最終仕上げが行われている、ほぼ完成した大聖堂" },
  { level: 10, pct: 100, en: "THE FINAL DISCOVERY", state: "大聖堂完成", stageNo: 10, stageEn: "THE FINAL DISCOVERY", stageJa: "人生設計の完成", message: "あなたが描いてきた人生が、一つの設計として完成しました。", buildFrom: 0, alt: "朝の光に照らされ、扉が開かれた完成した大聖堂" },
];

export const cathedralSrc = (level: number) => `/app01/cathedral/cathedral-${String(Math.max(0, Math.min(10, level)) * 10).padStart(3, "0")}.webp`;

/** 既存の進捗から大聖堂の状態を求める（読み取りのみ） */
export function cathedralProgress(rows: Pick<StageRow, "stage_no" | "first_confirmed_at">[]) {
  const cleared = rows.filter((r) => r.first_confirmed_at && r.stage_no >= 1 && r.stage_no <= 10);
  const count = new Set(cleared.map((r) => r.stage_no)).size;
  const level = Math.min(10, count);
  return { count: level, pct: level * 10, xp: level * 100, maxXp: 1000, info: CATHEDRAL[level] };
}

/** ステージごとの初回クリア日（建築の軌跡用） */
export function clearDates(rows: Pick<StageRow, "stage_no" | "first_confirmed_at">[]): Record<number, string | null> {
  const out: Record<number, string | null> = {};
  for (const r of rows) out[r.stage_no] = r.first_confirmed_at ?? null;
  return out;
}
