/**
 * APP00 SELF DISCOVERY（D-61）：旅の開始・QUEST の順序・保存の競合防止・確定の版・VICTORY・日次・3 SCORE・権限（拒否）
 */
import { describe, it, expect, beforeAll } from "vitest";
import { randomUUID } from "node:crypto";
import { expectFail, invitedUser, rpc, selectAs, sql, superAdmin } from "./helpers";

type U = { id: string; email: string };
let root: U;
beforeAll(async () => {
  root = await superAdmin();
});

const start = (uid: string) => rpc(uid, "a0_save_profile", [{ consent_version: "2026-12" }]);
const save = (uid: string, no: number, answers: Record<string, unknown> | null, expected: string | null = null, step: string | null = "mission") =>
  rpc<{ updated_at: string; status: string; version: number }>(uid, "a0_save_quest", [no, answers, step, expected]);
const treasure = (uid: string, no: number, text: string) => rpc(uid, "a0_save_discovery", [no, { cards: [] }, text, null]);
const confirm = (uid: string, no: number) => rpc<{ version: number; changed: boolean }>(uid, "a0_confirm_quest", [no]);
async function clear(uid: string, no: number) {
  await save(uid, no, { q1: `回答 ${no}` });
  await treasure(uid, no, `発見 ${no}`);
  return confirm(uid, no);
}
const victory = { category: "overcome", period: "student", age_label: "17歳", title: "部活の大会で最後まで走り切った", action: "毎朝練習した", result: "完走できた", strength: "継続力" };

