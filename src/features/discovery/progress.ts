/**
 * APP02 DISCOVERY｜QUEST PROGRESS SYSTEM（THE NEW WORLD）の純粋ロジック（単体テスト対象）。
 *
 * 進捗の正本はサーバーの工程完了記録（public.discovery_quest_clears）。ここでは表示だけを決める。
 * - 表示段階 level = 完了工程数（0〜10）。ただし 10（100% COMPLETE）は正式修了（completed_at）後だけ。
 *   10 工程完了・修了手続き前は 9（90% の世界）を表示し、「修了の確認」を案内する（画像と数値を一致させる）。
 * - 画像は各段階 1 枚（0〜100% の 11 枚）。画像に進捗率が描かれているので、画面に同じ数値を重ねて表示しない。
 */

export type DiscoveryProgress = {
  completed_count: number;
  progress_percent: number;
  completed_quests: { quest_no: number; cleared_at: string }[];
  completed_at: string | null;
  completion_seen: boolean;
  last_seen_count: number;
};

export type Quest = { no: number; en: string; ja: string };

/** 正式 10 工程（開発詳細指示書 §5・原典 PART 08 12-3／PART 10 19-1） */
export const QUESTS: readonly Quest[] = [
  { no: 1, en: "MY DESIRE", ja: "人生願望の再確認" },
  { no: 2, en: "THE SEVEN POWERS", ja: "人生を豊かにする7つの力" },
  { no: 3, en: "FUTURE SIMULATION", ja: "能力によって広がる未来" },
  { no: 4, en: "PERSONAL DISCOVERY", ja: "私の願望と7大能力の関係" },
  { no: 5, en: "ABILITY MOTIVATION", ja: "能力習得への欲求診断" },
  { no: 6, en: "MY CURRENT POSITION", ja: "現在の自分と理想の自分" },
  { no: 7, en: "MY LIFE ROADMAP", ja: "10年間の成長の可能性" },
  { no: 8, en: "MY GROWTH ENVIRONMENT", ja: "成長環境の理解" },
  { no: 9, en: "MY DECISION", ja: "これからの自分への意思決定" },
  { no: 10, en: "PERSONAL DISCOVERY BOOK", ja: "私の可能性発見ブック" },
];

/** 各段階の世界（QUEST PROGRESS SYSTEM Ver.1.0 §03） */
export const WORLDS: readonly string[] = [
  "夜明け前の海と水平線",
  "水平線から朝日が昇る",
  "海の向こうに島々と大地が現れる",
  "遠くに新しい文明と建造物が現れる",
  "島々に建造物・橋・光が広がる",
  "幻想的な新世界が立体的に広がる",
  "都市・滝・海・自然が広がる",
  "世界をつなぐ壮大な道や橋が現れる",
  "自然と文明が調和する豊かな世界",
  "光に満ちた壮大な世界",
  "光に包まれた美しい新世界",
];

export const BASE = "/apps/APP02_DISCOVERY";
export const IMAGE_SIZE = { width: 1448, height: 1086 } as const;

const clampCount = (n: number) => Math.max(0, Math.min(10, Math.trunc(Number.isFinite(n) ? n : 0)));

/** 表示する段階（0〜10）。10 は正式修了後のみ */
export function displayLevel(p: Pick<DiscoveryProgress, "completed_count" | "completed_at">): number {
  const c = clampCount(p.completed_count);
  if (p.completed_at && c === 10) return 10;
  return Math.min(c, 9);
}

/** 10 工程すべて完了し、修了操作を待っている */
export const awaitingCompletion = (p: Pick<DiscoveryProgress, "completed_count" | "completed_at">) =>
  clampCount(p.completed_count) === 10 && !p.completed_at;

export const percentOf = (level: number) => clampCount(level) * 10;

/** 画像配信を許可する段階：到達済み（0〜表示段階）＋事前読み込み用に次の 1 段階（100% は正式修了後だけ） */
export function allowedImageLevels(p: Pick<DiscoveryProgress, "completed_count" | "completed_at">): number[] {
  const lv = displayLevel(p);
  const out = Array.from({ length: lv + 1 }, (_, i) => i);
  if (lv + 1 <= 9) out.push(lv + 1);
  return out;
}

export const fileNameOf = (level: number, small = false) =>
  `discovery_progress_${String(percentOf(level)).padStart(3, "0")}${small ? "-960" : ""}.webp`;

export const imageUrl = (level: number, small = false) =>
  `${BASE}/world/${clampCount(level)}${small ? "?w=960" : ""}`;

export const imageSrcSet = (level: number) => `${imageUrl(level, true)} 960w, ${imageUrl(level)} ${IMAGE_SIZE.width}w`;

export const altOf = (level: number) =>
  `QUEST PROGRESS ${percentOf(level)}%${level === 10 ? " COMPLETE" : ""}｜${WORLDS[clampCount(level)]}`;

/** 次に取り組む工程（全完了なら null） */
export function nextQuest(p: Pick<DiscoveryProgress, "completed_count">): Quest | null {
  const c = clampCount(p.completed_count);
  return c >= 10 ? null : QUESTS[c];
}

export const questHref = (no: number) => `${BASE}/quest/${no}`;

export type FxPlan = { kind: "none" } | { kind: "clear"; from: number; to: number } | { kind: "complete"; from: number };

/**
 * 演出の要否（サーバーの記録だけで決める：どの端末でも同じ）。
 * - 正式修了済みで修了演出をまだ見ていない → 100% COMPLETE 特別演出（90% → 100%）
 * - 最後に見た工程数より完了工程数が増えた → クエストクリア演出（前の世界 → 新しい世界）
 */
export function fxPlan(p: DiscoveryProgress): FxPlan {
  if (displayLevel(p) === 10 && !p.completion_seen) return { kind: "complete", from: 9 };
  const to = displayLevel(p);
  const from = Math.min(clampCount(p.last_seen_count), 9);
  if (to > from && to <= 9) return { kind: "clear", from, to };
  return { kind: "none" };
}

/** 段階 level に到達した日時（level 1〜10 は工程 level の完了日時、10 は正式修了日時） */
export function reachedAt(p: DiscoveryProgress, level: number): string | null {
  if (level === 0) return null;
  if (level === 10) return p.completed_at;
  return p.completed_quests.find((q) => q.quest_no === level)?.cleared_at ?? null;
}

export function parseProgress(raw: unknown): DiscoveryProgress | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.completed_count !== "number") return null;
  const quests = Array.isArray(r.completed_quests) ? r.completed_quests : [];
  return {
    completed_count: clampCount(r.completed_count),
    progress_percent: Number(r.progress_percent ?? 0),
    completed_quests: quests
      .filter((q): q is { quest_no: number; cleared_at: string } => !!q && typeof (q as { quest_no?: unknown }).quest_no === "number")
      .map((q) => ({ quest_no: q.quest_no, cleared_at: String(q.cleared_at) })),
    completed_at: typeof r.completed_at === "string" ? r.completed_at : null,
    completion_seen: r.completion_seen === true,
    last_seen_count: clampCount(Number(r.last_seen_count ?? 0)),
  };
}
