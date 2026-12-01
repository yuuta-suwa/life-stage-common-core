import { describe, expect, it } from "vitest";
import {
  BOOK_CHAPTERS, QUESTS, READY_ITEMS, SECTIONS, SCORE_AXES,
  answerText, axisScores, isAnswered, missingQuestions, parseCards, questByNo, sectionOf,
} from "@/features/app00/content";
import { buildDiscoveryPrompt, treasureContext } from "@/features/app00/ai";

describe("APP00 カリキュラム定義", () => {
  it("15 QUEST・5 SECTION・20 章・READY 12 項目。QUEST 番号は1〜15で重複なし", () => {
    expect(QUESTS.map((q) => q.no)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
    expect(SECTIONS).toHaveLength(5);
    expect(SECTIONS.flatMap((s) => s.quests).sort((a, b) => a - b)).toEqual(QUESTS.map((q) => q.no));
    expect(BOOK_CHAPTERS.map((c) => c.no)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(READY_ITEMS).toHaveLength(12);
    for (const q of QUESTS) {
      expect(sectionOf(q.no)).toBeTruthy();
      expect(q.questions.length).toBeGreaterThan(0);
      expect(new Set(q.questions.map((x) => x.id)).size).toBe(q.questions.length);
    }
  });
  it("Q02 映画は4作品分の問い、Q07 は5つの欲求×6問", () => {
    const q2 = questByNo(2)!;
    for (const film of ["CN-A", "CN-B", "CN-C", "CN-D"]) expect(q2.questions.some((x) => x.id.startsWith(film))).toBe(true);
    const q7 = questByNo(7)!;
    expect(q7.questions).toHaveLength(30);
  });
});

describe("3 SCORE（各軸 (合計−5)÷20×100）", () => {
  it("全て1は0点、全て5は100点、未測定・不正値は null（0点にしない）", () => {
    const keys = SCORE_AXES.map((a) => a.key);
    expect(Object.values(axisScores(Array(15).fill(1)))).toEqual(keys.map(() => 0));
    expect(Object.values(axisScores(Array(15).fill(5)))).toEqual(keys.map(() => 100));
    expect(Object.values(axisScores(null))).toEqual(keys.map(() => null));
    expect(Object.values(axisScores(Array(14).fill(3)))).toEqual(keys.map(() => null));
    expect(Object.values(axisScores([...Array(14).fill(3), 6]))).toEqual(keys.map(() => null));
  });
  it("軸ごとに5項目ずつ計算する", () => {
    const s = axisScores([3, 3, 3, 3, 3, 1, 1, 1, 1, 1, 5, 5, 5, 5, 4]);
    expect(Object.values(s)).toEqual([50, 0, 95]);
  });
});

describe("回答の判定と表示", () => {
  const q1 = questByNo(1)!;
  it("未回答の必須設問を返す。回答すると減る", () => {
    const before = missingQuestions(q1, {}).length;
    expect(before).toBeGreaterThan(0);
    const first = q1.questions.find((q) => !q.optional)!;
    const value = first.type.kind === "text" || first.type.kind === "area" ? "テスト回答" : first.type.kind === "lines" ? Array(first.type.min).fill("行") : first.type.kind === "scale" ? { value: 3, reason: "理由" } : first.type.kind === "choice" ? { selected: ["a"] } : { value: "yes", reason: "理由" };
    expect(isAnswered(first, value)).toBe(true);
    expect(missingQuestions(q1, { [first.id]: value })).toHaveLength(before - 1);
  });
  it("空白だけの回答は未回答として扱う", () => {
    const text = QUESTS.flatMap((q) => q.questions).find((q) => q.type.kind === "text" || q.type.kind === "area")!;
    expect(isAnswered(text, "   ")).toBe(false);
    expect(answerText(text, "  ")).toBe("");
  });
});

describe("AI 相談文（ChatGPT に本人がコピーして使う）", () => {
  it("カード形式の返答を読み取る（5種類・形式外の行は無視・最大20枚）", () => {
    let n = 0;
    const cards = parseCards("【価値観】誠実さ\n- 【強み】：粘り強さ\nふつうの文章\n[気づき] 人に頼れる\n【不明】x", () => `id${n++}`);
    expect(cards.map((c) => [c.kind, c.text])).toEqual([["価値観", "誠実さ"], ["強み", "粘り強さ"], ["気づき", "人に頼れる"]]);
    expect(cards.every((c) => c.status === "hold")).toBe(true);
    expect(parseCards(Array(30).fill("【経験】a").join("\n"), () => "x")).toHaveLength(20);
  });
  it("相談文に QUEST・本人の回答・未回答の印が入り、これまでの宝物は指定 QUEST より前だけ", () => {
    const q = questByNo(3)!;
    const p = buildDiscoveryPrompt(q, { [q.questions[0].id]: "私の答え" }, treasureContext({ 1: "宝物1", 2: "宝物2", 3: "宝物3" }, 3));
    expect(p).toContain("QUEST：03");
    expect(p).toContain("私の答え");
    expect(p).toContain("（未回答・未確認）");
    expect(p).toContain("宝物1");
    expect(p).not.toContain("宝物3");
  });
});
