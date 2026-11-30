/**
 * APP03 自己価値最大化（SELF_VALUE）E2E（D-59）
 * アプリ一覧 → HOME → 目標 → 新規登録（一の礼も同時）→ 二の礼・三の礼 → 完了・集計 → コミット共有文 → 日々の実践
 * → 教育資料 → 月間振り返り（下書き・提出・ChatGPT 相談文）→ 管理者は件数のみ → 権限なしは入れない → スマホで横はみ出しなし
 */
import fs from "node:fs";
import path from "node:path";
import { chromium, createUser, db, expect, loginContext, sql, step, summary } from "./lib.mjs";

const RUN = Date.now().toString(36);
const SA = `sv-sa-${RUN}@e2e.test`, U = `sv-u-${RUN}@e2e.test`, N = `sv-n-${RUN}@e2e.test`;
const SHOTS = process.env.E2E_SHOTS ?? "/tmp/e2e-shots";
fs.mkdirSync(SHOTS, { recursive: true });
const TODAY = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
const PARTNER = `山田先生${RUN}`;
const CONTENT = "仕事の段取りについて2時間かけて相談に乗っていただいた";

async function rpcAs(uid, fn, args = [], aal = "aal2") {
  await db.query("begin");
  try {
    await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: uid, role: "authenticated", aal })]);
    await db.query("set local role authenticated");
    const r = await db.query(`select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(",")}) as r`, args);
    await db.query("commit");
    return r.rows[0].r;
  } catch (e) { await db.query("rollback"); throw e; }
}
const okIs = (label) => (u) => decodeURIComponent(u.toString()).includes(`ok=${label}`);
const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

