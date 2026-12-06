/**
 * APP02 DISCOVERY｜教育クエスト本体の型と純粋ロジック（単体テスト対象）。
 *
 * 教材本文はリポジトリに置かない（非公開 DB の教材パックから読み込む：D-95・D-100）。
 * ここにあるのは、教材パックの形・回答の状態判定・図表用の集計だけで、原典の文言は含まない。
 * クエストの完了・修了条件の判定はサーバー（RPC）が行う。ここの判定は画面の表示用。
 */

export type Block =
  | { t: "p"; x: string }
  | { t: "table"; rows: string[][] }
  | { t: "list"; items: { h: string; d: string }[] };
export type Lesson = { src: string; title: string; blocks: Block[] };
export type FieldKind = "ack" | "choice" | "scale5" | "text" | "year" | "cells";
export type Field = { key: string; label: string; kind: FieldKind; options?: [string, string][]; required: boolean; hold: boolean };
export type AbilityBlock = { ability: number; criteria?: Lesson; fields: Field[] };
export type Special = "profile" | "relation" | "per_ability" | "motivation_chart" | "ability_map" | "roadmap" | "book" | "final";
export type Screen = {
  key: string;
  quest: number;
  en: string;
  ja: string;
  ability?: number;
  special?: Special;
  lessons: Lesson[];
  fields: Field[];
  abilities?: AbilityBlock[];
  keys: string[];
};
export type Ability = { no: number; src: string; code: string; kana: string; ja: string; formal: string; lead: string[] };
export type Level = { lv: number; en: string; ja: string; desc: string };
export type Chapter = { no: number; en: string; ja: string };
export type OutlineScreen = { key: string; quest_no: number; en: string; ja: string; ability: number | null; keys: string[]; labels: Record<string, string>; opts: Record<string, [string, string][]> };
export type Outline = { version: string; abilities: Ability[]; levels: Level[]; chapters: Chapter[]; screens: OutlineScreen[] };
export type Answer = { value: unknown; status: "answered" | "hold"; version: number; updated_at?: string };
export type Answers = Record<string, Answer>;
export type Condition = { code: string; quest_no: number; satisfied: boolean };

export const SCREEN_KEY = /^[A-Z][0-9A-Z]{1,7}$/;
export const ITEM_KEY = /^[a-z][a-z0-9]{0,7}\.[a-z0-9_]{1,24}$/;

const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

export function parseOutline(raw: unknown): Outline | null {
  const r = obj(raw);
  const meta = obj(r.meta);
  if (typeof r.version !== "string" || !Array.isArray(r.screens)) return null;
  return {
    version: r.version,
    abilities: arr(meta.abilities) as Ability[],
    levels: arr(meta.levels) as Level[],
    chapters: arr(meta.chapters) as Chapter[],
    screens: arr(r.screens).map((s) => {
      const o = obj(s);
      return {
        key: str(o.key),
        quest_no: Number(o.quest_no),
        en: str(o.en),
        ja: str(o.ja),
        ability: typeof o.ability === "number" ? o.ability : null,
        keys: arr(o.keys).filter((k): k is string => typeof k === "string"),
        labels: Object.fromEntries(Object.entries(obj(o.labels)).filter((e): e is [string, string] => typeof e[1] === "string")),
        opts: Object.fromEntries(Object.entries(obj(o.opts)).filter((e) => Array.isArray(e[1]))) as Record<string, [string, string][]>,
      };
    }),
  };
}

export function parseAnswers(raw: unknown): Answers {
  const out: Answers = {};
  for (const [k, v] of Object.entries(obj(raw))) {
    const a = obj(v);
    if (a.status !== "answered" && a.status !== "hold") continue;
    out[k] = { value: a.value, status: a.status, version: Number(a.version) || 1, updated_at: typeof a.updated_at === "string" ? a.updated_at : undefined };
  }
  return out;
}

export function parseScreen(raw: unknown): { screen: Screen; answers: Answers } | null {
  const r = obj(raw);
  const s = obj(r.screen);
  if (typeof s.key !== "string" || !Array.isArray(s.lessons)) return null;
  return { screen: s as unknown as Screen, answers: parseAnswers(r.answers) };
}

export function parseConditions(raw: unknown): Condition[] {
  return arr(raw)
    .map((c) => obj(c))
    .filter((c) => typeof c.code === "string")
    .map((c) => ({ code: String(c.code), quest_no: Number(c.quest_no), satisfied: c.satisfied === true }));
}

/** 回答の状態：回答済み／保留（未評価・判断保留）／未回答 */
export type AnswerState = "answered" | "hold" | "empty";
export const stateOf = (a: Answer | undefined): AnswerState => (!a ? "empty" : a.status);

