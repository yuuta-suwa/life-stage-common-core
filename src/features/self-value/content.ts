/**
 * APP03 自己価値最大化（SELF_VALUE）第1弾：恩感力・三の礼（D-59）
 * 画面に出す定義・文言と、集計表示・共有文・ChatGPT 相談文を作る純粋関数。
 * 将来の追加機能（約束・コミット管理、貢献ログなど）は MODULES に足していく。
 */

export const SV_BASE = "/apps/SELF_VALUE";

export const MODULES = [
  { key: "sannorei", en: "THREE COURTESIES", ja: "恩感力・三の礼", status: "live" as const },
  { key: "promise", en: "PROMISE", ja: "約束・コミット管理", status: "planned" as const },
  { key: "contribution", en: "CONTRIBUTION", ja: "貢献ログ", status: "planned" as const },
];

export const KINDS = [
  { value: "direct", label: "直接（直接してもらったこと）" },
  { value: "indirect", label: "間接（頼んでいないのに支えてもらったこと）" },
  { value: "both", label: "直接・間接の両方" },
] as const;
export const kindLabel = (v: string) => KINDS.find((k) => k.value === v)?.label.replace(/（.*$/, "") ?? v;

export const CHANNELS = ["対面", "電話", "LINE", "メール", "手紙", "その他"] as const;

export const REI = [
  { stage: 1, en: "FIRST", name: "一の礼", title: "感謝", desc: "恩に気づいたら速やかに感謝を伝える。", example: "貴重なお時間をいただき、ありがとうございます。" },
  { stage: 2, en: "SECOND", name: "二の礼", title: "成長報告", desc: "次に会った際に、いただいた学びや機会をどう活かし、今どう成長しているかを伝える。", example: "前回お時間をいただいた際の学びを実践したことで、今こうなれています。" },
  { stage: 3, en: "THIRD", name: "三の礼", title: "達成報告", desc: "目標を達成した際、支えてくれた相手に成果を報告する。", example: "〇〇さんがあの時、時間を割いてくださったおかげで目標を達成できました。" },
] as const;

export const STATUS_LABEL: Record<string, string> = {
  active: "進行中", completed: "完了", on_hold: "保留", cancelled: "中止",
};
export const STAGE_LABEL = ["恩認識済み", "一の礼済み", "二の礼済み", "三の礼済み（完了）"];

export const REFLECTION_QUESTIONS = [
  { key: "q1", text: "今月、自分が意図していないところで受けていた恩に気づけたか。" },
  { key: "q2", text: "いただいた恩を、どのような自己成長につなげられたか。" },
  { key: "q3", text: "まだ感謝や成長・成果を報告できていない相手はいるか。" },
  { key: "q4", text: "来月、恩感力を高めるためにどのような行動を実践するか。" },
] as const;

export const EDUCATION = [
  { src: "/self-value/01-onkanryoku.jpg", alt: "恩感力 ― 恩を感じる力が、人生を豊かにする" },
  { src: "/self-value/02-sannorei.jpg", alt: "恩感力を高める三の礼 ― 一の礼 感謝・二の礼 成長報告・三の礼 達成報告" },
  { src: "/self-value/03-cycle.jpg", alt: "恩感力の好循環 ― 恩感力が高い人と低い人の比較" },
];

/* ---------- 型 ---------- */
export type SvLog = {
  id: string; counterpart: string; kind: string; content: string; amount: string;
  received_on: string | null; recognized_on: string; related_goal: string; next_meet_on: string | null;
  memo: string; commitment: string; commit_due: string | null; share_scope: string;
  status: string; stage: number; completed_on: string | null; status_reason: string; updated_at: string;
};
export type SvStage = {
  stage: number; practiced_on: string; content: string; channel: string; applied: string; growth: string;
  achieved_goal: string; result: string; achieved_on: string | null;
};
export type MonthStats = {
  ym: string; target: number | null; completed: number; recognized: number; s1: number; s2: number; s3: number;
  open_at_end: number; cumulative: number; year_target: number | null; year_completed: number; last_updated: string | null;
};

/* ---------- 年月 ---------- */
/** 日本時間の今日（YYYY-MM-DD） */
export function todayJst(now = new Date()): string {
  return new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 10);
}
export const isYm = (v: unknown): v is string => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
export function shiftYm(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}
export const ymLabel = (ym: string) => `${ym.slice(0, 4)}年${Number(ym.slice(5))}月`;

