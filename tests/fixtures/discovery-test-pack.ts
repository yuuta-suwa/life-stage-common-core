/**
 * DB 試験用の合成教材パック（原典の文章は含まない。構造と判定だけを試す）。
 * 各クエストに必須項目を 1〜2 個置き、C01〜C13 をすべて割り当てる。QUEST 10 は成果物（book）が必須。
 */
import { createHash } from "node:crypto";

export const TEST_PACK_VERSION = "test.1";
const COND: Record<number, string[]> = { 1: ["C01", "C02"], 2: ["C03"], 3: ["C04"], 4: ["C05"], 5: ["C06", "C07"], 6: ["C08"], 7: ["C09"], 8: ["C10"], 9: ["C11", "C12"] };

export function testPack() {
  const items: Record<string, unknown>[] = [];
  const requirements: Record<string, unknown>[] = [];
  const screens: Record<string, unknown>[] = [];
  for (let q = 1; q <= 9; q++) {
    const conds = COND[q];
    conds.forEach((c, i) => {
      const key = `t${q}.r${i + 1}`;
      items.push({ key, quest: q, kind: i === 0 ? "scale5" : "text" });
      requirements.push({ quest: q, key, cond: c, allow_hold: true });
    });
    items.push({ key: `t${q}.ack`, quest: q, kind: "ack" });
    requirements.push({ quest: q, key: `t${q}.ack`, cond: null, allow_hold: false });
    screens.push({ key: `T${q}`, quest: q, en: `TEST ${q}`, ja: `試験 ${q}`, lessons: [], fields: [] });
  }
  items.push({ key: "t1.pick", quest: 1, kind: "choice", values: ["a", "b", "hold"] });
  items.push({ key: "t7.year", quest: 7, kind: "year" }, { key: "t7.cells", quest: 7, kind: "cells" });
  requirements.push({ quest: 10, key: "book", cond: "C13", allow_hold: false });
  screens.push({ key: "T10", quest: 10, en: "TEST 10", ja: "試験 10", lessons: [], fields: [] });
  const pack: Record<string, unknown> = { format: 1, version: TEST_PACK_VERSION, abilities: [], levels: [], chapters: [], items, requirements, screens };
  pack.sha256 = createHash("sha256").update(JSON.stringify(pack)).digest("hex");
  return pack;
}

/** クエスト q の必須項目をすべて満たす回答（判断保留を含む） */
export function answersFor(q: number): [string, unknown, boolean][] {
  const n = COND[q]?.length ?? 0;
  const out: [string, unknown, boolean][] = [[`t${q}.ack`, true, false]];
  for (let i = 1; i <= n; i++) out.push(i === 1 ? [`t${q}.r1`, "hold", false] : [`t${q}.r${i}`, "", true]);
  return out;
}
