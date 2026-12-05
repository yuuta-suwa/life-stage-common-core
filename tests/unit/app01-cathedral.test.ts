import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import path from "node:path";
import { CATHEDRAL, cathedralProgress, cathedralSrc, clearDates } from "@/features/app01/cathedral";
import { xp, type StageRow } from "@/features/app01/logic";

const row = (stage_no: number, first: string | null, extra: Partial<StageRow> = {}) =>
  ({ stage_no, answers: {}, status: first ? "confirmed" : "draft", version: first ? 1 : 0, needs_recheck: false, first_confirmed_at: first, updated_at: "2026-01-01T00:00:00Z", confirmed_at: first, ...extra }) as StageRow;
const cleared = (n: number) => Array.from({ length: n }, (_, i) => row(i + 1, `2026-01-0${(i % 9) + 1}T00:00:00Z`));

describe("人生設計図（旧：大聖堂）：進捗（既存の初回確定日時のみ）", () => {
  it("T01 0 件は 0%・0XP・THE BEGINNING", () => {
    const p = cathedralProgress([]);
    expect([p.count, p.pct, p.xp, p.info.en]).toEqual([0, 0, 0, "THE BEGINNING"]);
  });
  it("T02 5 件は 50%・500XP・THE STRUCTURE", () => {
    const p = cathedralProgress(cleared(5));
    expect([p.pct, p.xp, p.info.en]).toEqual([50, 500, "THE STRUCTURE"]);
  });
  it("T03 10 件は 100%・1000XP・THE FINAL DISCOVERY", () => {
    const p = cathedralProgress(cleared(10));
    expect([p.pct, p.xp, p.maxXp, p.info.en]).toEqual([100, 1000, 1000, "THE FINAL DISCOVERY"]);
  });
  it("下書き・入力中は増えない（初回確定日時が無い行は数えない）", () => {
    expect(cathedralProgress([...cleared(3), row(4, null), row(5, null)]).pct).toBe(30);
  });
  it("修了後に再編集して下書き・要確認に戻っても 100% のまま（大聖堂を取り壊さない）", () => {
    const rows = cleared(10).map((r) => (r.stage_no === 4 ? { ...r, status: "draft" as const } : r.stage_no > 4 ? { ...r, needs_recheck: true } : r));
    expect(cathedralProgress(rows).pct).toBe(100);
  });
  it("同じステージの重複・範囲外は数えない／XP は既存の xp() と一致", () => {
    const rows = [...cleared(4), row(2, "2026-02-01T00:00:00Z"), row(11, "2026-02-01T00:00:00Z"), row(0, "2026-02-01T00:00:00Z")];
    expect(cathedralProgress(rows).count).toBe(4);
    for (const n of [0, 1, 5, 9, 10]) expect(cathedralProgress(cleared(n)).xp).toBe(xp(cleared(n)).xp);
  });
  it("11 段階の定義と画像パス（000〜100）・画像の実ファイル", () => {
    expect(CATHEDRAL.map((c) => c.pct)).toEqual([0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
    expect(cathedralSrc(0)).toBe("/app01/cathedral/cathedral-000.webp");
    expect(cathedralSrc(10)).toBe("/app01/cathedral/cathedral-100.webp");
    expect(cathedralSrc(99)).toBe("/app01/cathedral/cathedral-100.webp");
    for (const c of CATHEDRAL) {
      expect(existsSync(path.join(process.cwd(), "public", cathedralSrc(c.level)))).toBe(true);
      expect(existsSync(path.join(process.cwd(), "public", cathedralSrc(c.level).replace(".webp", "-960.webp")))).toBe(true);
    }
    expect(new Set(CATHEDRAL.map((c) => c.message)).size).toBe(11);
  });
  it("クリア日は初回確定日時", () => {
    expect(clearDates([row(1, "2026-03-01T00:00:00Z"), row(2, null)])).toEqual({ 1: "2026-03-01T00:00:00Z", 2: null });
  });
});
