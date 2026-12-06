import { describe, expect, it } from "vitest";
import {
  conditionLabels, focusCandidates, mapRows, motivationRows, optionLabel, parseAnswers, parseCells, parseOutline,
  parseProfile, radarPoints, satisfies, screenOfKey, screenTally, type Ability, type Answers, type Screen,
} from "@/features/discovery/content";
import { bookChapters } from "@/features/discovery/book";
import { app01ConfirmedLevels, app01Entries, app01Highlights, app02LegacyEntries, relationPrompt, visionEntries } from "@/features/discovery/profile";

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

describe("DISCOVERY APP01 全 10 LEVEL の引き継ぎ", () => {
  const app01 = {
    "1": { q1: "海の見える家", q9: ["家族と世界旅行", "自分の教室を開く"] },
    "2": { q1: 150000, q2: 80000, q5: 600000, q9_amount: 30000000, q9_year: "2036" },
    "3": { images: [
      { key: "u/APP01/a.jpg", desire_id: "q9-0", when: "2030年", who: "家族と", feeling: "幸福", caption: "ハワイの海辺" },
      { key: "u/APP01/b.jpg", desire: "自分の教室を開く", caption: "教室", main: true },
    ] },
    "4": { q6: "人の可能性を広げる人生" },
    "5": { q1: "貯蓄の詳細" },
    "7": { q1: "集客が役立つ" },
    "8": { q1: "自己理解" },
    "9": { q1: "教室を 3 拠点", q2: "1 拠点目を開く", q3: "企画書を書く", q4_long: "2036-12-31", q4_mid: "2030-03-31", q4_short: "2027-06-30", q7: "物件を見る", q8: "2027-01-10" },
    "10": { q6: "yes" },
  };
  const profile = { app00: [], app01 };
  it("確定済みの LEVEL をすべて返す（LEVEL03 は画像として別扱い）", () => {
    expect(app01ConfirmedLevels(profile)).toEqual([1, 2, 3, 4, 5, 7, 8, 9, 10]);
    const nos = new Set(app01Entries(profile).map((x) => x.no));
    expect([...nos].sort((a, b) => a - b)).toEqual([1, 2, 4, 5, 7, 8, 9, 10]);
    expect(app01Entries(profile).some((x) => x.no === 2 && x.a.includes("150,000円"))).toBe(true);
  });
  it("ビジョンボード：願望（ID・旧形式の文言とも）・時期・説明、メイン画像が先頭", () => {
    const v = visionEntries(profile);
    expect(v[0]).toMatchObject({ key: "u/APP01/b.jpg", desire: "自分の教室を開く", main: true });
    expect(v[1]).toMatchObject({ desire: "家族と世界旅行", when: "2030年", who: "家族と", feeling: "幸福", caption: "ハワイの海辺" });
  });
  it("要点：人生の目的・優先願望・長期／中期／短期と期限・最初の行動・家計簿の合計", () => {
    const h = app01Highlights(profile);
    expect(h.purpose).toBe("人の可能性を広げる人生");
    expect(h.desires).toEqual(["家族と世界旅行", "自分の教室を開く"]);
    expect(h.goals.map((g) => [g.term, g.goal, g.due])).toEqual([["長期", "教室を 3 拠点", "2036-12-31"], ["中期", "1 拠点目を開く", "2030-03-31"], ["短期", "企画書を書く", "2027-06-30"]]);
    expect(h.firstAction).toContain("物件を見る");
    expect(h.budget?.monthly).toBe("230,000円");
    expect(h.budget?.target).toContain("2036");
    expect(app01Highlights({ app00: [], app01: {} })).toMatchObject({ purpose: "", desires: [], goals: [], budget: null });
  });
  it("外部 AI 依頼文は LEVEL01・04・09 の sensitive でない回答だけ（金額・ギャップ・画像は含めない）", () => {
    const t = relationPrompt(profile, AB);
    expect(t).toContain("人の可能性を広げる人生");
    expect(t).toContain("教室を 3 拠点");
    expect(t).not.toContain("150,000");
    expect(t).not.toContain("貯蓄の詳細");
    expect(t).not.toContain("集客が役立つ");
    expect(t).not.toContain("u/APP01");
  });
  it("BOOK：願望の章にビジョンボード、条件の章に家計簿、ロードマップの章に目標と期限", () => {
    const outline = parseOutline({ version: "t", meta: { abilities: AB, levels: [], chapters: Array.from({ length: 10 }, (_, i) => ({ no: i + 1, en: `C${i + 1}`, ja: "" })) }, screens: [] })!;
    const ch = bookChapters(outline, { name: "", profile, answers: {} });
    const vals = (n: number) => ch[n - 1].sections.flatMap((s) => s.items.map((i) => i.value)).join("|");
    expect(ch[1].charts).toContain("vision");
    expect(vals(2)).toContain("家族と世界旅行");
    expect(vals(3)).toContain("人の可能性を広げる人生");
    expect(vals(4)).toContain("150,000円");
    expect(vals(9)).toContain("2036-12-31");
    expect(vals(10)).toContain("はい");
  });
});

describe("DISCOVERY 旧 APP02（成長戦略）の記録", () => {
  const outline = parseOutline({ version: "t", meta: { abilities: AB, levels: [], chapters: Array.from({ length: 10 }, (_, i) => ({ no: i + 1, en: `C${i + 1}`, ja: "" })) }, screens: [] })!;
  const profile = parseProfile({
    app00: [], app01: {},
    app02: { vision_why: " 理由 ", relations: { a1: "伝える", a3: "仲間", a9: "範囲外", a4: "  " }, relation_summary: "まとめ", sales_own_words: 7 },
  });
  it("空欄・範囲外・文字列以外は捨て、7 つの力（a1〜a7）にだけ対応づける", () => {
    expect(profile.app02).toEqual({ vision_why: "理由", relations: { a1: "伝える", a3: "仲間" }, relation_summary: "まとめ" });
    expect(parseProfile({}).app02).toEqual({});
  });
  it("表示用の一覧：能力名つき・原文のまま。記録がなければ空", () => {
    const e = app02LegacyEntries(profile, AB);
    expect(e.map((x) => x.label)).toEqual(["その人生を実現したい理由", "力1と願望の関係", "力3と願望の関係", "力が願望の実現にどうつながるか（まとめ）"]);
    expect(e[1]).toMatchObject({ text: "伝える", ability: 1 });
    expect(app02LegacyEntries(null)).toEqual([]);
    expect(app02LegacyEntries({ app00: [], app01: {} })).toEqual([]);
  });
  it("BOOK の第 5 章に「以前の APP02 で書いた記録」として入る（記録がなければ章に出ない）", () => {
    const ch = bookChapters(outline, { name: "", profile, answers: {} });
    const sec = ch[4].sections.find((s) => s.title?.startsWith("以前の APP02"));
    expect(sec?.items.map((i) => i.value)).toEqual(["理由", "伝える", "仲間", "まとめ"]);
    const none = bookChapters(outline, { name: "", profile: { app00: [], app01: {} }, answers: {} });
    expect(none[4].sections.some((s) => s.title?.startsWith("以前の APP02"))).toBe(false);
  });
});

