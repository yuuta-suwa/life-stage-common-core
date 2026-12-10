/**
 * APP02 DISCOVERY｜QUEST PROGRESS（D-92）
 * 管理者認可制・未認可者への非表示・完了記録が正本・二重加算なし・順序・正式修了は一度だけ・拒否されること。
 */
import { describe, it, expect, beforeAll } from "vitest";
import { expectFail, invitedUser, rpc, selectAs, sql, superAdmin } from "./helpers";
import { answersFor, testPack } from "../fixtures/discovery-test-pack";

type U = { id: string; email: string };
type P = { completed_count: number; progress_percent: number; completed_at: string | null; completion_seen: boolean; last_seen_count: number; completed_quests: { quest_no: number }[] };
let root: U;
beforeAll(async () => {
  root = await superAdmin();
});

const APP = "APP02_DISCOVERY";
const clear = async (uid: string, q: number) =>
  (await sql<{ r: boolean }>("select private.discovery_record_quest_clear($1, $2::smallint, 'test') as r", [uid, q]))[0].r;
const progress = (uid: string) => rpc<P>(uid, "discovery_progress");
type AccessApps = { apps: { code: string; granted: boolean }[] };

describe("DISCOVERY：管理者認可制と非表示", () => {
  it("未認可者の my_access には DISCOVERY が含まれない（名称も返さない）。付与された本人だけに返る", async () => {
    const none = await invitedUser(root.id, ["APP01"]);
    const ok = await invitedUser(root.id, [APP]);
    const a = await rpc<AccessApps>(none.id, "my_access");
    expect(a.apps.some((x) => x.code === APP)).toBe(false);
    expect(JSON.stringify(a)).not.toContain(APP);
    expect(JSON.stringify(a)).not.toContain("ディスカバリー");
    const b = await rpc<AccessApps>(ok.id, "my_access");
    expect(b.apps.find((x) => x.code === APP)?.granted).toBe(true);
    // 既存アプリの一覧表示は従来どおり（権限なしでも返る）
    expect(a.apps.some((x) => x.code === "APP00")).toBe(true);
  });

  it("未認可者は進捗 RPC・表・修了操作のすべてを拒否される", async () => {
    const none = await invitedUser(root.id, ["APP01"]);
    await expectFail(progress(none.id), "APP_ACCESS_DENIED");
    await expectFail(rpc(none.id, "discovery_mark_progress_seen"), "APP_ACCESS_DENIED");
    await expectFail(rpc(none.id, "discovery_complete"), "APP_ACCESS_DENIED");
    await expectFail(rpc(none.id, "discovery_mark_completion_seen"), "APP_ACCESS_DENIED");
    await expectFail(clear(none.id, 1), "APP_ACCESS_DENIED");
    expect(await selectAs(none.id, "select * from public.discovery_quest_clears")).toEqual([]);
  });

  it("利用者は工程の完了を直接記録できない（内部関数・表への書き込みは拒否）", async () => {
    const u = await invitedUser(root.id, [APP]);
    await expectFail(rpc(u.id, "discovery_record_quest_clear", [u.id, 1, "x"]), /function|permission|does not exist/);
    await expectFail(selectAs(u.id, "insert into public.discovery_quest_clears(user_id, quest_no) values (auth.uid(), 1)"), /permission denied/);
    await expectFail(selectAs(u.id, "update public.discovery_progress_state set completed_at = now()"), /permission denied/);
    expect((await progress(u.id)).completed_count).toBe(0);
  });

  it("他の利用者の完了記録は見えない", async () => {
    const a = await invitedUser(root.id, [APP]);
    const b = await invitedUser(root.id, [APP]);
    await clear(a.id, 1);
    expect(await selectAs(b.id, "select * from public.discovery_quest_clears where user_id = $1", [a.id])).toEqual([]);
    expect((await progress(b.id)).completed_count).toBe(0);
  });

  it("権限を取り消すと読めなくなり、記録は残る。再付与で同じ進捗から再開", async () => {
    const u = await invitedUser(root.id, [APP]);
    await clear(u.id, 1);
    await clear(u.id, 2);
    await rpc(root.id, "admin_set_entitlement", [u.id, APP, false, "test"]);
    await expectFail(progress(u.id), "APP_ACCESS_DENIED");
    expect((await rpc<AccessApps>(u.id, "my_access")).apps.some((x) => x.code === APP)).toBe(false);
    await rpc(root.id, "admin_set_entitlement", [u.id, APP, true, "test"]);
    expect((await progress(u.id)).progress_percent).toBe(20);
  });
});