describe("APP00：旅の開始と QUEST", () => {
  it("同意して旅を始めるまでは保存できない。QUEST01 から順に開く", async () => {
    const u = await invitedUser(root.id, ["APP00"]);
    await expectFail(save(u.id, 1, { q1: "x" }), "APP00_NOT_STARTED");
    await expectFail(rpc(u.id, "a0_save_profile", [{ consent_version: " " }]), "CONSENT_REQUIRED");
    await start(u.id);
    await expectFail(save(u.id, 2, { q1: "x" }), "QUEST_LOCKED");
    await save(u.id, 1, { "Q01-01": "挑戦の途中" });
    await expectFail(confirm(u.id, 1), "TREASURE_REQUIRED");
    await treasure(u.id, 1, "仕事は充実、健康を見直したい");
    expect(await confirm(u.id, 1)).toMatchObject({ version: 1, changed: true });
    expect((await save(u.id, 2, { x: "y" })).status).toBe("in_progress");
  });

  it("他の端末で先に保存されていたら上書きしない（CONFLICT）。最新の時刻なら保存できる", async () => {
    const u = await invitedUser(root.id, ["APP00"]);
    await start(u.id);
    const a = await save(u.id, 1, { q: "端末A" });
    const b = await save(u.id, 1, { q: "端末B" }, a.updated_at);
    await expectFail(save(u.id, 1, { q: "古い端末A" }, a.updated_at), "CONFLICT");
    await save(u.id, 1, { q: "最新に追従" }, b.updated_at);
    const [row] = await selectAs<{ answers: { q: string } }>(u.id, "select answers from public.a0_quests where quest_no = 1");
    expect(row.answers.q).toBe("最新に追従");
  });

  it("確定済みを編集すると進行中に戻り、再確定で新しい版。履歴は改ざんできない", async () => {
    const u = await invitedUser(root.id, ["APP00"]);
    await start(u.id);
    await clear(u.id, 1);
    expect((await save(u.id, 1, { q1: "書き直し" })).status).toBe("in_progress");
    expect(await confirm(u.id, 1)).toMatchObject({ version: 2 });
    const hist = await selectAs<{ version: number; answers: { q1: string } }>(u.id, "select version, answers from public.a0_quest_history where quest_no = 1 order by version");
    expect(hist.map((h) => h.answers.q1)).toEqual(["回答 1", "書き直し"]);
    await expectFail(sql("update public.a0_quest_history set treasure = 'x' where user_id = $1", [u.id]), "HISTORY_IMMUTABLE");
  });

  it("Q05 は経験の記録が必要。VICTORY は二重登録せず、非掲載でも削除されず、作品の版が残る", async () => {
    const u = await invitedUser(root.id, ["APP00"]);
    await start(u.id);
    for (let i = 1; i <= 4; i++) await clear(u.id, i);
    await save(u.id, 5, { strengths: "継続力" });
    await treasure(u.id, 5, "続ける力がある");
    await expectFail(confirm(u.id, 5), "VICTORY_REQUIRED");
    const key = randomUUID();
    const a = await rpc<{ id: string }>(u.id, "a0_save_victory", [null, key, victory]);
    expect(await rpc(u.id, "a0_save_victory", [null, key, victory])).toMatchObject({ id: a.id, duplicate_request: true });
    await expectFail(rpc(u.id, "a0_save_victory", [null, randomUUID(), { ...victory, title: "" }]), "REQUIRED_MISSING");
    await rpc(u.id, "a0_save_journey", ["roots", { feel: "よく頑張ってきた" }]);
    expect(await rpc(u.id, "a0_confirm_journey", [])).toMatchObject({ version: 1, count: 1 });
    await rpc(u.id, "a0_save_victory", [a.id, null, { ...victory, included: false }]);
    await expectFail(rpc(u.id, "a0_confirm_journey", []), "VICTORY_REQUIRED");
    expect((await selectAs(u.id, "select id from public.a0_victories")).length).toBe(1);
    expect(await confirm(u.id, 5)).toMatchObject({ version: 1 });
  });

  it("DAILY VICTORY・約束・30日実践・3 SCORE（15項目そろうまで保存しない）", async () => {
    const u = await invitedUser(root.id, ["APP00"]);
    // 開始時の測定は旅の開始前でもできる
    await expectFail(rpc(u.id, "a0_save_score", ["start", JSON.stringify(Array(14).fill(3))]), "SCORE_INCOMPLETE");
    await expectFail(rpc(u.id, "a0_save_score", ["start", JSON.stringify([...Array(14).fill(3), 6])]), "SCORE_INCOMPLETE");
    await rpc(u.id, "a0_save_score", ["start", JSON.stringify(Array(15).fill(3))]);
    await expectFail(rpc(u.id, "a0_save_score", ["end", JSON.stringify(Array(15).fill(4))]), "APP00_NOT_STARTED");
    await start(u.id);
    const key = randomUUID();
    await rpc(u.id, "a0_add_daily", [key, "2026-11-30", { choice: "朝に散歩した" }]);
    expect(await rpc(u.id, "a0_add_daily", [key, "2026-11-30", { choice: "朝に散歩した" }])).toMatchObject({ duplicate_request: true });
    await expectFail(rpc(u.id, "a0_add_daily", [randomUUID(), "2999-01-01", { choice: "x" }]), "FUTURE_DATE");
    await expectFail(rpc(u.id, "a0_add_daily", [randomUUID(), "2026-11-30", { choice: " " }]), "REQUIRED_MISSING");
    const c = await rpc<{ id: string }>(u.id, "a0_save_commitment", [null, randomUUID(), { promise: "毎朝10分読書", due_on: "2026-12-31" }]);
    await rpc(u.id, "a0_save_commitment", [c.id, null, { promise: "毎朝10分読書", result: "partial", learning: "朝は忙しい" }]);
    await rpc(u.id, "a0_save_practice", [1, "2026-11-30", "経験を1つ書いた"]);
    await expectFail(rpc(u.id, "a0_save_practice", [31, null, "x"]), "INVALID_REQUEST");
    expect((await selectAs(u.id, "select day_no from public.a0_practice")).length).toBe(1);
  });
});