/** 必須項目として成立しているか（保留は「保留を認める項目」だけ成立。サーバーの判定と同じ規則） */
export const satisfies = (f: Pick<Field, "required" | "hold">, a: Answer | undefined) =>
  !f.required || (a?.status === "answered" || (a?.status === "hold" && f.hold));

/** 画面のすべての設問 */
export const fieldsOf = (s: Screen): Field[] => [...s.fields, ...(s.abilities ?? []).flatMap((b) => b.fields)];

/** 画面の必須項目の達成数 */
export function screenTally(s: Screen, answers: Answers) {
  const req = fieldsOf(s).filter((f) => f.required);
  return { required: req.length, done: req.filter((f) => satisfies(f, answers[f.key])).length };
}

/** 未達項目（キー）が出る画面（未達一覧から該当画面へ戻るため） */
export function screenOfKey(outline: Pick<Outline, "screens">, key: string): OutlineScreen | null {
  return outline.screens.find((s) => s.keys.includes(key)) ?? null;
}

export const screensOfQuest = (outline: Pick<Outline, "screens">, quest: number) => outline.screens.filter((s) => s.quest_no === quest);

/** 1〜5 の数値回答（保留・未回答・該当なしは null） */
export function levelValue(a: Answer | undefined): number | null {
  if (!a || a.status !== "answered") return null;
  const v = typeof a.value === "string" ? Number(a.value) : NaN;
  return Number.isInteger(v) && v >= 1 && v <= 5 ? v : null;
}

/** 選択肢の表示名（未回答は「未回答」、保留は選択肢の表示名をそのまま） */
export function optionLabel(f: Pick<Field, "options" | "kind">, a: Answer | undefined): string {
  if (!a) return "未回答";
  if (f.kind === "ack") return a.value === true ? "確認済み" : "未確認";
  if (f.kind === "text") return a.status === "hold" ? "保留（まだ答えられない）" : str(a.value);
  if (f.kind === "year") return String(a.value ?? "");
  const hit = (f.options ?? []).find(([k]) => k === a.value);
  return hit ? hit[1] : String(a.value ?? "");
}

export type MotivationRow = { no: number; ja: string; code: string; need: number | null; want: number | null; needHold: boolean; wantHold: boolean };

/** 欲求診断の結果（Q05：a{n}.need／a{n}.want）。低い値・保留もそのまま表示する（優劣をつけない） */
export function motivationRows(abilities: Ability[], answers: Answers): MotivationRow[] {
  return abilities.map((a) => ({
    no: a.no,
    ja: a.ja,
    code: a.code,
    need: levelValue(answers[`a${a.no}.need`]),
    want: levelValue(answers[`a${a.no}.want`]),
    needHold: answers[`a${a.no}.need`]?.status === "hold",
    wantHold: answers[`a${a.no}.want`]?.status === "hold",
  }));
}

export type MapRow = { no: number; ja: string; code: string; current: number | null; ideal: number | null; currentNote: string | null; idealNote: string | null };

/** 現在地と理想（Q06：a{n}.current／a{n}.ideal）。未経験・維持・保留は数値にせず注記で扱う */
export function mapRows(abilities: Ability[], answers: Answers): MapRow[] {
  return abilities.map((a) => {
    const c = answers[`a${a.no}.current`];
    const i = answers[`a${a.no}.ideal`];
    const cur = levelValue(c);
    const keep = i?.status === "answered" && i.value === "keep";
    return {
      no: a.no,
      ja: a.ja,
      code: a.code,
      current: cur,
      ideal: keep ? cur : levelValue(i),
      currentNote: !c ? "未回答" : c.status === "hold" ? "判断保留" : c.value === "none" ? "未経験" : null,
      idealNote: !i ? "未回答" : i.status === "hold" ? "判断保留" : keep ? "現在を維持" : null,
    };
  });
}

/**
 * 70 マスで重点を置く能力の「候補」（決定ではない。本人が自由に選び直せる）。
 * 必要性と習得意欲の両方が 4 以上の能力だけを候補にする（低い能力を押し付けない）。
 * 並びは（必要性＋習得意欲）の高い順 → 理想と現在の差の大きい順 → 能力番号順（決定的）。
 */
