/**
 * HOME（ログイン後のホーム画面）E2E：デザイン案どおりの構成・状態表示・MY PAGE への移設・端末別の表示。
 * 実行：E2E_LOCAL_SECRET_KEY=... node tests/e2e/home.e2e.mjs（ローカル Supabase と next start -p 3100 が必要）
 */
import fs from "node:fs";
import path from "node:path";
import { chromium, createUser, db, expect, loginContext, sql, step, summary } from "./lib.mjs";

const RUN = Date.now().toString(36);
const SA = `home-sa-${RUN}@e2e.test`, U = `home-u-${RUN}@e2e.test`;
const OUT = process.env.E2E_SHOTS ?? "/tmp/e2e-shots";
const SHOTS = path.join(OUT, "screens");
fs.mkdirSync(SHOTS, { recursive: true });
const BASE = "http://localhost:3100";
const DEVICES = {
  pc: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  "ipad-landscape": { viewport: { width: 1194, height: 834 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  "ipad-portrait": { viewport: { width: 834, height: 1194 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  iphone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  "iphone-se-320": { viewport: { width: 320, height: 640 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
};
const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

async function rpcAs(uid, fn, args = [], aal = "aal1") {
  await db.query("begin");
  try {
    await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: uid, role: "authenticated", aal })]);
    await db.query("set local role authenticated");
    const r = await db.query(`select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(",")}) as r`, args);
    await db.query("commit");
    return r.rows[0].r;
  } catch (e) { await db.query("rollback"); throw e; }
}

(async () => {
  await db.connect();
  const browser = await chromium.launch();
  const ids = {};

  await step("準備：利用者（APP00・APP01・SELF_VALUE の権限）", async () => {
    for (const e of [SA, U]) ids[e] = await createUser(e);
    const has = await sql("select 1 from public.admin_roles where role='super_admin' and revoked_at is null");
    if (!has.length) {
      const [{ r }] = await sql("select private.bootstrap_super_admin($1) as r", [SA]);
      await rpcAs(ids[SA], "accept_invitation", [r.token]);
    } else {
      await sql("insert into public.profiles(id,email,display_name,status) values($1,$2,'sa','active') on conflict do nothing", [ids[SA], SA]);
      await sql("insert into public.admin_roles(user_id, role) values($1,'super_admin')", [ids[SA]]);
    }
    const inv = await rpcAs(ids[SA], "admin_create_invitation", [U, ["APP00", "APP01", "SELF_VALUE"], null, "e2e", 72], "aal2");
    await rpcAs(ids[U], "accept_invitation", [inv.token]);
    await sql("update public.profiles set display_name = '諏訪 未来' where id = $1", [ids[U]]);
  });

  await step("H01 構成：タイトル・4 つのアプリ（絵・名称・説明・状態）・MORE APPS・MY PAGE", async () => {
    const ctx = await loginContext(browser, U, DEVICES.pc);
    const p = await ctx.newPage();
    await p.goto(`${BASE}/account`);
    expect((await p.locator(".lh-title h1").innerText()).trim() === "LIFE STAGE PROGRAM", "タイトル");
    expect((await p.locator(".lh-title p").innerText()).includes("あなたのための人生創造&人生経営プログラム"), "副題");
    for (const code of ["APP00", "APP01"]) expect(await p.getByTestId(`ls-app-${code}`).count() === 1, `${code} は開ける`);
    expect((await p.locator(".lh-card").count()) === 4, "主アプリのカードは 4 枚");
    const imgs = await p.locator(".lh-art img").evaluateAll((els) => els.map((e) => e.complete && e.naturalWidth > 0));
    expect(imgs.length === 4, `カードの絵（${imgs.length}）`);
    expect((await p.locator(".lh-card.off").count()) === 2, "権限のない APP02・APP03 は押せない表示");
    expect((await p.getByTestId("ls-app-APP00").innerText()).includes("未開始"), "APP00 の状態");
    expect((await p.getByTestId("ls-mini-SELF_VALUE").locator("a").count()) === 1, "SELF VALUE は開ける");
    expect((await p.getByTestId("ls-mini-PRIORITY_MANAGEMENT").innerText()).includes("準備中"), "未登録のアプリは準備中");
    expect(await p.getByTestId("ls-continue-cta").isVisible(), "続きから");
    expect(!(await p.locator("#display_name").count()), "設定は HOME に出さない（MY PAGE に移設）");
    await p.screenshot({ path: path.join(SHOTS, "home-pc-full.png"), fullPage: true });
    await ctx.close();
  });

  await step("H02 MY PAGE：大きな札から開き、表示名の保存は MY PAGE に戻る", async () => {
    const ctx = await loginContext(browser, U, DEVICES.pc);
    const p = await ctx.newPage();
    await p.goto(`${BASE}/account`);
    await p.getByTestId("ls-mypage").click();
    await p.waitForURL(/\/account\/mypage$/);
    expect(await p.getByText("連携用ID").isVisible(), "連携用ID を表示");
    await p.fill("#display_name", "諏訪 未来2");
    await p.getByRole("button", { name: "保存" }).click();
    await p.waitForURL(/\/account\/mypage\?ok=profile/);
    expect(await p.getByText("保存しました。").isVisible(), "保存のお知らせ");
    const [{ display_name }] = await sql("select display_name from public.profiles where id = $1", [ids[U]]);
    expect(display_name === "諏訪 未来2", "表示名が保存される");
    await p.screenshot({ path: path.join(SHOTS, "home-mypage.png"), fullPage: true });
    await ctx.close();
  });

  await step("H03 端末別：PC・iPad 縦横・iPhone・320px で横はみ出しなし、カードが押せる", async () => {
    for (const [name, dev] of Object.entries(DEVICES)) {
      const ctx = await loginContext(browser, U, dev);
      const p = await ctx.newPage();
      await p.goto(`${BASE}/account`);
      await p.waitForTimeout(400);
      expect(await noOverflow(p), `${name}：横はみ出しなし`);
      const b = await p.getByTestId("ls-app-APP00").boundingBox();
      expect(b && b.width >= 200 && b.x >= 0 && b.x + b.width <= dev.viewport.width, `${name}：APP00 のカードが画面内（${Math.round(b?.width ?? 0)}px）`);
      await p.screenshot({ path: path.join(SHOTS, `home-${name}.png`), fullPage: true });
      await ctx.close();
    }
  });

  await browser.close();
  await db.end();
  summary();
})();
