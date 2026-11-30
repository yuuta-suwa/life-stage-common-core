/**
 * APP03 自己価値最大化（SELF_VALUE）第1弾：恩感力・三の礼（D-59）
 * 登録・二重登録防止・段階の順序と日付・完了日・月間集計（暦月・完了月にだけ1件）・中止・本人限定・管理者は件数のみ
 */
import { describe, it, expect, beforeAll } from "vitest";
import { randomUUID } from "node:crypto";
import { expectFail, invitedUser, rpc, selectAs, sql, superAdmin } from "./helpers";

type U = { id: string; email: string };
type Stats = { completed: number; recognized: number; s1: number; s2: number; s3: number; open_at_end: number; target: number | null; cumulative: number; year_target: number | null; year_completed: number };
let root: U;
beforeAll(async () => {
  root = await superAdmin();
});

const base = { counterpart: "山田さん", kind: "direct", content: "仕事の進め方を教わった", amount: "2時間" };
const create = (uid: string, data: Record<string, unknown> = {}, key = randomUUID()) =>
  rpc<{ id: string; duplicate_request?: boolean }>(uid, "sv_save_log", [null, key, { ...base, ...data }]);
const stage = (uid: string, log: string, n: number, data: Record<string, unknown>) =>
  rpc<{ stage: number; status: string; completed_on: string | null }>(uid, "sv_record_stage", [log, n, { content: `礼${n}`, result: "達成", ...data }]);
const month = async (uid: string, ym: string) => (await rpc<{ month: Stats; series: { ym: string; completed: number }[] }>(uid, "sv_dashboard", [ym]));