export function focusCandidates(abilities: Ability[], answers: Answers, max = 3): number[] {
  const m = motivationRows(abilities, answers);
  const g = mapRows(abilities, answers);
  return m
    .filter((r) => (r.need ?? 0) >= 4 && (r.want ?? 0) >= 4)
    .map((r) => {
      const x = g.find((y) => y.no === r.no);
      const gap = x && x.current !== null && x.ideal !== null ? x.ideal - x.current : 0;
      return { no: r.no, score: (r.need ?? 0) + (r.want ?? 0), gap };
    })
    .sort((a, b) => b.score - a.score || b.gap - a.gap || a.no - b.no)
    .slice(0, max)
    .map((r) => r.no);
}

/** 70 マスの値（"能力-年" → 文字列）。形式外は捨てる */
export function parseCells(v: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, x] of Object.entries(obj(v))) {
    if (/^[1-7]-([1-9]|10)$/.test(k) && typeof x === "string" && x.trim() !== "") out[k] = x.slice(0, 500);
  }
  return out;
}

/** レーダーチャートの頂点（中心 cx,cy・半径 r、値 0〜5。null は 0 として描く） */
export function radarPoints(values: (number | null)[], cx: number, cy: number, r: number): string {
  const n = values.length;
  return values
    .map((v, i) => {
      const ang = -Math.PI / 2 + (2 * Math.PI * i) / n;
      const d = (r * Math.max(0, Math.min(5, v ?? 0))) / 5;
      return `${(cx + d * Math.cos(ang)).toFixed(1)},${(cy + d * Math.sin(ang)).toFixed(1)}`;
    })
    .join(" ");
}

/** 修了条件の表示名：原典の修了確認表（教材パック内）を C01〜C13 の順に対応づける */
export function conditionLabels(final: Screen | null): Record<string, string> {
  const out: Record<string, string> = {};
  const table = final?.lessons.flatMap((l) => l.blocks).find((b): b is Extract<Block, { t: "table" }> => b.t === "table" && b.rows.length === 14);
  if (!table) return out;
  table.rows.slice(1).forEach((row, i) => {
    out[`C${String(i + 1).padStart(2, "0")}`] = row.filter(Boolean).join("｜");
  });
  return out;
}

/** BOOK のスナップショット */
export type BookSnapshot = { name: string; profile: Profile; answers: Answers };
export type Book = { version_no: number; content_version: string; generated_at: string; confirmed_at: string | null; snapshot: BookSnapshot };
/** 旧 APP02（成長戦略）で本人が書いた記録。relations は DISCOVERY の 7 つの力（a1〜a7）に対応づけ済み */
export type App02Legacy = { vision_why?: string; sales_own_words?: string; relation_summary?: string; relations?: Record<string, string> };
export type Profile = {
  app00: { quest_no: number; treasure: string; confirmed_at: string }[];
  app01: Record<string, Record<string, unknown>>;
  app02?: App02Legacy;
};

export function parseProfile(raw: unknown): Profile {
  const r = obj(raw);
  return {
    app00: arr(r.app00)
      .map((x) => obj(x))
      .filter((x) => typeof x.treasure === "string")
      .map((x) => ({ quest_no: Number(x.quest_no), treasure: String(x.treasure), confirmed_at: str(x.confirmed_at) })),
    app01: Object.fromEntries(Object.entries(obj(r.app01)).map(([k, v]) => [k, obj(v)])),
    app02: parseLegacy(r.app02),
  };
}

function parseLegacy(raw: unknown): App02Legacy {
  const r = obj(raw);
  const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
  const rel = Object.fromEntries(
    Object.entries(obj(r.relations)).filter(([k, v]) => /^a[1-7]$/.test(k) && text(v)).map(([k, v]) => [k, text(v)!]),
  );
  const out: App02Legacy = {};
  if (text(r.vision_why)) out.vision_why = text(r.vision_why);
  if (text(r.sales_own_words)) out.sales_own_words = text(r.sales_own_words);
  if (text(r.relation_summary)) out.relation_summary = text(r.relation_summary);
  if (Object.keys(rel).length) out.relations = rel;
  return out;
}

export function parseBook(raw: unknown): Book | null {
  const r = obj(raw);
  if (typeof r.version_no !== "number") return null;
  const s = obj(r.snapshot);
  return {
    version_no: r.version_no,
    content_version: str(r.content_version),
    generated_at: str(r.generated_at),
    confirmed_at: typeof r.confirmed_at === "string" ? r.confirmed_at : null,
    snapshot: { name: str(s.name), profile: parseProfile(s.profile), answers: parseAnswers(s.answers) },
  };
}

/** APP01 の回答値を表示用の文字列に（配列は改行区切り） */
export function answerText(v: unknown): string {
  if (typeof v === "string") return v.trim();
  if (typeof v === "number") return String(v);
  if (Array.isArray(v)) return v.map(answerText).filter(Boolean).join("\n");
  return "";
}