/** 達成率（目標未設定・0件目標は null＝「未設定」表示。100%超もそのまま） */
export function rate(done: number, target: number | null | undefined): number | null {
  if (!target || target <= 0) return null;
  return Math.round((done / target) * 1000) / 10;
}
export const remaining = (done: number, target: number | null | undefined) => (target ? Math.max(0, target - done) : null);

/* ---------- 共有文（LINE・メールで送るコミット／お礼） ---------- */
export function commitmentMessage(log: Pick<SvLog, "counterpart" | "content" | "commitment" | "commit_due">, sender: string): string {
  const name = log.counterpart.trim() || "〇〇";
  const lines = [
    `${name}さん`,
    "",
    "先日は本当にありがとうございました。",
    log.content.trim() ? `${log.content.trim()}こと、心から感謝しています。` : "",
    "",
    log.commitment.trim() ? "いただいた学びを、次のように実践することをお約束します。" : "",
    log.commitment.trim() ? `「${log.commitment.trim()}」` : "",
    log.commit_due ? `（${formatJpDate(log.commit_due)}までに実践し、結果をご報告します）` : "",
    "",
    "実践した結果と成長を、次にお会いしたときにご報告させてください。",
    "これからもどうぞよろしくお願いいたします。",
    "",
    sender ? sender : "",
  ];
  return lines.filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n").trim();
}
export function formatJpDate(d: string | null | undefined): string {
  if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return "";
  const [y, m, day] = d.split("-").map(Number);
  return `${y}年${m}月${day}日`;
}

/* ---------- ChatGPT 相談文（仕様 §08：断定しない・根拠件数を示す・不足は不足と書く） ---------- */
export function analysisPrompt(input: {
  ym: string; stats: MonthStats;
  logs: Pick<SvLog, "counterpart" | "kind" | "content" | "recognized_on" | "stage" | "status" | "next_meet_on" | "commitment" | "related_goal">[];
  answers: Record<string, string>; includeNames: boolean;
}): string {
  const { ym, stats, logs, answers, includeNames } = input;
  const r = rate(stats.completed, stats.target);
  const logLines = logs.slice(0, 30).map((l, i) => [
    `${i + 1}. ${includeNames ? `相手：${l.counterpart}／` : ""}種類：${kindLabel(l.kind)}／認識日：${l.recognized_on}／段階：${STAGE_LABEL[l.stage] ?? l.stage}／状態：${STATUS_LABEL[l.status] ?? l.status}`,
    `   恩の内容：${l.content}`,
    l.commitment ? `   実践のコミット：${l.commitment}` : "",
    l.related_goal ? `   関連する目標：${l.related_goal}` : "",
    l.next_meet_on ? `   次に会う予定：${l.next_meet_on}` : "",
  ].filter(Boolean).join("\n"));
  return [
    "あなたは「恩感力（自分が頼んでいなくても受けている恩に気づく力）」と「三の礼（一の礼＝感謝、二の礼＝成長報告、三の礼＝達成報告）」の実践を支援するコーチです。",
    `以下は私の ${ymLabel(ym)} の記録です。記録されていない事実や相手の気持ちは断定せず、根拠となる件数や記録を示しながら答えてください。データが足りない点は「不足」と明記してください。`,
    "",
    "## 今月の実績",
    `- 三の礼まで完了：${stats.completed}件（目標：${stats.target ?? "未設定"}${r === null ? "" : `／達成率 ${r}%`}）`,
    `- 恩に気づいた件数：${stats.recognized}件／一の礼：${stats.s1}件／二の礼：${stats.s2}件／三の礼：${stats.s3}件`,
    `- 月末時点の未完了：${stats.open_at_end}件／累計完了：${stats.cumulative}件`,
    "",
    "## 恩感ログ（最大30件）",
    logLines.length ? logLines.join("\n") : "（記録なし）",
    "",
    "## 月間振り返り",
    ...REFLECTION_QUESTIONS.map((q, i) => `設問${i + 1}：${q.text}\n回答：${(answers[q.key] ?? "").trim() || "（未回答）"}`),
    "",
    "## お願い",
    "次の4つの見出しで答えてください。",
    "1. 今月の実績のまとめ",
    "2. 記録から読み取れる傾向（直接・間接の恩の気づき方、感謝までの早さ、学びの実践、成長報告・達成報告の進み具合、継続性）",
    "3. 確認が必要な点（未完了の相手、次に会う予定、見落としている可能性のある恩）",
    "4. 来月の具体的な推奨行動（3つまで。誰に・いつ・何をするか）",
    "人格や能力の評価はしないでください。",
  ].join("\n");
}
