import { describe, expect, it } from "vitest";
import { analysisPrompt, commitmentMessage, rate, remaining, shiftYm, todayJst, type MonthStats } from "@/features/self-value/content";

const stats: MonthStats = { ym: "2026-01", target: 4, completed: 5, recognized: 3, s1: 2, s2: 2, s3: 5, open_at_end: 1, cumulative: 9, year_target: 4, year_completed: 5, last_updated: null };

describe("APP03 自己価値最大化：集計の表示（D-59）", () => {
  it("達成率：目標未設定は null（0除算しない）、100%超はそのまま。残りは0未満にしない", () => {
    expect(rate(3, null)).toBeNull();
    expect(rate(3, 0)).toBeNull();
    expect(rate(5, 4)).toBe(125);
    expect(rate(1, 3)).toBe(33.3);
    expect(remaining(5, 4)).toBe(0);
    expect(remaining(1, 4)).toBe(3);
    expect(remaining(1, null)).toBeNull();
  });
  it("年月の移動と日本時間の今日", () => {
    expect(shiftYm("2026-01", -1)).toBe("2025-12");
    expect(shiftYm("2026-12", 1)).toBe("2027-01");
    expect(todayJst(new Date("2026-11-30T15:30:00Z"))).toBe("2026-12-01");
  });
});

describe("APP03 自己価値最大化：送る文章・ChatGPT 相談文", () => {
  it("コミットの文章に相手・恩・コミット・期限・送り主が入る", () => {
    const t = commitmentMessage({ counterpart: "山田", content: "相談に乗っていただいた", commitment: "毎朝30分学ぶ", commit_due: "2026-12-31" }, "諏訪");
    expect(t.startsWith("山田さん")).toBe(true);
    expect(t).toContain("相談に乗っていただいたこと");
    expect(t).toContain("「毎朝30分学ぶ」");
    expect(t).toContain("2026年12月31日までに");
    expect(t.endsWith("諏訪")).toBe(true);
    expect(t).not.toMatch(/\n\n\n/);
  });
  it("コミットが空でも文章は成り立つ", () => {
    const t = commitmentMessage({ counterpart: "", content: "", commitment: "", commit_due: null }, "");
    expect(t.startsWith("〇〇さん")).toBe(true);
    expect(t).not.toContain("お約束します");
  });
  it("相談文：名前を含めない設定では相手名が入らず、実績・設問・未回答が入る", () => {
    const logs = [{ counterpart: "秘密の相手", kind: "indirect", content: "資料を用意してくれた", recognized_on: "2026-01-03", stage: 1, status: "active", next_meet_on: null, commitment: "", related_goal: "" }];
    const p = analysisPrompt({ ym: "2026-01", stats, logs, answers: { q1: "気づけた" }, includeNames: false });
    expect(p).not.toContain("秘密の相手");
    expect(p).toContain("三の礼まで完了：5件（目標：4／達成率 125%）");
    expect(p).toContain("回答：気づけた");
    expect(p).toContain("（未回答）");
    expect(analysisPrompt({ ym: "2026-01", stats, logs, answers: {}, includeNames: true })).toContain("相手：秘密の相手");
  });
});