async function main() {
  await db.connect();
  const browser = await chromium.launch();
  const ids = {};
  console.log(`SELF VALUE E2E run ${RUN}`);

  await step("準備：Super Admin・APP03 自己価値最大化の利用者・権限なしの利用者", async () => {
    for (const e of [SA, U, N]) ids[e] = await createUser(e);
    const has = await sql("select 1 from public.admin_roles where role='super_admin' and revoked_at is null");
    if (!has.length) {
      const [{ r }] = await sql("select private.bootstrap_super_admin($1) as r", [SA]);
      await rpcAs(ids[SA], "accept_invitation", [r.token], "aal1");
    } else {
      await sql("insert into public.profiles(id,email,display_name,status) values($1,$2,'sa','active') on conflict do nothing", [ids[SA], SA]);
      await sql("insert into public.admin_roles(user_id, role) values($1,'super_admin')", [ids[SA]]);
    }
    for (const [e, apps] of [[U, ["SELF_VALUE"]], [N, ["APP01"]]]) {
      const inv = await rpcAs(ids[SA], "admin_create_invitation", [e, apps, null, "e2e", 72]);
      await rpcAs(ids[e], "accept_invitation", [inv.token], "aal1");
    }
  });

  const ctx = await loginContext(browser, U);
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: "http://localhost:3100" });
  const p = await ctx.newPage();
  let logId;

  await step("アプリ一覧に「APP03 自己価値最大化」が出て、開くと HOME（今月 0件／目標 未設定）", async () => {
    await p.goto("/account");
    const tile = p.locator('a[href="/apps/SELF_VALUE"]');
    expect(await tile.count() >= 1, "アプリ一覧にタイルがありません");
    await tile.first().click();
    await p.waitForURL(/\/apps\/SELF_VALUE$/);
    expect((await p.getByTestId("sv-completed").innerText()) === "0", "完了件数が0ではありません");
    expect((await p.getByTestId("sv-rate").innerText()) === "未設定", "目標未設定の表示がありません");
  });

  await step("目標を2件に設定 → 達成率 0%", async () => {
    await p.fill("#target", "2");
    await p.getByRole("button", { name: "目標を保存" }).click();
    await p.waitForURL(/ok=/);
    expect((await p.getByTestId("sv-rate").innerText()) === "0%", `達成率：${await p.getByTestId("sv-rate").innerText()}`);
  });

  await step("新規登録（一の礼も同時に記録）→ 詳細画面。送信をやり直しても二重登録しない", async () => {
    await p.goto("/apps/SELF_VALUE/logs/new");
    await p.fill("#counterpart", PARTNER);
    await p.locator('input[name="kind"][value="indirect"]').check();
    await p.fill("#content", CONTENT);
    await p.fill("#amount", "2時間");
    await p.fill("#commitment", "教わった段取りを毎朝実践する");
    await p.fill("#commit_due", "2027-01-31");
    await p.locator("details.sv-rei-inline summary").click();
    await p.locator('input[name="with_rei1"]').check();
    await p.fill("#rei_content", "貴重なお時間をいただき、ありがとうございました。");
    const key = await p.locator('input[name="client_key"]').inputValue();
    await p.getByRole("button", { name: "保存する" }).click();
    await p.waitForURL(/\/logs\/[0-9a-f-]{36}\?ok=/);
    logId = p.url().match(/logs\/([0-9a-f-]{36})/)[1];
    expect(await p.getByTestId("rei1").locator(".ok-text").count() === 1, "一の礼が記録されていません");
    // 同じ client_key で再送信（通信エラー時の再試行に相当）
    const again = await rpcAs(ids[U], "sv_save_log", [null, key, { counterpart: PARTNER, kind: "indirect", content: CONTENT }]);
    expect(again.id === logId && again.duplicate_request === true, "二重登録されました");
    const [{ n }] = await sql("select count(*)::int as n from public.sv_logs where user_id=$1", [ids[U]]);
    expect(n === 1, `ログが ${n} 件あります`);
  });

  await step("二の礼の日付は一の礼の日より前を選べない（min）。二の礼・三の礼を記録すると完了", async () => {
    const f2 = p.getByTestId("rei2");
    expect((await f2.locator('input[name="practiced_on"]').getAttribute("min")) === TODAY, "二の礼の日付の下限がありません");
    await f2.locator('textarea[name="applied"]').fill("毎朝の段取りを実践した");
    await f2.locator('textarea[name="growth"]').fill("残業が週5時間減った");
    await f2.locator('textarea[name="rei_content"]').fill("前回の学びを実践して、残業が減りました。");
    await f2.getByRole("button", { name: "二の礼を記録" }).click();
    await p.waitForURL(okIs("二の礼"));
    const f3 = p.getByTestId("rei3");
    await f3.locator('input[name="achieved_goal"]').fill("プロジェクトの期限内完了");
    await f3.locator('textarea[name="result"]').fill("3か月のプロジェクトを期限内に完了");
    await f3.locator('textarea[name="rei_content"]').fill("あの時お時間をいただいたおかげで目標を達成できました。");
    await f3.getByRole("button", { name: "三の礼を記録" }).click();
    await p.waitForURL(okIs("三の礼"));
    expect((await p.getByTestId("sv-status").innerText()) === "完了", "完了になっていません");
    await p.screenshot({ path: path.join(SHOTS, "sv-detail.png"), fullPage: true });
  });

  await step("HOME：完了 1／目標 2・達成率 50%・三の礼 1（月の集計に反映）", async () => {
    await p.goto("/apps/SELF_VALUE");
    expect((await p.getByTestId("sv-completed").innerText()) === "1", "完了件数が1ではありません");
    expect((await p.getByTestId("sv-rate").innerText()) === "50%", `達成率：${await p.getByTestId("sv-rate").innerText()}`);
    await p.screenshot({ path: path.join(SHOTS, "sv-home.png"), fullPage: true });
  });

  await step("コミット送付：相手・恩・コミットが入った文章をコピーでき、LINE・メールのリンクがある", async () => {
    await p.goto(`/apps/SELF_VALUE/logs/${logId}`);
    const box = p.getByTestId("sv-commit");
    const text = await box.locator("textarea").inputValue();
    expect(text.startsWith(`${PARTNER}さん`) && text.includes("教わった段取りを毎朝実践する") && text.includes("2027年1月31日"), "文章が不正です");
    await box.getByRole("button", { name: "文章をコピー" }).click();
    expect((await p.evaluate(() => navigator.clipboard.readText())) === text, "コピーされていません");
    expect((await box.getByRole("link", { name: "LINE で送る" }).getAttribute("href")).startsWith("https://line.me/R/share?text="), "LINE のリンクがありません");
    expect((await box.getByRole("link", { name: "メールで送る" }).getAttribute("href")).startsWith("mailto:?subject="), "メールのリンクがありません");
  });

  await step("日々の実践記録を追加できる", async () => {
    await p.fill("#p_note", "朝の段取りを10分で終えた");
    await p.getByRole("button", { name: "記録する" }).click();
    await p.waitForURL(/ok=/);
    expect((await p.locator(".sv-practices").innerText()).includes("朝の段取りを10分で終えた"), "実践記録が表示されません");
  });

  await step("一覧：完了タブに出て、検索できる", async () => {
    await p.goto("/apps/SELF_VALUE/logs?view=completed");
    expect((await p.locator(".sv-list").innerText()).includes(PARTNER), "完了タブにありません");
    await p.goto(`/apps/SELF_VALUE/logs?view=all&q=${encodeURIComponent("存在しない語")}`);
    expect(await p.locator(".sv-list").count() === 0, "検索で絞り込めません");
  });

  await step("教育資料：3枚の画像が表示される", async () => {
    await p.goto("/apps/SELF_VALUE/learn");
    const imgs = p.locator(".sv-edu img");
    expect(await imgs.count() === 3, "画像が3枚ありません");
    for (let i = 0; i < 3; i++) {
      await imgs.nth(i).scrollIntoViewIfNeeded();
      await p.waitForFunction((el) => el.complete && el.naturalWidth > 0, await imgs.nth(i).elementHandle());
    }
  });

  await step("月間振り返り：下書き → 提出。ChatGPT 相談文は既定で相手名を含まない", async () => {
    await p.goto("/apps/SELF_VALUE/reflection");
    await p.fill("#q1", "頼んでいない資料づくりの恩に気づけた");
    await p.getByRole("button", { name: "下書き保存" }).click();
    await p.waitForURL(okIs("下書き"));
    expect((await p.locator("#q1").inputValue()).includes("資料づくり"), "下書きが保存されていません");
    await p.getByRole("button", { name: "提出する" }).click();
    await p.waitForURL(okIs("提出"));
    expect((await p.locator(".toolbar .badge").innerText()) === "提出済み", "提出済みになりません");
    const panel = p.locator(".review-panel").first();
    await panel.locator("summary").first().click();
    await panel.locator("details summary").click();
    const prompt = await panel.locator(".review-preview").innerText();
    expect(prompt.includes("三の礼まで完了：1件") && prompt.includes("資料づくりの恩") && !prompt.includes(PARTNER), "相談文が不正です");
  });

  await step("スマホ幅：HOME・詳細・振り返りで横はみ出しなし", async () => {
    const m = await loginContext(browser, U, { viewport: { width: 375, height: 800 } });
    const mp = await m.newPage();
    for (const u of ["/apps/SELF_VALUE", `/apps/SELF_VALUE/logs/${logId}`, "/apps/SELF_VALUE/logs", "/apps/SELF_VALUE/reflection", "/apps/SELF_VALUE/learn"]) {
      await mp.goto(u);
      expect(await noOverflow(mp), `横はみ出し：${u}`);
    }
    await mp.goto("/apps/SELF_VALUE");
    await mp.screenshot({ path: path.join(SHOTS, "sv-home-phone.png"), fullPage: true });
    await m.close();
  });

  await step("管理者：件数のみ表示され、相手名・恩の内容は出ない", async () => {
    const a = await loginContext(browser, SA, { mfa: true });
    const ap = await a.newPage();
    await ap.goto("/admin/self-value");
    const t = await ap.locator("main").innerText();
    expect(t.includes(U), "利用者の行がありません");
    expect(!t.includes(PARTNER) && !t.includes(CONTENT), "本文が表示されています");
    await ap.screenshot({ path: path.join(SHOTS, "sv-admin.png"), fullPage: true });
    await a.close();
  });

  await step("権限のない利用者は APP03 自己価値最大化に入れない", async () => {
    const n = await loginContext(browser, N);
    const np = await n.newPage();
    await np.goto("/apps/SELF_VALUE");
    expect(await np.getByTestId("sv-top").count() === 0, "権限なしで HOME が表示されました");
    await np.goto(`/apps/SELF_VALUE/logs/${logId}`);
    expect(!(await np.locator("body").innerText()).includes(CONTENT), "他人のログが見えました");
    await n.close();
  });

  await ctx.close();
  await browser.close();
  await db.end();
  const { failed } = summary();
  process.exit(failed.length ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });
