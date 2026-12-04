import { describe, it, expect } from "vitest";
import { buildVisionPrompt, cardState, desiresFrom, imageDesireId, imagesFor, isCompleted, normalizeVisionInputs, unlinkedImages, visionStatus } from "@/features/app01/v2";
import type { StageRow } from "@/features/app01/logic";

const l1 = { q1: "海の見える家\n新しい車", q3: "北欧", q9: "家族と世界一周\n海の見える家\n自分の会社を経営" };

describe("APP01 Ver.2.0：願望の一覧と画像の紐づけ", () => {
  it("LEVEL01 の優先願望（q9）を先頭に、その他の願望を続け、変わらない ID を付ける", () => {
    const d = desiresFrom(l1);
    expect(d.slice(0, 3).map((x) => [x.id, x.priority])).toEqual([["q9-0", 1], ["q9-1", 2], ["q9-2", 3]]);
    expect(d.map((x) => x.id)).toContain("q1-1");
    expect(d.find((x) => x.id === "q3-0")?.source).toBe("行ってみたい場所");
    expect(desiresFrom(undefined)).toEqual([]);
  });

  it("願望名を変更しても、画像は願望 ID で紐づいたまま（T12）", () => {
    const before = desiresFrom(l1);
    const after = desiresFrom({ ...l1, q9: "家族で世界一周する\n海の見える家\n自分の会社を経営" });
    const img = { key: "u/APP01/vision/a.jpg", desire_id: "q9-0" };
    expect(imageDesireId(img, before)).toBe("q9-0");
    expect(imageDesireId(img, after)).toBe("q9-0");
    expect(after[0].summary).toBe("家族で世界一周する");
  });

  it("旧データ（願望を文字で記入）は完全一致の場合だけ対応づけ、推測で紐づけない", () => {
    const d = desiresFrom(l1);
    expect(imageDesireId({ key: "k", desire: "家族と世界一周" }, d)).toBe("q9-0");
    expect(imageDesireId({ key: "k", desire: "世界一周" }, d)).toBeNull();
    expect(unlinkedImages([{ key: "k", desire: "世界一周" }], d)).toHaveLength(1);
  });

  it("作成状況：画像登録済み／作成準備中／未作成。メイン画像が先頭", () => {
    const d = desiresFrom(l1);
    const imgs = [{ key: "a", desire_id: "q9-0" }, { key: "b", desire_id: "q9-0", main: true }];
    expect(visionStatus("q9-0", imgs, d, new Set())).toBe("registered");
    expect(visionStatus("q9-1", imgs, d, new Set(["q9-1"]))).toBe("preparing");
    expect(visionStatus("q9-2", imgs, d, new Set())).toBe("none");
    expect(imagesFor("q9-0", imgs, d).map((x) => x.img.key)).toEqual(["b", "a"]);
  });
});

describe("APP01 Ver.2.0：画像生成プロンプト（T15）", () => {
  const d = desiresFrom(l1)[0];
  it("選んだ内容が反映され、未入力の項目は見出しごと出さない", () => {
    const p = buildVisionPrompt(d, { scene: ["海外"], scene_note: "エーゲ海", who: ["家族"], action: "夕日を見ている", feelings: ["幸福", "感謝"], style: "photo", size: "ipad-land", self: "back", refs: ["本人写真"] });
    expect(p).toContain("■ 叶えたい願望\n家族と世界一周");
    expect(p).toContain("海外、エーゲ海");
    expect(p).toContain("家族と夕日を見ている");
    expect(p).toContain("幸福、感謝");
    expect(p).toContain("横長 4:3");
    expect(p).toContain("後ろ姿");
    expect(p).toContain("本人写真を使用する場合は");
    expect(p).not.toContain("■ 実現時期"); // 入力していない時期は作らない
    expect(p).not.toContain("■ 追加条件");
    expect(p).not.toMatch(/【|undefined|null/);
  });

  it("人物なしを選ぶと、人物・本人写真の指示を入れない", () => {
    const p = buildVisionPrompt(d, { who: ["家族"], self: "none", refs: ["本人写真", "行きたい場所"] });
    expect(p).toContain("人物は描かず");
    expect(p).not.toContain("■ 誰と何をしているか");
    expect(p).not.toContain("本人写真");
    expect(p).not.toContain("自分自身が願望を実現した未来を体験している");
  });

  it("保存された入力は許可された選択肢だけに整える", () => {
    const n = normalizeVisionInputs({ scene: ["自宅", "<script>"], feelings: "x", when: 123, extra: "a".repeat(2000) });
    expect(n.scene).toEqual(["自宅"]);
    expect(n.feelings).toEqual([]);
    expect(n.when).toBe("123");
    expect(n.extra?.length).toBe(1000);
  });
});

describe("APP01 Ver.2.0：人生設計管理モード", () => {
  const row = (no: number, p: Partial<StageRow>): StageRow => ({ stage_no: no, answers: {}, status: "confirmed", version: 1, needs_recheck: false, first_confirmed_at: "2026-01-01", ...p });
  it("LEVEL10 を一度確定していれば修了（編集中でも修了履歴を保持）", () => {
    expect(isCompleted([row(10, { status: "draft" })])).toBe(true);
    expect(isCompleted([row(9, {})])).toBe(false);
  });
  it("ステージカードの状態：未着手・学習中・確定済み・修了済み・編集中・関連項目要確認", () => {
    expect(cardState(undefined, "available", false)).toBe("untouched");
    expect(cardState(row(1, { status: "draft", first_confirmed_at: null }), "draft", false)).toBe("learning");
    expect(cardState(row(1, {}), "confirmed", false)).toBe("confirmed");
    expect(cardState(row(1, {}), "confirmed", true)).toBe("completed");
    expect(cardState(row(1, { status: "draft" }), "draft", true)).toBe("editing");
    expect(cardState(row(1, { needs_recheck: true }), "recheck", true)).toBe("recheck");
    expect(cardState(undefined, "locked", false)).toBe("locked");
  });
});
