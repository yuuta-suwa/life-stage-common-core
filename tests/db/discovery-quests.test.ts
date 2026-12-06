/**
 * APP02 DISCOVERY｜教育クエスト本体（D-100〜）
 * 教材の非公開・版管理／回答の検証と競合／サーバーによるクエスト完了判定／13 修了条件／成果物／非公開画像の配信制限。
 * 「拒否されること」を中心に確認する。
 */
import { describe, it, expect, beforeAll } from "vitest";
import { expectFail, invitedUser, rpc, selectAs, sql, superAdmin } from "./helpers";
import { answersFor, testPack } from "../fixtures/discovery-test-pack";

type U = { id: string; email: string };
let root: U;
const APP = "APP02_DISCOVERY";
beforeAll(async () => {
  root = await superAdmin();
  await sql("select private.discovery_import_content($1::jsonb, true, null)", [JSON.stringify(testPack())]);
});
const save = (uid: string, key: string, value: unknown, hold = false, expected: number | null = null) =>
  rpc<{ version: number; status: string }>(uid, "discovery_save_answer", [key, JSON.stringify(value), hold, expected]);
const complete = (uid: string, q: number) => rpc<{ cleared_now: boolean; missing: string[] }>(uid, "discovery_complete_quest", [q]);
async function finishQuest(uid: string, q: number) {
  for (const [k, v, h] of answersFor(q)) await save(uid, k, v, h);
  return complete(uid, q);
}
const count = async (uid: string) => (await sql<{ n: number }>("select count(*)::int n from public.discovery_quest_clears where user_id=$1", [uid]))[0].n;

describe("教材：非公開・版管理", () => {
  it("利用者・未付与者は教材の表を直接読めない。登録は管理者（MFA）だけ", async () => {
    const u = await invitedUser(root.id, [APP]);
    for (const t of ["discovery_content_versions", "discovery_content_screens", "discovery_content_items", "discovery_content_reqs"])
      await expectFail(selectAs(u.id, `select * from public.${t}`), /permission denied/);
    await expectFail(rpc(u.id, "admin_discovery_import_content", [JSON.stringify(testPack()), false]), "FORBIDDEN");
    await expectFail(rpc(root.id, "admin_discovery_import_content", [JSON.stringify(testPack()), false], "aal1"), /MFA_REQUIRED|FORBIDDEN/);
    await expectFail(rpc(u.id, "discovery_import_content", [JSON.stringify(testPack()), true, u.id]), /function|permission|does not exist/);
  });
  it("同じ版番号で内容が異なる教材は登録できない（改ざん防止）。同一内容の再登録は無害", async () => {
    const p = testPack();
    await sql("select private.discovery_import_content($1::jsonb, true, null)", [JSON.stringify(p)]);
    await expectFail(sql("select private.discovery_import_content($1::jsonb, false, null)", [JSON.stringify({ ...p, sha256: "0".repeat(64) })]), "CONFLICT");
  });
  it("未付与者は目次・画面・回答保存すべて拒否。未解放のクエストの教材は取得できない", async () => {
    const none = await invitedUser(root.id, ["APP01"]);
    await expectFail(rpc(none.id, "discovery_outline"), "APP_ACCESS_DENIED");
    await expectFail(rpc(none.id, "discovery_screen", ["T1"]), "APP_ACCESS_DENIED");
    await expectFail(save(none.id, "t1.ack", true), "APP_ACCESS_DENIED");
    const u = await invitedUser(root.id, [APP]);
    const o = await rpc<{ screens: { key: string }[] }>(u.id, "discovery_outline");
    expect(o.screens.map((s) => s.key)).toEqual(["T1"]);
    await expectFail(rpc(u.id, "discovery_screen", ["T3"]), "DISCOVERY_PREVIOUS_QUEST_INCOMPLETE");
    await expectFail(save(u.id, "t3.ack", true), "DISCOVERY_PREVIOUS_QUEST_INCOMPLETE");
  });
});

