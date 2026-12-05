import { describe, it, expect } from "vitest";
import { allowedImageLevels, altOf, awaitingCompletion, displayLevel, fileNameOf, fxPlan, imageUrl, nextQuest, parseProgress, percentOf, reachedAt, QUESTS, WORLDS, type DiscoveryProgress } from "@/features/discovery/progress";

const P = (count: number, extra: Partial<DiscoveryProgress> = {}): DiscoveryProgress => ({
  completed_count: count,
  progress_percent: count * 10,
  completed_quests: Array.from({ length: count }, (_, i) => ({ quest_no: i + 1, cleared_at: `2026-12-0${(i % 9) + 1}T00:00:00Z` })),
  completed_at: null,
  completion_seen: false,
  last_seen_count: count,
  ...extra,
});

describe("DISCOVERY 進捗：表示段階", () => {
  it("完了工程数 ×10%（0〜90%）。10 工程完了でも正式修了前は 90% の世界", () => {
    for (let c = 0; c <= 9; c++) expect(percentOf(displayLevel(P(c)))).toBe(c * 10);
    expect(displayLevel(P(10))).toBe(9);
    expect(awaitingCompletion(P(10))).toBe(true);
    expect(displayLevel(P(10, { completed_at: "2026-12-05T00:00:00Z" }))).toBe(10);
    expect(awaitingCompletion(P(10, { completed_at: "2026-12-05T00:00:00Z" }))).toBe(false);
  });
  it("修了日時があっても 10 工程未満なら 100% にしない。範囲外の値は丸める", () => {
    expect(displayLevel(P(9, { completed_at: "2026-12-05T00:00:00Z" }))).toBe(9);
    expect(displayLevel({ completed_count: 99, completed_at: null })).toBe(9);
    expect(displayLevel({ completed_count: -3, completed_at: null })).toBe(0);
    expect(displayLevel({ completed_count: Number.NaN, completed_at: null })).toBe(0);
  });
  it("画像ファイル名は 0〜100 の 3 桁。11 段階すべてに世界の説明がある", () => {
    expect(fileNameOf(0)).toBe("discovery_progress_000.webp");
    expect(fileNameOf(3, true)).toBe("discovery_progress_030-960.webp");
    expect(fileNameOf(10)).toBe("discovery_progress_100.webp");
    expect(WORLDS).toHaveLength(11);
    expect(QUESTS.map((q) => q.no)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(altOf(10)).toContain("100% COMPLETE");
    expect(imageUrl(4)).toBe("/apps/APP02_DISCOVERY/world/4");
  });
});

describe("DISCOVERY 進捗：画像の配信許可（未到達の世界は見せない）", () => {
  it("到達済み＋次の 1 段階だけ。100% は正式修了後だけ", () => {
    expect(allowedImageLevels(P(0))).toEqual([0, 1]);
    expect(allowedImageLevels(P(3))).toEqual([0, 1, 2, 3, 4]);
    expect(allowedImageLevels(P(8))).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(allowedImageLevels(P(9))).not.toContain(10);
    expect(allowedImageLevels(P(10))).not.toContain(10);
    expect(allowedImageLevels(P(10, { completed_at: "x" }))).toContain(10);
  });
});

describe("DISCOVERY 進捗：演出の要否（サーバーの記録だけで決まる）", () => {
  it("完了数が最後に見た数より増えたときだけクエストクリア演出", () => {
    expect(fxPlan(P(3, { last_seen_count: 2 }))).toEqual({ kind: "clear", from: 2, to: 3 });
    expect(fxPlan(P(3, { last_seen_count: 3 }))).toEqual({ kind: "none" });
    expect(fxPlan(P(0, { last_seen_count: 0 }))).toEqual({ kind: "none" });
  });
  it("10 工程完了・修了前は演出なし（または 90% までのクリア演出）。修了後は 100% 演出を一度だけ", () => {
    expect(fxPlan(P(10, { last_seen_count: 9 }))).toEqual({ kind: "none" });
    expect(fxPlan(P(10, { last_seen_count: 8 }))).toEqual({ kind: "clear", from: 8, to: 9 });
    expect(fxPlan(P(10, { completed_at: "x", completion_seen: false }))).toEqual({ kind: "complete", from: 9 });
    expect(fxPlan(P(10, { completed_at: "x", completion_seen: true }))).toEqual({ kind: "none" });
  });
});

describe("DISCOVERY 進捗：その他", () => {
  it("次のクエスト・到達日時・入力の検証", () => {
    expect(nextQuest(P(0))?.no).toBe(1);
    expect(nextQuest(P(9))?.no).toBe(10);
    expect(nextQuest(P(10))).toBeNull();
    const p = P(2, { completed_at: null });
    expect(reachedAt(p, 0)).toBeNull();
    expect(reachedAt(p, 2)).toBe(p.completed_quests[1].cleared_at);
    expect(reachedAt(p, 3)).toBeNull();
    expect(parseProgress(null)).toBeNull();
    expect(parseProgress({ completed_count: "3" })).toBeNull();
    expect(parseProgress({ completed_count: 12, completed_quests: [{ quest_no: 1, cleared_at: "a" }, null] })).toMatchObject({ completed_count: 10, completed_quests: [{ quest_no: 1 }], completion_seen: false });
  });
});
