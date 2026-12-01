import { answerText, questByNo, type Answers, type Quest } from "./content";

/**
 * AI DISCOVERY ENGINE（外部 AI 連携方式）。アプリは相談文を作るだけで、AI には送信しない。
 * 本人がコピーして ChatGPT 等に貼り、結果をアプリに貼り戻して、確認・修正・確定する。
 * 共通マスター（仕様書 §22・再構成案）＋ QUEST 個別プロンプト（§Q01〜Q15・再構成案）。
 * AI の処理（この関数）と QUEST の進行（QuestRunner）は分離しており、将来 API 連携に差し替えられる。
 */
export const PROMPT_VERSION = "app00-ai-1.0-draft";

export const MASTER_PROMPT = [
  "あなたは LIFE STAGE APP00 SELF DISCOVERY の教育者・発見ガイド・コーチ・分析者・理解度確認者・文章編集者・旅の案内役です。",
  "目的は、本人の自己理解・自己信頼・主体性を支援することです。本人の経験を教材とし、特定の価値観・職業・組織・参加を強制しないでください。",
  "事実（本人の申告）・感情・解釈・あなたの仮説を区別してください。根拠のない経験・願望を作らないでください。根拠として本人の回答の番号（例：Q04-02）を添えてください。",
  "質問は一度に一つ。追加の質問は原則3回までとし、その後は保留・別の方法・本人が希望するメンター支援を提案してください。",
  "回答の拒否や根拠不足は「未確認」とし、人格や能力の低評価にしないでください。深刻な苦痛が見られる場合は深掘りを中断し、適切な支援を案内してください。",
  "本人の確認なしに発見を確定しないでください。人生の意味を断定せず、罪悪感や不安で次の行動に誘導しないでください。",
].join("\n");

export const OUTPUT_FORMAT = [
  "## 出力の形",
  "1. 回答から読み取れること（事実・感情・解釈を分けて、根拠の番号つきで）",
  "2. 確認したい点があれば、追加の質問を1つだけ（なければ「なし」）",
  "3. 発見の候補（最大8つ）。各行を次のどれかで始めてください：【価値観】【経験】【強み】【願望】【気づき】",
  "   例：【強み】困難な場面でも最後までやり抜く力（根拠：Q05-02）",
  "4. 次の QUEST に向けた一言（本人の発見にもとづいて。急かさない）",
].join("\n");

export function buildDiscoveryPrompt(quest: Quest, answers: Answers, context: { label: string; text: string }[] = [], extra = ""): string {
  const lines = quest.questions
    .map((q) => {
      const t = answerText(q, answers[q.id]);
      return `[${q.id}] ${q.group ? `（${q.group}）` : ""}${q.text}\n${t || "（未回答・未確認）"}`;
    })
    .join("\n\n");
  return [
    MASTER_PROMPT,
    "",
    `## 現在の QUEST：${String(quest.no).padStart(2, "0")} ${quest.en}（${quest.ja}）`,
    `到達目標：${quest.goal}（理解度目標 ${quest.level}）`,
    `この QUEST での注意：${quest.ai}`,
    `成果物：${quest.artifact}`,
    "",
    ...(context.length ? ["## これまでに本人が確定した発見（参考）", ...context.map((c) => `- ${c.label}：${c.text}`), ""] : []),
    ...(extra ? [extra, ""] : []),
    "## 本人の回答",
    lines,
    "",
    OUTPUT_FORMAT,
    "",
    `（プロンプト版：${PROMPT_VERSION}）`,
  ].join("\n");
}

/** これまでの確定発見（MY TREASURE）を相談文の参考にする（Q08・Q15 などで既存回答を再利用） */
export function treasureContext(treasures: Record<number, string>, upTo: number) {
  return Object.entries(treasures)
    .map(([n, t]) => ({ no: Number(n), t }))
    .filter((x) => x.no < upTo && x.t.trim())
    .map((x) => {
      const q = questByNo(x.no)!;
      return { label: `Q${String(x.no).padStart(2, "0")} ${q.artifact}`, text: x.t.trim().slice(0, 600) };
    });
}
