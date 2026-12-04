/**
 * APP01 Ver.2.0（UI・UX改善）の純粋ロジック。単体テスト対象。
 *  - 願望の一覧（LEVEL01 から自動取得・変更されない ID で管理）
 *  - ビジョン画像と願望の紐づけ・作成状況
 *  - 画像生成プロンプト（入力値とテンプレートの組み合わせ。外部 AI API は使わない）
 *  - 人生設計管理モード（修了判定・依存関係・ステージの状態表示）
 */
import { lines, str, type Answers, type StageRow, type StageState, type VisionImage } from "./logic";

// ---------------------------------------------------------------------
// 願望（LEVEL01）
// ---------------------------------------------------------------------
export type Desire = { id: string; name: string; summary: string; priority: number | null; source: string };

const DESIRE_SOURCES = [
  { key: "q1", label: "手に入れたいもの" },
  { key: "q2", label: "したい体験" },
  { key: "q3", label: "行ってみたい場所" },
  { key: "q4", label: "実現したい暮らし" },
  { key: "q5", label: "大切な人と分かち合いたいこと" },
  { key: "q6", label: "仕事や事業での挑戦" },
  { key: "q7", label: "身につけたい力" },
  { key: "q8", label: "人生で成し遂げたいこと" },
] as const;

const shorten = (s: string, n = 40) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/**
 * LEVEL01 の回答から願望の一覧を作る。
 * ID は「設問＋行の位置」（例：q9-0）で、表記を変えても同じ ID のまま（画像との紐づけが外れない）。
 * 優先願望（q9：最大3つ）を先頭に、その他の願望（q1〜q8 の各行）を続ける。
 */
export function desiresFrom(level1: Answers | undefined): Desire[] {
  if (!level1) return [];
  const out: Desire[] = lines(level1.q9).slice(0, 3).map((t, i) => ({
    id: `q9-${i}`, name: shorten(t), summary: t, priority: i + 1, source: "優先したい願望",
  }));
  for (const s of DESIRE_SOURCES) {
    lines(level1[s.key]).slice(0, 10).forEach((t, i) => {
      out.push({ id: `${s.key}-${i}`, name: shorten(t), summary: t, priority: null, source: s.label });
    });
  }
  return out;
}

export const isDesireId = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9:_-]{1,40}$/.test(v);

/** 画像が紐づく願望 ID。旧データ（願望を文字で記入）は、願望名と完全一致する場合だけ対応づける（推測で紐づけない） */
export function imageDesireId(img: VisionImage, desires: Desire[]): string | null {
  if (img.desire_id && isDesireId(img.desire_id)) return img.desire_id;
  const t = str(img.desire);
  if (!t) return null;
  return desires.find((d) => d.summary === t || d.name === t)?.id ?? null;
}

export type VisionStatus = "none" | "preparing" | "registered";
export const VISION_STATUS_LABEL: Record<VisionStatus, string> = { none: "未作成", preparing: "作成準備中", registered: "画像登録済み" };

export function visionStatus(desireId: string, images: VisionImage[], desires: Desire[], workspaceIds: Set<string>): VisionStatus {
  if (images.some((i) => imageDesireId(i, desires) === desireId)) return "registered";
  return workspaceIds.has(desireId) ? "preparing" : "none";
}

/** 願望ごとの画像（表示順：メイン画像 → 登録順） */
export function imagesFor(desireId: string, images: VisionImage[], desires: Desire[]) {
  return images
    .map((img, index) => ({ img, index }))
    .filter((x) => imageDesireId(x.img, desires) === desireId)
    .sort((a, b) => Number(Boolean(b.img.main)) - Number(Boolean(a.img.main)) || a.index - b.index);
}

/** どの願望にも紐づかない画像（願望の削除・旧データ）。無断で削除せず、再紐づけ・保持・削除を選べるようにする */
export function unlinkedImages(images: VisionImage[], desires: Desire[]) {
  return images.map((img, index) => ({ img, index })).filter((x) => imageDesireId(x.img, desires) === null);
}