describe("回答：検証・保存・競合", () => {
  it("型に合わない値・未定義の項目は拒否。表への直接書き込みは不可", async () => {
    const u = await invitedUser(root.id, [APP]);
    await expectFail(save(u.id, "t1.r1", "9"), "INVALID_REQUEST");
    await expectFail(save(u.id, "t1.pick", "z"), "INVALID_REQUEST");
    await expectFail(save(u.id, "t1.ack", "yes"), "INVALID_REQUEST");
    await expectFail(save(u.id, "t1.nope", true), "INVALID_REQUEST");
    await expectFail(save(u.id, "t1.r2", "x".repeat(4001)), "INVALID_REQUEST");
    await expectFail(selectAs(u.id, "insert into public.discovery_answers(user_id,item_key,value,status) values (auth.uid(),'t1.ack','true','answered')"), /permission denied/);
    await expectFail(selectAs(u.id, "update public.discovery_books set confirmed_at=now()"), /permission denied/);
  });
  it("別の端末で先に保存されていれば CONFLICT。履歴が残る。空欄は回答の取り消し", async () => {
    const u = await invitedUser(root.id, [APP]);
    const a = await save(u.id, "t1.r2", "最初", false, 0);
    expect(a.version).toBe(1);
    await save(u.id, "t1.r2", "別端末", false, 1);
    await expectFail(save(u.id, "t1.r2", "古い画面から", false, 1), "CONFLICT");
    await save(u.id, "t1.r2", "  ");
    expect(await selectAs(u.id, "select * from public.discovery_answers where item_key='t1.r2'")).toEqual([]);
    const h = await sql<{ n: number }>("select count(*)::int n from public.discovery_answer_history where user_id=$1 and item_key='t1.r2'", [u.id]);
    expect(h[0].n).toBe(3);
  });
  it("他人の回答・成果物は見えない", async () => {
    const a = await invitedUser(root.id, [APP]);
    const b = await invitedUser(root.id, [APP]);
    await save(a.id, "t1.ack", true);
    expect(await selectAs(b.id, "select * from public.discovery_answers where user_id=$1", [a.id])).toEqual([]);
    expect(Object.keys(await rpc<Record<string, unknown>>(b.id, "discovery_my_answers"))).toEqual([]);
  });
});

describe("クエスト完了：サーバー判定", () => {
  it("画面を開いただけ・必須未回答では完了しない。判断保留は認められた項目だけ", async () => {
    const u = await invitedUser(root.id, [APP]);
    await rpc(u.id, "discovery_screen", ["T1"]);
    expect((await complete(u.id, 1)).missing.length).toBeGreaterThan(0);
    await save(u.id, "t1.ack", true);
    await save(u.id, "t1.r1", "hold");
    const r = await complete(u.id, 1);
    expect(r.cleared_now).toBe(false);
    expect(r.missing).toEqual(["t1.r2"]);
    expect(await count(u.id)).toBe(0);
    await save(u.id, "t1.r2", "", true);
    expect((await complete(u.id, 1)).cleared_now).toBe(true);
    expect(await count(u.id)).toBe(1);
  });
  it("確認（ack）は保留にできない。順序を飛ばして完了できない。再実行・同時実行で二重加算しない", async () => {
    const u = await invitedUser(root.id, [APP]);
    await expectFail(complete(u.id, 2), "DISCOVERY_PREVIOUS_QUEST_INCOMPLETE");
    await finishQuest(u.id, 1);
    for (const [k, v, h] of answersFor(2)) await save(u.id, k, v, h);
    const rs = await Promise.all([complete(u.id, 2), complete(u.id, 2), complete(u.id, 2)]);
    expect(rs.filter((r) => r.cleared_now).length).toBe(1);
    expect((await complete(u.id, 2)).cleared_now).toBe(false);
    expect(await count(u.id)).toBe(2);
  });
  it("修了条件：成果物の確認がなければ QUEST 10 は完了しない。13 条件がそろうまで正式修了できない", async () => {
    const u = await invitedUser(root.id, [APP]);
    for (let q = 1; q <= 9; q++) expect((await finishQuest(u.id, q)).cleared_now).toBe(true);
    expect((await complete(u.id, 10)).missing).toEqual(["book"]);
    const g = await rpc<{ version_no: number }>(u.id, "discovery_book_generate");
    expect((await complete(u.id, 10)).missing).toEqual(["book"]);
    await rpc(u.id, "discovery_book_confirm", [g.version_no]);
    // 必須回答を取り消すと、修了条件が欠ける（進捗は減らない）
    await save(u.id, "t5.r1", "1");
    await save(u.id, "t5.r2", "");
    expect((await complete(u.id, 10)).cleared_now).toBe(true);
    await expectFail(rpc(u.id, "discovery_complete"), "DISCOVERY_NOT_READY");
    const conds = await rpc<{ code: string; satisfied: boolean }[]>(u.id, "discovery_conditions");
    expect(conds).toHaveLength(13);
    expect(conds.filter((c) => !c.satisfied).map((c) => c.code)).toEqual(["C07"]);
    await save(u.id, "t5.r2", "理由");
    const done = await rpc<{ completed_at: string | null }>(u.id, "discovery_complete");
    expect(done.completed_at).not.toBeNull();
  });
  it("低い評価・判断保留でも修了できる（高い意欲・自己評価は条件にしない）", async () => {
    const u = await invitedUser(root.id, [APP]);
    for (let q = 1; q <= 9; q++) {
      await save(u.id, `t${q}.r1`, "1");
      for (const [k, v, h] of answersFor(q).filter(([k]) => k !== `t${q}.r1`)) await save(u.id, k, v, h);
      expect((await complete(u.id, q)).cleared_now).toBe(true);
    }
  });
});