describe("APP03 自己価値最大化：恩感ログと三段階", () => {
  it("必須項目・未来日を拒否し、同じ送信の再試行は二重登録しない", async () => {
    const u = await invitedUser(root.id, ["SELF_VALUE"]);
    await expectFail(create(u.id, { counterpart: "" }), "REQUIRED_MISSING");
    await expectFail(create(u.id, { content: " " }), "REQUIRED_MISSING");
    await expectFail(create(u.id, { recognized_on: "2999-01-01" }), "FUTURE_DATE");
    await expectFail(create(u.id, { kind: "other" }), "INVALID_REQUEST");
    const key = randomUUID();
    const a = await create(u.id, { recognized_on: "2026-01-05" }, key);
    const b = await create(u.id, { recognized_on: "2026-01-05" }, key);
    expect(b).toMatchObject({ id: a.id, duplicate_request: true });
    expect((await selectAs(u.id, "select id from public.sv_logs")).length).toBe(1);
  });

  it("前の段階がないと次の段階は登録できず、日付は認識日以降・前段階以降。三の礼で完了（完了日＝三の礼の日）", async () => {
    const u = await invitedUser(root.id, ["SELF_VALUE"]);
    const { id } = await create(u.id, { recognized_on: "2026-03-10" });
    await expectFail(stage(u.id, id, 2, { practiced_on: "2026-03-12" }), "REI_LOCKED");
    await expectFail(stage(u.id, id, 1, { practiced_on: "2026-03-09" }), "REI_DATE_ORDER");
    await expectFail(stage(u.id, id, 1, { practiced_on: "2999-03-09" }), "FUTURE_DATE");
    expect(await stage(u.id, id, 1, { practiced_on: "2026-03-11" })).toMatchObject({ stage: 1, status: "active" });
    await expectFail(stage(u.id, id, 2, { practiced_on: "2026-03-10" }), "REI_DATE_ORDER");
    await stage(u.id, id, 2, { practiced_on: "2026-04-01", next_meet_on: "2026-05-01" });
    await expectFail(stage(u.id, id, 3, { practiced_on: "2026-05-02", result: "" }), "REQUIRED_MISSING");
    expect(await stage(u.id, id, 3, { practiced_on: "2026-05-02" })).toMatchObject({ stage: 3, status: "completed", completed_on: "2026-05-02" });
    // 後の段階があるうちは前の段階を取り消せない。三の礼を取り消すと完了が外れる
    await expectFail(rpc(u.id, "sv_clear_stage", [id, 2]), "REI_HAS_LATER");
    expect(await rpc(u.id, "sv_clear_stage", [id, 3])).toMatchObject({ stage: 2, status: "active" });
    const hist = await selectAs<{ action: string }>(u.id, "select action from public.sv_log_history where log_id = $1 order by id", [id]);
    expect(hist.map((h) => h.action)).toEqual(["create", "stage1", "stage2", "stage3", "clear_stage3"]);
  });

  it("月間集計：11月認識・12月一の礼・二の礼・1月三の礼 → 完了は1月だけ1件。未完了は月末に繰り越し", async () => {
    const u = await invitedUser(root.id, ["SELF_VALUE"]);
    const { id } = await create(u.id, { recognized_on: "2025-11-20" });
    await stage(u.id, id, 1, { practiced_on: "2025-12-01" });
    await stage(u.id, id, 2, { practiced_on: "2025-12-20" });
    await stage(u.id, id, 3, { practiced_on: "2026-01-15" });
    const other = await create(u.id, { recognized_on: "2025-12-05" }); // 未完了
    void other;
    const nov = (await month(u.id, "2025-11")).month;
    const dec = (await month(u.id, "2025-12")).month;
    const jan = await month(u.id, "2026-01");
    expect(nov).toMatchObject({ completed: 0, recognized: 1, s1: 0, open_at_end: 1 });
    expect(dec).toMatchObject({ completed: 0, recognized: 1, s1: 1, s2: 1, open_at_end: 2 });
    expect(jan.month).toMatchObject({ completed: 1, s3: 1, open_at_end: 1, cumulative: 1, year_completed: 1 });
    expect(jan.series.find((s) => s.ym === "2026-01")?.completed).toBe(1);
    expect(jan.series.length).toBe(12);
  });

  it("目標：未設定は null（0除算しない）、年間目標は月の合計、変更履歴が残る", async () => {
    const u = await invitedUser(root.id, ["SELF_VALUE"]);
    expect((await month(u.id, "2026-02")).month.target).toBeNull();
    await rpc(u.id, "sv_set_goal", ["2026-02", 5]);
    await rpc(u.id, "sv_set_goal", ["2026-02", 8]);
    await rpc(u.id, "sv_set_goal", ["2026-03", 4]);
    const m = (await month(u.id, "2026-02")).month;
    expect(m).toMatchObject({ target: 8, year_target: 12 });
    await expectFail(rpc(u.id, "sv_set_goal", ["2026-13", 1]), "INVALID_REQUEST");
    await expectFail(rpc(u.id, "sv_set_goal", ["2026-02", -1]), "INVALID_REQUEST");
    const h = await selectAs<{ before: number | null; after: number }>(u.id, "select before, after from public.sv_goal_history where ym = '2026-02' order by id");
    expect(h).toEqual([{ before: null, after: 5 }, { before: 5, after: 8 }]);
  });

  it("中止は理由が必要で、中止中は段階を登録できず完了に数えない。完了済みは中止できない", async () => {
    const u = await invitedUser(root.id, ["SELF_VALUE"]);
    const { id } = await create(u.id, { recognized_on: "2026-06-01" });
    await expectFail(rpc(u.id, "sv_set_status", [id, "cancelled", ""]), "REASON_REQUIRED");
    await rpc(u.id, "sv_set_status", [id, "cancelled", "連絡が取れなくなった"]);
    await expectFail(stage(u.id, id, 1, { practiced_on: "2026-06-02" }), "LOG_CANCELLED");
    expect((await month(u.id, "2026-06")).month.open_at_end).toBe(0);
    await rpc(u.id, "sv_set_status", [id, "active", ""]);
    await stage(u.id, id, 1, { practiced_on: "2026-06-02" });
    await stage(u.id, id, 2, { practiced_on: "2026-06-03" });
    await stage(u.id, id, 3, { practiced_on: "2026-06-04" });
    await expectFail(rpc(u.id, "sv_set_status", [id, "cancelled", "x"]), "ALREADY_COMPLETED");
    // 削除すると集計から外れる
    await rpc(u.id, "sv_delete_log", [id]);
    expect((await month(u.id, "2026-06")).month.completed).toBe(0);
    expect((await selectAs(u.id, "select id from public.sv_logs")).length).toBe(0);
  });

  it("日々の実践記録・月間振り返り（下書き→提出・履歴）", async () => {
    const u = await invitedUser(root.id, ["SELF_VALUE"]);
    const { id } = await create(u.id);
    await rpc(u.id, "sv_add_practice", [id, "2026-07-01", "朝の挨拶を自分から"]);
    await expectFail(rpc(u.id, "sv_add_practice", [id, "2999-07-01", "x"]), "FUTURE_DATE");
    expect((await selectAs(u.id, "select id from public.sv_practices where log_id = $1", [id])).length).toBe(1);
    await rpc(u.id, "sv_save_reflection", ["2026-07", { q1: "下書き" }, "", false]);
    expect(await rpc(u.id, "sv_save_reflection", ["2026-07", { q1: "提出" }, "AIメモ", true])).toMatchObject({ status: "submitted" });
    expect((await selectAs(u.id, "select status from public.sv_reflection_history where ym = '2026-07'")).length).toBe(2);
  });
});