describe("DISCOVERY：進捗の算出", () => {
  it("未開始は 0%。1工程ごとに 10%。同じ工程は二重加算しない", async () => {
    const u = await invitedUser(root.id, [APP]);
    expect(await progress(u.id)).toMatchObject({ completed_count: 0, progress_percent: 0, completed_at: null });
    expect(await clear(u.id, 1)).toBe(true);
    expect(await clear(u.id, 1)).toBe(false);
    expect((await progress(u.id)).progress_percent).toBe(10);
    expect(await clear(u.id, 2)).toBe(true);
    expect(await progress(u.id)).toMatchObject({ completed_count: 2, progress_percent: 20 });
  });

  it("前の工程が未完了なら記録しない。範囲外は拒否", async () => {
    const u = await invitedUser(root.id, [APP]);
    await expectFail(clear(u.id, 3), "DISCOVERY_PREVIOUS_QUEST_INCOMPLETE");
    await expectFail(clear(u.id, 11), "INVALID_REQUEST");
    await expectFail(clear(u.id, 0), "INVALID_REQUEST");
    expect((await progress(u.id)).completed_count).toBe(0);
  });

  it("10工程が揃うまで修了できない。修了は一度だけで、日時は再実行で変わらない", async () => {
    const u = await invitedUser(root.id, [APP]);
    for (let q = 1; q <= 9; q++) await clear(u.id, q);
    expect((await progress(u.id)).progress_percent).toBe(90);
    await expectFail(rpc(u.id, "discovery_complete"), "DISCOVERY_NOT_READY");
    await clear(u.id, 10);
    const p10 = await progress(u.id);
    expect(p10).toMatchObject({ progress_percent: 100, completed_at: null }); // 正式修了前は COMPLETE ではない
    // 13 修了条件（D-100）：直接記録しただけでは修了できない。必須回答と成果物の確認をそろえる
    await expectFail(rpc(u.id, "discovery_complete"), "DISCOVERY_NOT_READY");
    await sql("select private.discovery_import_content($1::jsonb, true, null)", [JSON.stringify(testPack())]);
    for (let q = 1; q <= 9; q++)
      for (const [k, v, h] of answersFor(q)) await rpc(u.id, "discovery_save_answer", [k, JSON.stringify(v), h, null]);
    const g = await rpc<{ version_no: number }>(u.id, "discovery_book_generate");
    await rpc(u.id, "discovery_book_confirm", [g.version_no]);
    const done = await rpc<P>(u.id, "discovery_complete");
    expect(done.completed_at).not.toBeNull();
    const again = await rpc<P>(u.id, "discovery_complete");
    expect(again.completed_at).toBe(done.completed_at);
    expect(done.completion_seen).toBe(false);
    expect((await rpc<P>(u.id, "discovery_mark_completion_seen")).completion_seen).toBe(true);
  });

  it("演出の要否：最後に見た工程数を記録し、端末を変えても同じ値", async () => {
    const u = await invitedUser(root.id, [APP]);
    await clear(u.id, 1);
    expect((await progress(u.id)).last_seen_count).toBe(0);
    expect((await rpc<P>(u.id, "discovery_mark_progress_seen")).last_seen_count).toBe(1);
    await clear(u.id, 2);
    expect(await progress(u.id)).toMatchObject({ completed_count: 2, last_seen_count: 1 });
  });

  it("修了前に修了演出の閲覧記録は付かない", async () => {
    const u = await invitedUser(root.id, [APP]);
    expect((await rpc<P>(u.id, "discovery_mark_completion_seen")).completion_seen).toBe(false);
  });
});

describe("管理者の詳細進捗・週次報告（admin_discovery_overview）", () => {
  it("担当範囲の状態と件数だけを返し、回答本文を含まない。一般利用者・MFA 未完了は拒否", async () => {
    const u = await invitedUser(root.id, [APP]);
    await clear(u.id, 1);
    await sql("insert into public.discovery_answers(user_id, item_key, value, status) values ($1, 'a1.lesson', '\"ok\"', 'answered'), ($1, 'q1.note', '\"秘密の願望メモ\"', 'answered'), ($1, 'a2.need', 'null', 'hold')", [u.id]);
    const monday = new Date(Date.now() + 9 * 3600000);
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    const week = monday.toISOString().slice(0, 10);
    type Row = { user_id: string; completed_count: number; cleared_this_week: number; answered: number; hold: number; abilities: { no: number; lesson: boolean; future: boolean }[] };
    const ov = await rpc<{ users: Row[] }>(root.id, "admin_discovery_overview", [week]);
    const mine = ov.users.find((r) => r.user_id === u.id)!;
    expect(mine.completed_count).toBe(1);
    expect(mine.cleared_this_week).toBe(1);
    expect(mine.hold).toBe(1);
    expect(mine.abilities[0]).toEqual({ no: 1, lesson: true, future: false });
    expect(JSON.stringify(ov)).not.toContain("秘密の願望メモ");
    // 権限のない利用者は含まれない
    const other = await invitedUser(root.id, ["APP01"]);
    expect(ov.users.some((r) => r.user_id === other.id)).toBe(false);
    await expectFail(rpc(u.id, "admin_discovery_overview", [week]), "FORBIDDEN");
    await expectFail(rpc(root.id, "admin_discovery_overview", [week], "aal1"), "MFA_REQUIRED");
    await expectFail(rpc(root.id, "admin_discovery_overview", ["1999-01-01"]), "INVALID_REQUEST");
  });
});
