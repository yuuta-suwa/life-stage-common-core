import type { SupabaseClient } from "@supabase/supabase-js";

/** APP01 成果物の追加（改訂仕様 §12 追加設問候補 LS01〜05・DP01〜05、INT-008/009/012） */
export type WorkKind = "statement" | "principles" | "presentation";
export type WorkQuestion = { id: string; q: string; hint: string; example: string };

/** 設問文は原典（APP01 改訂仕様）のとおり。ヒントと記入例は入力補助（本人の回答ではない） */
export const STATEMENT_QUESTIONS: WorkQuestion[] = [
  { id: "LS01", q: "私はどんな人間でありたいか？", hint: "LEVEL04 の「人生の目的」や、尊敬する人の姿を思い浮かべてください。",
    example: "約束を守り、目の前の人を大切にする、誠実で温かい人間でありたい。" },
  { id: "LS02", q: "私は何のために生きるのか？", hint: "叶えたい願望の「その先」にある理由を、一文で。",
    example: "家族と仲間が安心して挑戦できる場所をつくるために生きる。" },
  { id: "LS03", q: "私はどんな価値を提供したいか？", hint: "自分の経験や強みで、誰のどんな困りごとを助けられるか。",
    example: "遠回りしてきた経験を活かし、迷っている人が一歩を踏み出すきっかけを届けたい。" },
  { id: "LS04", q: "私はどんな社会や人間関係をつくりたいか？", hint: "身近な家族・職場から、地域・社会まで。",
    example: "違いを認め合い、困ったときに「助けて」と言い合える関係をつくりたい。" },
  { id: "LS05", q: "そのために何をし続けるのか？", hint: "毎日・毎週続けられる、小さな行動で。",
    example: "毎朝 10 分の学びと、毎週ひとりに感謝を伝えることを続ける。" },
];

export const PRINCIPLES_QUESTIONS: WorkQuestion[] = [
  { id: "DP01", q: "選択に迷ったとき、何を大切にして判断しますか？", hint: "人生理念（MY LIFE STATEMENT）と照らし合わせてみてください。",
    example: "10 年後の自分が「よく選んだ」と言えるかどうかで判断する。" },
  { id: "DP02", q: "目先の利益と人生の目的が一致しない場合、何を基準に考えますか？", hint: "短期の得と、長期の目的。どちらを、どんな条件で選ぶか。",
    example: "人生の目的に近づく方を選ぶ。ただし家族の生活を守れる範囲で。" },
  { id: "DP03", q: "感情が大きく動いたとき、どのような行動を選びたいですか？", hint: "怒り・不安・焦りを感じたときの「自分との約束」。",
    example: "その場で決めず、一晩おいてから、信頼できる人に相談して決める。" },
  { id: "DP04", q: "自分では変えられない条件に直面したとき、何に集中しますか？", hint: "変えられることと、変えられないことを分けて考えます。",
    example: "変えられない条件は受け入れ、今日の自分にできる一つの行動に集中する。" },
  { id: "DP05", q: "選択した行動が人生理念に沿っていたか、どのように振り返りますか？", hint: "いつ・何を見て・どう振り返るか。",
    example: "毎週日曜の夜に手帳を見返し、理念に沿った行動と次の一歩を書き出す。" },
];

export const WORKS: Record<"statement" | "principles", { en: string; ja: string; lead: string; questions: WorkQuestion[] }> = {
  statement: { en: "MY LIFE STATEMENT", ja: "人生理念", lead: "どんな人間でありたいか、何のために生きるのか。あなたの人生の「芯」を、5つの問いで言葉にします。", questions: STATEMENT_QUESTIONS },
  principles: { en: "DECISION PRINCIPLES", ja: "判断軸", lead: "迷ったとき・揺れたときに立ち返る「自分との約束」を、5つの問いで決めます。", questions: PRINCIPLES_QUESTIONS },
};

export type WorkRow = { kind: WorkKind; content: Record<string, unknown>; status: "draft" | "confirmed"; version: number; confirmed_at: string | null; updated_at: string };

export async function loadBookWorks(supabase: SupabaseClient): Promise<Partial<Record<WorkKind, WorkRow>>> {
  const { data } = await supabase.from("app01_book_works").select("kind, content, status, version, confirmed_at, updated_at");
  return Object.fromEntries((data ?? []).map((r) => [r.kind, r as WorkRow]));
}

/** 確定版（最新の確定スナップショット）。下書き中でも直前の確定版を返す */
export async function loadConfirmedWork(supabase: SupabaseClient, kind: WorkKind): Promise<{ content: Record<string, string>; version: number } | null> {
  const { data } = await supabase.from("app01_book_work_history").select("content, version").eq("kind", kind)
    .order("version", { ascending: false }).limit(1).maybeSingle();
  return data ? { content: data.content as Record<string, string>, version: data.version as number } : null;
}

/** 入力の正規化（設問 ID 以外は捨てる・1 問 1000 字まで） */
export function normalizeWork(kind: "statement" | "principles", raw: unknown): Record<string, string> {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const q of WORKS[kind].questions) {
    const v = src[q.id];
    if (typeof v === "string" && v.trim()) out[q.id] = v.slice(0, 1000);
  }
  return out;
}

/** プレゼンのページ（16:9）。内容は確定した回答だけで作る */
export const DECK_PAGES = [
  { id: "cover", t: "表紙" }, { id: "purpose", t: "人生の目的" }, { id: "statement", t: "人生理念" },
  { id: "desires", t: "心から望む人生" }, { id: "vision", t: "ビジョン" }, { id: "money", t: "経済目標" },
  { id: "goals", t: "目標と期限" }, { id: "caps", t: "磨く力" }, { id: "principles", t: "判断軸" },
  { id: "action", t: "最初の一歩" },
] as const;
export type DeckPageId = (typeof DECK_PAGES)[number]["id"];
export type DeckSetting = { id: DeckPageId; hidden: boolean }[];

export function normalizeDeck(raw: unknown): DeckSetting {
  const ids = new Set<string>(DECK_PAGES.map((p) => p.id));
  const src = Array.isArray((raw as { pages?: unknown })?.pages) ? ((raw as { pages: unknown[] }).pages) : [];
  const seen = new Set<string>();
  const out: DeckSetting = [];
  for (const p of src) {
    const id = (p as { id?: unknown })?.id;
    if (typeof id === "string" && ids.has(id) && !seen.has(id)) {
      seen.add(id);
      out.push({ id: id as DeckPageId, hidden: Boolean((p as { hidden?: unknown }).hidden) });
    }
  }
  for (const p of DECK_PAGES) if (!seen.has(p.id)) out.push({ id: p.id, hidden: false });
  return out;
}
