import type { StageRow } from "./logic";

/**
 * MY LIFE BLUEPRINT｜人生設計の本（クエスト進捗連動型ビジュアル。Ver.1.0 の「大聖堂」から発注者提供の画像へ変更）
 *
 * - 進捗の唯一の情報源は既存の `app01_stage_answers.first_confirmed_at`（初回確定日時）。大聖堂専用の進捗は持たない。
 * - 進捗率 ＝ 初回クリア済みステージ数 ÷ 10 × 100。XP は既存の xp()（初回確定 1 件につき 100XP）と同じ規則。
 * - 表示・演出・再読み込み・再編集では増えない（読み取りのみ）。修了後の再編集で大聖堂は取り壊さない（初回確定日時は消えない）。
 * - 本が開き、設計図から理想の世界が立ち上がっていく様子で、人生設計を築き上げることを表す。
 * - 画像には文字を入れない。進捗率・XP・メッセージは HTML で重ねる。
 */

/**
 * 仮素材フラグ。2026-12-05 に発注者提供の「MY LIFE BLUEPRINT」11 枚（1672×941・16:9）へ差し替え済みのため false。
 * 画像には発注者のデザインとして進捗率・タイトルの文字が含まれる（正確な値は HTML でも表示する）。
 */
export const CATHEDRAL_PROVISIONAL = false;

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
  { level: 0, pct: 0, en: "THE BEGINNING", state: "設計図の本（閉じた本）", stageNo: null, stageEn: "", stageJa: "人生設計のはじまり", message: "これから、あなただけの人生を描く旅が始まります。", buildFrom: 0.75, alt: "机の上に置かれた、閉じた MY LIFE BLUEPRINT の本" },
  { level: 1, pct: 10, en: "THE FOUNDATION", state: "本が開き、設計図が浮かぶ", stageNo: 1, stageEn: "DISCOVER YOUR DESIRES", stageJa: "願望の発見", message: "あなたの願望が、人生設計の礎となりました。", buildFrom: 0.7, alt: "開いた本から、道と家並みの設計図が光の線で浮かび上がる" },
  { level: 2, pct: 20, en: "THE PILLARS", state: "設計図が立体になる", stageNo: 2, stageEn: "FUTURE LIFE BUDGET", stageJa: "未来の暮らしの設計", message: "望む暮らしを支えるための条件が、形になり始めました。", buildFrom: 0.45, alt: "本の上で設計図が立体になり、木々や建物の輪郭が現れる" },
  { level: 3, pct: 30, en: "THE VISION", state: "理想の暮らしが見える", stageNo: 3, stageEn: "MY VISION BOARD", stageJa: "理想の未来の可視化", message: "あなたが望む未来が、目に見える形になりました。", buildFrom: 0.35, alt: "本の上に理想の家・山・湖の景色と、家族や旅の写真が浮かぶ" },
  { level: 4, pct: 40, en: "THE PURPOSE", state: "人生の目的が輝く", stageNo: 4, stageEn: "LIFE PURPOSE", stageJa: "人生の目的の明確化", message: "あなたが大切にしたい人生の目的が、明確になりました。", buildFrom: 0.15, alt: "本の中央に光り輝く都が現れ、家族・健康・学び・旅の象徴が並ぶ" },
  { level: 5, pct: 50, en: "THE STRUCTURE", state: "理想への橋が架かる", stageNo: 5, stageEn: "REALITY GAP ANALYSIS", stageJa: "理想と現実の分析", message: "理想の未来に向けて、何を変える必要があるのかが見えてきました。", buildFrom: 0.12, alt: "現在の街から理想の都へ、設計図の橋が架かり始める" },
  { level: 6, pct: 60, en: "THE DETERMINATION", state: "橋と街並みが形になる", stageNo: 6, stageEn: "PAIN & REWARD", stageJa: "挑戦する理由の確立", message: "あなたが挑戦する理由が、より明確になりました。", buildFrom: 0.08, alt: "橋と街並みが実体になり、理想の都へ道がつながる" },
  { level: 7, pct: 70, en: "THE POWER", state: "街全体が色づく", stageNo: 7, stageEn: "SIX CORE CAPABILITIES", stageJa: "必要な能力の理解", message: "これから磨いていきたい力が、見えてきました。", buildFrom: 0.05, alt: "橋の両側の街並みが色づき、灯りがともる" },
  { level: 8, pct: 80, en: "THE GROWTH", state: "庭園と噴水が広がる", stageNo: 8, stageEn: "LIFE STAGE GROWTH PATH", stageJa: "成長のロードマップ", message: "あなたの未来と、これからの成長がつながりました。", buildFrom: 0.05, alt: "庭園・噴水・湖が広がり、ほとんどが形になる" },
  { level: 9, pct: 90, en: "THE FINAL DESIGN", state: "ほぼすべてが完成", stageNo: 9, stageEn: "MY LIFE ROADMAP", stageJa: "目標と期限の設定", message: "あなたの人生の目的地と、そこへ向かう最初の一歩が決まりました。", buildFrom: 0.05, alt: "本の上の世界がほぼすべて完成し、黄金の光に包まれる" },
  { level: 10, pct: 100, en: "THE FINAL DISCOVERY", state: "MY LIFE BLUEPRINT 完成", stageNo: 10, stageEn: "THE FINAL DISCOVERY", stageJa: "人生設計の完成", message: "あなたが描いてきた人生が、一つの設計として完成しました。", buildFrom: 0, alt: "青空の下、花と光に満ちた理想の世界が本の上に完成する" },
];

export const cathedralSrc = (level: number) => `/app01/cathedral/cathedral-${String(Math.max(0, Math.min(10, level)) * 10).padStart(3, "0")}.webp`;
/** 960px 版と原寸（1672px）版の srcset */
export const cathedralSrcSet = (level: number) => `${cathedralSrc(level).replace(".webp", "-960.webp")} 960w, ${cathedralSrc(level)} 1672w`;
export const CATHEDRAL_SIZE = { width: 1672, height: 941 };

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