describe("APP03 自己価値最大化：権限（拒否されること）", () => {
  it("アプリ権限がない利用者・未ログインは使えない", async () => {
    const noApp = await invitedUser(root.id, ["APP01"]);
    await expectFail(create(noApp.id), "APP_ACCESS_DENIED");
    await expectFail(rpc(noApp.id, "sv_dashboard", ["2026-01"]), "APP_ACCESS_DENIED");
    await expectFail(rpc(null, "sv_dashboard", ["2026-01"]), /permission denied|NOT_AUTHENTICATED/);
    await expectFail(selectAs(null, "select * from public.sv_logs"), /permission denied/);
  });

  it("他人のログは読めず、段階・状態・削除・実践も操作できない。直接の書き込みも不可", async () => {
    const a = await invitedUser(root.id, ["SELF_VALUE"]);
    const b = await invitedUser(root.id, ["SELF_VALUE"]);
    const { id } = await create(a.id);
    expect((await selectAs(b.id, "select id from public.sv_logs")).length).toBe(0);
    await expectFail(rpc(b.id, "sv_save_log", [id, null, base]), "NOT_FOUND");
    await expectFail(stage(b.id, id, 1, { practiced_on: "2026-01-01" }), "NOT_FOUND");
    await expectFail(rpc(b.id, "sv_set_status", [id, "on_hold", "x"]), "NOT_FOUND");
    await expectFail(rpc(b.id, "sv_delete_log", [id]), "NOT_FOUND");
    await expectFail(rpc(b.id, "sv_add_practice", [id, "2026-01-01", "x"]), "NOT_FOUND");
    await expectFail(selectAs(a.id, "insert into public.sv_logs(user_id, client_key, counterpart, kind, content, recognized_on) values ($1, gen_random_uuid(), 'x', 'direct', 'x', current_date)", [a.id]), /permission denied/);
    await expectFail(selectAs(a.id, "update public.sv_logs set status = 'completed'"), /permission denied/);
  });

  it("アプリ権限を外すと自分のログも読めなくなる", async () => {
    const u = await invitedUser(root.id, ["SELF_VALUE"]);
    await create(u.id);
    await sql("update public.app_entitlements set status = 'revoked', revoked_at = now() where user_id = $1 and app_code = 'SELF_VALUE'", [u.id]);
    expect((await selectAs(u.id, "select id from public.sv_logs")).length).toBe(0);
  });

  it("管理者の集計は件数のみ（相手名・内容を含まない）。一般利用者・MFA 未完了は拒否", async () => {
    const u = await invitedUser(root.id, ["SELF_VALUE"]);
    await create(u.id, { recognized_on: "2026-08-03", counterpart: "秘密の相手" });
    const rows = await rpc<{ user_id: string; stats: Stats }[]>(root.id, "admin_sv_overview", ["2026-08"]);
    const mine = rows.find((r) => r.user_id === u.id);
    expect(mine?.stats.recognized).toBe(1);
    expect(JSON.stringify(rows)).not.toContain("秘密の相手");
    expect(JSON.stringify(rows)).not.toContain(base.content);
    // 管理者もテーブルを直接は読めない（本人のみ）
    expect((await selectAs(root.id, "select id from public.sv_logs where user_id = $1", [u.id])).length).toBe(0);
    await expectFail(rpc(u.id, "admin_sv_overview", ["2026-08"]), "FORBIDDEN");
    await expectFail(rpc(root.id, "admin_sv_overview", ["2026-08"], "aal1"), "MFA_REQUIRED");
  });
});