describe("APP00：権限（拒否されること）", () => {
  it("APP00 の権限がない利用者・未ログインは使えない", async () => {
    const n = await invitedUser(root.id, ["APP01"]);
    await expectFail(start(n.id), "APP_ACCESS_DENIED");
    await expectFail(rpc(null, "a0_save_quest", [1, {}, null, null]), /permission denied|NOT_AUTHENTICATED/);
    await expectFail(selectAs(null, "select * from public.a0_quests"), /permission denied/);
  });

  it("他人の回答・経験・日次は読めず、操作もできない。テーブルへの直接書き込みも不可", async () => {
    const a = await invitedUser(root.id, ["APP00"]);
    const b = await invitedUser(root.id, ["APP00"]);
    await start(a.id);
    await start(b.id);
    await save(a.id, 1, { secret: "Aの回答" });
    const d = await rpc<{ id: string }>(a.id, "a0_add_daily", [randomUUID(), "2026-11-30", { choice: "Aの日次" }]);
    expect((await selectAs(b.id, "select * from public.a0_quests")).length).toBe(0);
    expect((await selectAs(b.id, "select * from public.a0_daily")).length).toBe(0);
    await expectFail(rpc(b.id, "a0_delete_daily", [d.id]), "NOT_FOUND");
    await expectFail(selectAs(a.id, "insert into public.a0_quests(user_id, quest_no) values ($1, 2)", [a.id]), /permission denied/);
    await expectFail(selectAs(a.id, "update public.a0_quests set status = 'completed'"), /permission denied/);
    // 管理者（Super Admin）も本人の本文は読めない
    expect((await selectAs(root.id, "select * from public.a0_quests where user_id = $1", [a.id])).length).toBe(0);
  });

  it("APP00 の修了で APP01 の権限は付与されない。APP01 権限がない場合、APP01 への連携は失敗する", async () => {
    const u = await invitedUser(root.id, ["APP00"]);
    await start(u.id);
    const snap = await rpc<{ snapshot_id: string }>(u.id, "confirm_snapshot", ["APP00", "self_discovery", "1.0", JSON.stringify({ discovery_id: randomUUID() })]);
    const tr = await rpc<{ status: string; error: string }>(u.id, "request_transfer", [snap.snapshot_id, "APP01", "1.0", "2026-12"]);
    expect(tr.status).toBe("failed");
    expect((await selectAs(u.id, "select app_code from public.app_entitlements where status = 'active' and app_code = 'APP01'")).length).toBe(0);
  });
});

describe("APP00：BOOK の共有（本人が選んだ章だけ・担当メンターのみ）", () => {
  it("担当メンターだけに共有でき、担当外は拒否。解除すると読めなくなる", async () => {
    const o = await invitedUser(root.id, ["APP00"]);
    await start(o.id);
    const mentor = await invitedUser(root.id, [], { role: "mentor" });
    const other = await invitedUser(root.id, [], { role: "mentor" });
    const scope = JSON.stringify({ kind: "app00_book", owner_name: "本人", chapters: [{ no: 1, en: "MY CURRENT POSITION", ja: "現在地", sections: [] }] });
    await expectFail(rpc(o.id, "create_share", [mentor.id, "APP00", "app00_book", null, scope, "read", null], "aal1"), "SHARE_TARGET_NOT_ALLOWED");
    await rpc(root.id, "admin_set_mentor_assignment", [mentor.id, o.id, "mentor", true]);
    const s = await rpc<{ share_id: string }>(o.id, "create_share", [mentor.id, "APP00", "app00_book", null, scope, "read", null], "aal1");
    expect(await selectAs(mentor.id, "select id from public.data_shares where app_code = 'APP00'")).toHaveLength(1);
    expect(await selectAs(other.id, "select id from public.data_shares where app_code = 'APP00'")).toHaveLength(0);
    // メンターは本人の APP00 本文テーブルを直接読めない
    expect(await selectAs(mentor.id, "select 1 from public.a0_quests")).toHaveLength(0);
    await rpc(o.id, "revoke_share", [s.share_id], "aal1");
    expect(await selectAs(mentor.id, "select id from public.data_shares where app_code = 'APP00' and status = 'active'")).toHaveLength(0);
  });
});