// ---------------------------------------------------------------------
// 画像生成アシスト（STEP02〜04）
// ---------------------------------------------------------------------
export const SCENE_OPTIONS = ["自宅", "職場", "海外", "自然の中", "イベント会場"] as const;
export const WHO_OPTIONS = ["家族", "パートナー", "友人", "仲間・チーム", "お客様", "一人で"] as const;
export const FEELING_OPTIONS = ["幸福", "誇り", "感動", "安心", "達成感", "感謝", "自由", "喜び"] as const;
export const STYLE_OPTIONS = [
  { value: "photo", label: "写真風（リアル）" },
  { value: "cinema", label: "映画のワンシーン風" },
  { value: "illust", label: "上質なイラスト" },
  { value: "watercolor", label: "水彩画風" },
] as const;
export const SIZE_OPTIONS = [
  { value: "ipad-land", label: "iPad 横向き（4:3）", spec: "横長 4:3" },
  { value: "ipad-port", label: "iPad 縦向き（3:4）", spec: "縦長 3:4" },
  { value: "iphone", label: "iPhone 壁紙（縦長 9:19.5）", spec: "縦長 9:19.5（スマートフォン壁紙）" },
  { value: "wide", label: "MacBook・プレゼン（16:9）", spec: "横長 16:9" },
  { value: "square", label: "正方形（1:1）", spec: "正方形 1:1" },
  { value: "free", label: "自由設定", spec: "" },
] as const;
export const SELF_OPTIONS = [
  { value: "face", label: "自分の顔写真を参考にする", prompt: "添付した私の顔写真を参考に、私本人とわかる自然な表情で描いてください。" },
  { value: "body", label: "自分の全身写真を参考にする", prompt: "添付した私の全身写真を参考に、体型や雰囲気を活かして私本人として描いてください。" },
  { value: "back", label: "自分の後ろ姿を参考にする", prompt: "添付した私の写真を参考に、未来の景色を見つめる私の後ろ姿として描いてください。" },
  { value: "pov", label: "一人称視点で表現する", prompt: "私の目線から見た一人称視点の構図にしてください（私自身の顔は描かない）。" },
  { value: "none", label: "人物を表示しない", prompt: "人物は描かず、場所・物・風景だけで未来を表現してください。" },
  { value: "free", label: "自由に指定する", prompt: "" },
] as const;
export const REFERENCE_OPTIONS = ["本人写真", "希望する住居", "行きたい場所", "理想のファッション", "希望する車", "参考となる仕事風景", "理想の雰囲気を表す画像"] as const;

export type VisionInputs = {
  when?: string;
  scene?: string[]; scene_note?: string;
  who?: string[]; action?: string;
  feelings?: string[]; feeling_note?: string;
  style?: string; size?: string; size_note?: string;
  self?: string; self_note?: string;
  refs?: string[];
  extra?: string;
};

const pick = (v: unknown, max = 500) => str(v).slice(0, max);
const pickList = (v: unknown, allowed?: readonly string[]) =>
  (Array.isArray(v) ? v.map((x) => pick(x, 60)).filter(Boolean) : []).filter((x) => !allowed || allowed.includes(x)).slice(0, 12);

/** 保存された入力途中の内容を安全な形に整える（不正な値は捨てる） */
export function normalizeVisionInputs(v: unknown): VisionInputs {
  const o = (v && typeof v === "object" && !Array.isArray(v) ? v : {}) as Record<string, unknown>;
  return {
    when: pick(o.when, 100), scene: pickList(o.scene, SCENE_OPTIONS), scene_note: pick(o.scene_note),
    who: pickList(o.who, WHO_OPTIONS), action: pick(o.action), feelings: pickList(o.feelings, FEELING_OPTIONS),
    feeling_note: pick(o.feeling_note), style: pick(o.style, 20), size: pick(o.size, 20), size_note: pick(o.size_note, 100),
    self: pick(o.self, 20), self_note: pick(o.self_note), refs: pickList(o.refs, REFERENCE_OPTIONS), extra: pick(o.extra, 1000),
  };
}

const joinNote = (items: string[] | undefined, note: string | undefined) => [...(items ?? []), ...(note ? [note] : [])].join("、");

/**
 * ChatGPT に提出する画像生成プロンプト。
 * 未入力の項目は見出しごと省く（空欄や不自然な文章を出さない）。本人が選んでいない人物・願望・時期は加えない。
 */