describe("成果物", () => {
  it("QUEST 09 まで完了前は生成できない。生成はサーバーのスナップショットで、版は上書きされない", async () => {
    const u = await invitedUser(root.id, [APP]);
    await expectFail(rpc(u.id, "discovery_book_generate"), "DISCOVERY_PREVIOUS_QUEST_INCOMPLETE");
    for (let q = 1; q <= 9; q++) await finishQuest(u.id, q);
    await save(u.id, "t7.year", 2027);
    const a = await rpc<{ version_no: number }>(u.id, "discovery_book_generate");
    await save(u.id, "t7.year", 2028);
    const b = await rpc<{ version_no: number }>(u.id, "discovery_book_generate");
    expect([a.version_no, b.version_no]).toEqual([1, 2]);
    const rows = await selectAs<{ version_no: number; y: number }>(u.id, "select version_no, (snapshot->'answers'->'t7.year'->>'value')::int y from public.discovery_books order by 1");
    expect(rows.map((r) => r.y)).toEqual([2027, 2028]);
    await expectFail(rpc(u.id, "discovery_book_confirm", [99]), "NOT_FOUND");
  });
});

describe("進捗画像：非公開ストレージ", () => {
  it("到達済み＋次の 1 段階だけ読める。100% は正式修了前は読めない。未付与者は読めない", async () => {
    await sql("insert into storage.objects(bucket_id, name) select 'discovery-private', 'progress/discovery_progress_' || lpad((g*10)::text, 3, '0') || '.webp' from generate_series(0,10) g on conflict do nothing");
    const u = await invitedUser(root.id, [APP]);
    const none = await invitedUser(root.id, ["APP01"]);
    const names = async (uid: string) =>
      (await selectAs<{ name: string }>(uid, "select name from storage.objects where bucket_id='discovery-private' order by name")).map((r) => r.name.slice(-8, -5));
    expect(await names(u.id)).toEqual(["000", "010"]);
    expect(await names(none.id)).toEqual([]);
    for (let q = 1; q <= 9; q++) await finishQuest(u.id, q);
    expect(await names(u.id)).not.toContain("100");
    const g = await rpc<{ version_no: number }>(u.id, "discovery_book_generate");
    await rpc(u.id, "discovery_book_confirm", [g.version_no]);
    await complete(u.id, 10);
    expect(await names(u.id)).not.toContain("100");
    await rpc(u.id, "discovery_complete");
    expect(await names(u.id)).toContain("100");
    await expectFail(selectAs(u.id, "insert into storage.objects(bucket_id, name) values ('discovery-private','progress/x.webp')"), /row-level security|permission/);
  });
  it("保管庫（discovery-archive）は利用者・管理者とも一覧・取得・書き込み不可（secret key の管理作業のみ）", async () => {
    await sql("insert into storage.objects(bucket_id, name) values ('discovery-archive', 'pack/pack.json') on conflict do nothing");
    expect((await sql<{ public: boolean }>("select public from storage.buckets where id = 'discovery-archive'"))[0].public).toBe(false);
    const u = await invitedUser(root.id, [APP]);
    for (const uid of [u.id, root.id]) {
      expect(await selectAs(uid, "select name from storage.objects where bucket_id = 'discovery-archive'")).toEqual([]);
      await expectFail(selectAs(uid, "insert into storage.objects(bucket_id, name) values ('discovery-archive', 'x.json')"), /row-level security|permission/);
    }
  });
});

