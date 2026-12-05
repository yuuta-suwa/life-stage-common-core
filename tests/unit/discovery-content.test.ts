import { describe, expect, it } from "vitest";
import {
  conditionLabels, focusCandidates, mapRows, motivationRows, optionLabel, parseAnswers, parseCells, parseOutline,
  radarPoints, satisfies, screenOfKey, screenTally, type Ability, type Answers, type Screen,
} from "@/features/discovery/content";
import { bookChapters } from "@/features/discovery/book";
import { relationPrompt } from "@/features/discovery/profile";

// 原典の文言は使わない（合成データ）
const AB: Ability[] = Array.from({ length: 7 }, (_, i) => ({ no: i + 1, src: "x", code: `P${i + 1}`, kana: "", ja: `力${i + 1}`, formal: "", lead: [] }));
const ans = (o: Record<string, [unknown, "answered" | "hold"]>): Answers =>
  Object.fromEntries(Object.entries(o).map(([k, [value, status]]) => [k, { value, status, version: 1 }]));

describe("DISCOVERY 回答の状態", () => {
  it("必須の成立：保留は保留を認める項目だけ。任意は常に成立", () => {
    const a = ans({ x: ["", "hold"] });
    expect(satisfies({ required: true, hold: true }, a.x)).toBe(true);
    expect(satisfies({ required: true, hold: false }, a.x)).toBe(false);
    expect(satisfies({ required: true, hold: false }, undefined)).toBe(false);
    expect(satisfies({ required: false, hold: false }, undefined)).toBe(true);
  });
  it("画面の達成数（能力ごとの設問も数える）", () => {
    const s = {
      key: "D13", quest: 5, en: "", ja: "", lessons: [], keys: [],
      fields: [{ key: "a.x", label: "", kind: "ack", required: true, hold: false }],
      abilities: [{ ability: 1, fields: [{ key: "a1.need", label: "", kind: "scale5", required: true, hold: true }] }],
    } as Screen;
    expect(screenTally(s, ans({ "a1.need": ["hold", "hold"] }))).toEqual({ required: 2, done: 1 });
  });
  it("不正な回答データは捨てる", () => {
    expect(parseAnswers({ a: { value: 1, status: "x" }, b: { value: "3", status: "answered", version: 2 } })).toEqual({ b: { value: "3", status: "answered", version: 2, updated_at: undefined } });
  });
  it("選択肢の表示名・未回答・保留", () => {
    const f = { kind: "choice" as const, options: [["a", "あ"], ["hold", "保留"]] as [string, string][] };
    expect(optionLabel(f, { value: "a", status: "answered", version: 1 })).toBe("あ");
    expect(optionLabel(f, undefined)).toBe("未回答");
    expect(optionLabel({ kind: "text" }, { value: "", status: "hold", version: 1 })).toContain("保留");
  });
});

describe("DISCOVERY 診断・能力マップ・70 マス", () => {
  it("欲求診断：保留・未回答は数値にしない", () => {
    const r = motivationRows(AB, ans({ "a1.need": ["5", "answered"], "a1.want": ["hold", "hold"] }));
    expect(r[0]).toMatchObject({ need: 5, want: null, wantHold: true });
    expect(r[1]).toMatchObject({ need: null, want: null, needHold: false });
  });
  it("能力マップ：未経験・維持・保留の注記", () => {
    const r = mapRows(AB, ans({ "a1.current": ["none", "answered"], "a2.current": ["3", "answered"], "a2.ideal": ["keep", "answered"], "a3.ideal": ["hold", "hold"] }));
    expect(r[0].currentNote).toBe("未経験");
    expect(r[1]).toMatchObject({ current: 3, ideal: 3, idealNote: "現在を維持" });
    expect(r[2].idealNote).toBe("判断保留");
  });
  it("重点候補：必要性・意欲がともに 4 以上だけ（低い能力を押し付けない）・決定的な順序", () => {
    const a = ans({
      "a1.need": ["5", "answered"], "a1.want": ["5", "answered"],
      "a2.need": ["5", "answered"], "a2.want": ["3", "answered"],
      "a3.need": ["4", "answered"], "a3.want": ["4", "answered"], "a3.current": ["1", "answered"], "a3.ideal": ["5", "answered"],
      "a4.need": ["4", "answered"], "a4.want": ["4", "answered"],
    });
    expect(focusCandidates(AB, a)).toEqual([1, 3, 4]);
    expect(focusCandidates(AB, {})).toEqual([]);
  });
  it("70 マス：形式外のキー・空欄は捨てる", () => {
    expect(parseCells({ "1-1": "a", "8-1": "x", "1-11": "x", "2-10": " ", "7-10": "z" })).toEqual({ "1-1": "a", "7-10": "z" });
  });
  it("レーダーの頂点（null は中心）", () => {
    expect(radarPoints([5, null], 0, 0, 10)).toBe("0.0,-10.0 0.0,0.0");
  });
});

describe("DISCOVERY 目次・条件・BOOK", () => {
  const outline = parseOutline({
    version: "t", meta: { abilities: AB, levels: [], chapters: Array.from({ length: 10 }, (_, i) => ({ no: i + 1, en: `C${i + 1}`, ja: "" })) },
    screens: [{ key: "D03", quest_no: 1, en: "", ja: "", keys: ["q1.note"], labels: { "q1.note": "補足" }, opts: {} },
      { key: "D20", quest_no: 9, en: "", ja: "", keys: ["q9.decision"], labels: { "q9.decision": "選択" }, opts: { "q9.decision": [["later", "もう少し"]] } }],
  })!;
  it("未達項目から画面を引く", () => {
    expect(screenOfKey(outline, "q9.decision")?.key).toBe("D20");
    expect(screenOfKey(outline, "zz")).toBeNull();
  });
  it("修了条件の表示名は教材パックの表（14 行）から C01〜C13 に対応", () => {
    const rows = [["項目", "条件"], ...Array.from({ length: 13 }, (_, i) => [`I${i + 1}`, `D${i + 1}`])];
    const l = conditionLabels({ lessons: [{ src: "s", title: "", blocks: [{ t: "table", rows }] }] } as unknown as Screen);
    expect(l.C01).toBe("I1｜D1");
    expect(l.C13).toBe("I13｜D13");
    expect(conditionLabels(null)).toEqual({});
  });
  it("BOOK：10 章、回答は原文・選択肢は表示名、未回答は未回答", () => {
    const ch = bookChapters(outline, {
      name: "", profile: { app00: [{ quest_no: 1, treasure: "宝物", confirmed_at: "" }], app01: {} },
      answers: ans({ "q1.note": ["私の補足", "answered"], "q9.decision": ["later", "answered"] }),
    });
    expect(ch).toHaveLength(10);
    const all = ch.flatMap((c) => c.sections.flatMap((s) => s.items));
    expect(all.find((i) => i.label === "補足")?.value).toBe("私の補足");
    expect(all.find((i) => i.label === "選択")?.value).toBe("もう少し");
    expect(ch[0].sections[0].items[0].value).toBe("宝物");
    expect(ch[6].charts).toContain("motivation");
    expect(ch[8].charts).toContain("cells");
  });
  it("外部 AI 依頼文：本人の記録だけ、家計など sensitive な回答は含めない", () => {
    const t = relationPrompt({ app00: [], app01: { "1": { q1: "願望A", q5: "家計の詳細" } } }, AB);
    expect(t).toContain("願望A");
    expect(t).not.toContain("家計の詳細");
    expect(t).toContain("付け加えない");
  });
});