export function buildVisionPrompt(desire: Desire, input: VisionInputs): string {
  const sections: [string, string][] = [];
  sections.push(["叶えたい願望", desire.summary]);
  if (input.when) sections.push(["実現時期", input.when]);
  const scene = joinNote(input.scene, input.scene_note);
  if (scene) sections.push(["場面・場所", scene]);
  const self = SELF_OPTIONS.find((s) => s.value === input.self);
  const noPerson = self?.value === "none";
  const who = noPerson ? "" : (input.who ?? []).join("、");
  const doing = [who && `${who}と`, input.action].filter(Boolean).join("");
  if (doing) sections.push(["誰と何をしているか", doing]);
  const feeling = joinNote(input.feelings, input.feeling_note);
  if (feeling) sections.push(["その瞬間の感情", noPerson ? `${feeling}（画面全体の雰囲気で表現）` : feeling]);
  const selfText = self?.value === "free" ? input.self_note ?? "" : self?.prompt ?? "";
  if (selfText) sections.push(["本人の表現方法", selfText]);
  const refs = (input.refs ?? []).filter((r) => !(noPerson && r === "本人写真"));
  if (refs.length) sections.push(["参考画像", `添付した画像（${refs.join("、")}）を参考にしてください。添付がない場合は文章の内容だけで表現してください。`]);
  const style = STYLE_OPTIONS.find((s) => s.value === input.style);
  if (style) sections.push(["ビジュアル表現", style.label]);
  const size = SIZE_OPTIONS.find((s) => s.value === input.size);
  const sizeText = size?.value === "free" ? input.size_note ?? "" : size?.spec ?? "";
  if (sizeText) sections.push(["画像サイズ", sizeText]);

  const usesPhoto = !noPerson && (["face", "body", "back"].includes(self?.value ?? "") || refs.includes("本人写真"));
  const rules = [
    noPerson ? "人物は描かず、願望を実現した未来の場面そのものを表現する。" : "自分自身が願望を実現した未来を体験しているように表現する。",
    "自然な光と洗練された構図にする。",
    sizeText ? "選択した画像サイズに適した構図にする。" : "",
    "重要な要素を画面中央付近に配置する。",
    "不要な文字・透かしを入れない。",
    "毎日見返したくなる、希望と期待に満ちた画像にする。",
    usesPhoto ? "本人写真を使用する場合は、添付した写真を参考にする。" : "",
  ].filter(Boolean);

  return [
    "私の叶えたい未来を表現する、ビジョンボード用の画像を1枚生成してください。",
    ...sections.map(([h, v]) => `\n■ ${h}\n${v}`),
    `\n■ 画像生成条件\n${rules.map((r) => `・${r}`).join("\n")}`,
    input.extra ? `\n■ 追加条件\n${input.extra}` : "",
  ].filter(Boolean).join("\n");
}

// ---------------------------------------------------------------------
// 人生設計管理モード
// ---------------------------------------------------------------------
/** 10ステージ修了済み（LEVEL10 を一度でも確定した）か。修了履歴は編集しても失われない */
export const isCompleted = (rows: StageRow[]) => Boolean(rows.find((r) => r.stage_no === 10)?.first_confirmed_at);

/** DB（private.app01_dependents）と同じ依存関係。編集すると「要確認」になる LEVEL */
export const STAGE_DEPENDENTS: Record<number, number[]> = { 1: [3, 4, 9], 2: [5, 9], 5: [9], 7: [9] };

/** 編集したときの影響の案内（成果物・APP02 を含む） */
export const STAGE_IMPACT: Record<number, string> = {
  1: "願望を追加・変更すると、ビジョンボード（LEVEL03）・人生の目的（LEVEL04）・目標と期限（LEVEL09）が確認候補になります。",
  2: "目標金額を変更すると、GAP 分析（LEVEL05）・目標と期限（LEVEL09）が確認候補になります。",
  3: "画像の差し替えは、画像と関連する成果物だけが更新されます。他のステージの再確認は不要です。",
  4: "人生の目的を変更すると、LIFE STORY・MY LIFE BLUEPRINT が更新され、APP02 の関連項目に更新のお知らせが届きます。",
  5: "最優先で解消したい差を変更すると、目標と期限（LEVEL09）が確認候補になります。",
  7: "優先して身につけたい力を変更すると、目標と期限（LEVEL09）が確認候補になります。",
  9: "目標や期限を変更すると、MY LIFE BLUEPRINT が更新され、APP02 の関連計画に更新のお知らせが届きます。",
};

export type CardState = "untouched" | "learning" | "confirmed" | "completed" | "editing" | "recheck" | "locked";
export const CARD_STATE_LABEL: Record<CardState, string> = {
  untouched: "未着手", learning: "学習中", confirmed: "確定済み", completed: "修了済み",
  editing: "編集中", recheck: "関連項目要確認", locked: "未開放",
};

/** ステージカードの状態。初回の修了履歴と、現在の編集状態を区別する */
export function cardState(row: StageRow | undefined, state: StageState, completed: boolean): CardState {
  if (state === "locked") return "locked";
  if (!row) return "untouched";
  if (row.needs_recheck) return "recheck";
  if (row.status === "draft") return row.first_confirmed_at ? "editing" : "learning";
  return completed ? "completed" : "confirmed";
}

/** ビジョンボードに登録できる画像の上限（LEVEL03 の回答サイズ上限の範囲内） */
export const MAX_VISION_IMAGES = 20;
export const VISION_ACCEPT = ["image/png", "image/jpeg", "image/webp"] as const;
export const VISION_MAX_BYTES = 10 * 1024 * 1024;