describe("APP00・APP01 の引き継ぎ", () => {
  it("本人の確定済みの記録だけ。未回答は空（未確認）", async () => {
    const u = await invitedUser(root.id, [APP]);
    const p = await rpc<{ app00: unknown[]; app01: Record<string, unknown> }>(u.id, "discovery_profile");
    expect(p).toEqual({ app00: [], app01: {}, app02: {} });
    await sql("insert into public.app01_stage_history(user_id, stage_no, version, answers) values ($1, 1, 1, '{\"q9\":\"海の見える家\"}')", [u.id]);
    expect((await rpc<{ app01: Record<string, { q9: string }> }>(u.id, "discovery_profile")).app01["1"].q9).toBe("海の見える家");
  });
  it("APP01 全 10 LEVEL の最新の確定版（家計簿・ビジョンボード・目標を含む）。他人の記録は含まれず、APP01 のデータは変わらない", async () => {
    const u = await invitedUser(root.id, [APP]);
    const other = await invitedUser(root.id, [APP]);
    for (let s = 1; s <= 10; s++) {
      await sql("insert into public.app01_stage_history(user_id, stage_no, version, answers) values ($1, $2, 1, $3)", [u.id, s, JSON.stringify({ old: s })]);
      await sql("insert into public.app01_stage_history(user_id, stage_no, version, answers) values ($1, $2, 2, $3)", [u.id, s, JSON.stringify({ v: s })]);
    }
    await sql("insert into public.app01_stage_history(user_id, stage_no, version, answers) values ($1, 3, 3, $2)",
      [u.id, JSON.stringify({ images: [{ key: `${u.id}/APP01/x.jpg`, when: "2030年", caption: "海辺" }] })]);
    await sql("insert into public.app01_stage_history(user_id, stage_no, version, answers) values ($1, 2, 1, '{\"q1\": 999}')", [other.id]);
    const before = await sql("select count(*)::int n, md5(string_agg(answers::text, ',' order by stage_no, version)) h from public.app01_stage_history where user_id = $1", [u.id]);
    const p = await rpc<{ app01: Record<string, Record<string, unknown>> }>(u.id, "discovery_profile");
    expect(Object.keys(p.app01).sort((a, b) => Number(a) - Number(b))).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
    expect(p.app01["2"]).toEqual({ v: 2 });
    expect(p.app01["9"]).toEqual({ v: 9 });
    expect((p.app01["3"].images as { caption: string }[])[0].caption).toBe("海辺");
    expect(JSON.stringify(p)).not.toContain("999");
    const after = await sql("select count(*)::int n, md5(string_agg(answers::text, ',' order by stage_no, version)) h from public.app01_stage_history where user_id = $1", [u.id]);
    expect(after).toEqual(before);
  });
  it("旧 APP02（成長戦略）の本人の記述を 7 つの力に対応づけて返す。他人の記録・空欄は含まれず、旧 APP02 のデータは変わらない", async () => {
    const u = await invitedUser(root.id, [APP]);
    const other = await invitedUser(root.id, [APP]);
    const step = (uid: string, code: string, data: unknown) =>
      sql("insert into public.app02_steps(user_id, step_code, data) values ($1, $2, $3)", [uid, code, JSON.stringify(data)]);
    await step(u.id, "vision", { why: " 家族と海辺で暮らすため ", confirmed: true });
    await step(u.id, "sales", { relation: "想いを伝えて仲間を増やす", own_words: "伝える力は人生の土台", quiz: [] });
    await step(u.id, "abilities", { relations: { attraction: "出会いを増やす", management: "家計を整える", education: "  " }, relation_summary: "全体のまとめ" });
    await step(u.id, "position", { attraction: { evidence: "現在地の根拠" } });
    await step(other.id, "sales", { relation: "他人の記録XYZ" });
    const before = await sql("select md5(string_agg(user_id::text || step_code || data::text, ',' order by user_id, step_code)) h from public.app02_steps where user_id in ($1, $2)", [u.id, other.id]);
    const p = await rpc<{ app02: Record<string, unknown> }>(u.id, "discovery_profile");
    expect(p.app02).toEqual({
      vision_why: "家族と海辺で暮らすため",
      sales_own_words: "伝える力は人生の土台",
      relation_summary: "全体のまとめ",
      relations: { a1: "想いを伝えて仲間を増やす", a2: "出会いを増やす", a7: "家計を整える" },
    });
    expect(JSON.stringify(p)).not.toContain("他人の記録XYZ");
    expect(JSON.stringify(p)).not.toContain("現在地の根拠");
    const empty = await rpc<{ app02: Record<string, unknown> }>(other.id, "discovery_profile");
    expect(empty.app02).toEqual({ relations: { a1: "他人の記録XYZ" } });
    const after = await sql("select md5(string_agg(user_id::text || step_code || data::text, ',' order by user_id, step_code)) h from public.app02_steps where user_id in ($1, $2)", [u.id, other.id]);
    expect(after).toEqual(before);
    // 旧 APP02 の権限がなくても、本人の旧記録は DISCOVERY から読める（本人の記録のみ）。関数は利用者から直接呼べない
    await expectFail(rpc(u.id, "discovery_app02_legacy_of", [u.id]), /function|permission|does not exist/);
  });
});
