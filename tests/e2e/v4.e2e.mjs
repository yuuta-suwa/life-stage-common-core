/**
 * Ver.4.0 ログイン画面（THE ENCOUNTER WITH YOUR TRUE SELF）の検証。ローカル Supabase 実スタック＋本番ビルド・ダミーデータ。
 * 指示書「本番反映前の検証項目」14 項目のうち、自動化できるものをここで確認する（iPhone Safari 実機は対象外）。
 * スクリーンショット（iPhone・iPad 縦横・PC）と Login → HOME の録画（WebM → MP4）も作る。
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { chromium, createUser, db, expect, loginContext, sql, step, summary } from "./lib.mjs";

const RUN = Date.now().toString(36);
const SA = `v4-sa-${RUN}@e2e.test`, U = `v4-u-${RUN}@e2e.test`, NP = `v4-np-${RUN}@e2e.test`;
const OUT = process.env.E2E_SHOTS ?? "/tmp/e2e-shots";
const SHOTS = path.join(OUT, "screens"), VIDEOS = path.join(OUT, "videos");
fs.mkdirSync(SHOTS, { recursive: true });
fs.mkdirSync(VIDEOS, { recursive: true });
const BASE = "http://localhost:3100";
const DEVICES = {
  iphone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  "ipad-portrait": { viewport: { width: 834, height: 1194 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  "ipad-landscape": { viewport: { width: 1194, height: 834 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  pc: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
};
const shot = (p, name) => p.screenshot({ path: path.join(SHOTS, `${name}.png`) });
const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const opening = (p) => p.getByTestId("ls-opening");
const visible = (l) => l.isVisible().catch(() => false);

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

  await step("準備：管理者・利用者（APP00/APP01）・招待されていないアカウント", async () => {
    for (const e of [SA, U, NP]) ids[e] = await createUser(e);
    const has = await sql("select 1 from public.admin_roles where role='super_admin' and revoked_at is null");
    if (!has.length) {
      const [{ r }] = await sql("select private.bootstrap_super_admin($1) as r", [SA]);
      await rpcAs(ids[SA], "accept_invitation", [r.token]);
    } else {
      await sql("insert into public.profiles(id,email,display_name,status) values($1,$2,'sa','active') on conflict do nothing", [ids[SA], SA]);
      await sql("insert into public.admin_roles(user_id, role) values($1,'super_admin')", [ids[SA]]);
    }
    const inv = await rpcAs(ids[SA], "admin_create_invitation", [U, ["APP00", "APP01"], null, "e2e", 72], "aal2");
    await rpcAs(ids[U], "accept_invitation", [inv.token]);
    await sql("update public.profiles set display_name = '諏訪 未来' where id = $1", [ids[U]]);
  });
  const dataBefore = async () => JSON.stringify(await sql("select (select count(*) from public.profiles)::int p, (select count(*) from public.app_entitlements)::int g, (select count(*) from public.admin_roles)::int a"));
  const before = await dataBefore().catch(() => "n/a");

  await step("V01 初回ログイン：/ に OPENING（画像の上に本物の Login・正式文言）→ Login → 既存の Google 認証（戻り先 HOME・演出の続きの印）", async () => {
    const ctx = await browser.newContext({ ...DEVICES.pc });
    const p = await ctx.newPage();
    let authUrl = "";
    p.on("request", (r) => { if (r.url().includes("/auth/v1/authorize")) authUrl = r.url(); });
    await p.goto(`${BASE}/`);
    await opening(p).waitFor();
    expect((await p.locator("#ls-op-title").textContent()).startsWith("LIFE STAGE Program"), "タイトル（読み上げ用。映像にも描かれている）");
    expect((await p.locator(".ls6-sub").textContent()).trim() === "あなたのための人生創造&人生経営プログラム", "サブタイトル");
    expect(await p.locator(".ls6-cimg").evaluate((el) => el.complete && el.naturalWidth > 0), "正式なログイン画面の画像を表示");
    expect(!(await p.getByTestId("ls-cover").evaluate((el) => el.classList.contains("gone"))), "待機中はログイン画面の画像を表示（手の映る映像の 1 コマ目は出さない）");
    expect(await p.locator("video.ls6-film").count() === 1, "映像（提供動画）");
    expect((await p.getByTestId("ls-login").innerText()).replace(/\s+/g, " ").trim() === "Login →", "Login →");
    await shot(p, "v4-01-opening-pc");
    await p.getByTestId("ls-login").click();
    const mark = await p.evaluate(() => sessionStorage.getItem("ls-opening-pass"));
    expect(mark?.startsWith("e:"), `演出の続きの印（${mark}）`);
    await p.waitForTimeout(3000);
    expect(authUrl.includes("provider=google"), `Google 認証へ（${authUrl.slice(0, 80)}）`);
    expect(decodeURIComponent(decodeURIComponent(authUrl)).includes("next=/account"), "戻り先は HOME（/account）");
    await ctx.close();
  });

  await step("V01 認証から戻った直後：HOME で扉の演出の続きを 1 回だけ再生 → HOME。再読み込みで二重再生しない", async () => {
    const ctx = await loginContext(browser, U, { ...DEVICES.pc, opening: true });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/`); // 同じオリジンで印を付ける（Login が付けるものと同じ）
    await p.evaluate(() => sessionStorage.setItem("ls-opening-pass", "e:" + Date.now()));
    const t0 = Date.now();
    await p.goto(`${BASE}/account`);
    expect(await p.evaluate(() => document.documentElement.getAttribute("data-ls-opening")) === "arrive", "arrive（続きを再生）");
    expect(Number(await opening(p).getAttribute("data-step")) >= 1, "Login を押さずに再生が始まる");
    await opening(p).waitFor({ state: "detached", timeout: 12000 });
    const ms = Date.now() - t0;
    expect(ms < 11000, `映像の続き（約 7 秒）で HOME（${ms}ms）`);
    await p.getByTestId("ls-continue-cta").waitFor();
    expect(!(await p.evaluate(() => sessionStorage.getItem("ls-opening-pass"))), "印は消える（ループしない）");
    await p.reload();
    expect(await p.evaluate(() => document.documentElement.getAttribute("data-ls-opening")) === "show", "再読み込みは通常の OPENING（演出は自動再生しない）");
    expect(Number(await opening(p).getAttribute("data-step")) === 0, "待機画面");
    await ctx.close();
  });

  await step("V02 再訪問（有効なセッション）：/ の Login は再認証せず、演出（コマ 1→7）→ HOME", async () => {
    const ctx = await loginContext(browser, U, { ...DEVICES.pc, opening: true });
    const p = await ctx.newPage();
    let auth = false;
    p.on("request", (r) => { if (r.url().includes("/auth/v1/authorize")) auth = true; });
    await p.goto(`${BASE}/`);
    await p.evaluate(() => localStorage.removeItem("ls-encounter-seen"));
    await p.reload();
    await p.getByTestId("ls-login").click();
    const seen = new Set([Number(await opening(p).getAttribute("data-step"))]);
    await p.waitForFunction(() => document.querySelector("[data-testid=ls-cover]")?.classList.contains("gone"), null, { timeout: 4000 });
    const t0 = Date.now();
    while (!/\/account$/.test(p.url()) && Date.now() - t0 < 12000) {
      const s = await opening(p).getAttribute("data-step", { timeout: 300 }).catch(() => null);
      if (s) seen.add(Number(s));
      await p.waitForTimeout(150);
    }
    expect(/\/account$/.test(p.url()), "HOME へ");
    expect(seen.has(1) && seen.has(2), `Login の場面 → 本編を再生（${[...seen].sort().join(",")}）`);
    await p.getByTestId("ls-continue-cta").waitFor();
    expect(!auth, "Google 認証に行かない");
    expect(!(await visible(opening(p))), "HOME で OPENING を二重に出さない");
    await ctx.close();
  });

  await step("V03 セッション切れ・未ログイン：保護された画面はログインへ。/ は OPENING（HOME へは進まない）", async () => {
    const ctx = await browser.newContext({ ...DEVICES.pc });
    const p = await ctx.newPage();
    const r = await p.goto(`${BASE}/account`);
    expect(/\/login/.test(p.url()) && r.ok(), `ログインへ（${p.url()}）`);
    await p.goto(`${BASE}/apps/APP01`);
    expect(/\/login\?next=%2Fapps%2FAPP01/.test(p.url()), "アプリへの直接リンクは next 付きでログインへ（既存どおり）");
    await ctx.close();
  });

  await step("V04 Google 認証の取り消し・失敗：コールバックの失敗は HOME へ行かずログイン画面のエラー", async () => {
    const ctx = await browser.newContext({ ...DEVICES.pc });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/auth/callback?error=access_denied&next=/account`);
    expect(/\/login\?error=AUTH_FAILED/.test(p.url()), `ログイン画面（${p.url()}）`);
    await p.goto(`${BASE}/auth/callback?code=invalid&next=/account`);
    expect(/\/login\?error=AUTH_FAILED/.test(p.url()), "不正なコードも同様");
    await ctx.close();
  });

  await step("V05 権限なし（招待されていない）：Login は扉の演出を出さず /status へ。HOME には入れない", async () => {
    const ctx = await loginContext(browser, NP, { ...DEVICES.pc, opening: true });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/`);
    await p.getByTestId("ls-login").click();
    await p.waitForURL(/\/status/, { timeout: 8000 });
    await p.goto(`${BASE}/account`);
    expect(!/\/account$/.test(p.url()), `HOME に入れない（${p.url()}）`);
    await ctx.close();
  });

  await step("V06 Login の連打：遷移は 1 回だけ（ボタンは押した直後に無効）", async () => {
    const ctx = await loginContext(browser, U, { ...DEVICES.pc, opening: true });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/`);
    const h0 = await p.evaluate(() => history.length);
    const btn = p.getByTestId("ls-login");
    await btn.click();
    for (let i = 0; i < 4; i++) await btn.click({ force: true, timeout: 500 }).catch(() => {});
    expect(await btn.isDisabled(), "押した直後に無効");
    await p.waitForURL(/\/account$/, { timeout: 10000 });
    await p.waitForTimeout(800);
    const h1 = await p.evaluate(() => history.length);
    expect(h1 - h0 === 1, `履歴に積まれる遷移は 1 回（${h1 - h0}）`);
    await ctx.close();
  });

  await step("V07 演出中のスキップ：すぐに HOME（1.5 秒以内）", async () => {
    const ctx = await loginContext(browser, U, { ...DEVICES.pc, opening: true });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/account`);
    await p.evaluate(() => localStorage.removeItem("ls-encounter-seen"));
    await p.reload();
    await p.getByTestId("ls-login").click();
    await p.waitForTimeout(1200);
    const t = Date.now();
    await p.getByTestId("ls-skip").click();
    await opening(p).waitFor({ state: "detached", timeout: 3000 });
    expect(Date.now() - t < 1500, `スキップ後 ${Date.now() - t}ms`);
    await p.getByTestId("ls-continue-cta").waitFor();
    await ctx.close();
  });

  await step("V08 低速回線：映像が遅くても Login は最初から押せて HOME へ進む", async () => {
    const ctx = await loginContext(browser, U, { ...DEVICES.iphone, opening: true });
    const p = await ctx.newPage();
    await p.route("**/v6/*", async (r) => { await new Promise((ok) => setTimeout(ok, 4000)); await r.continue(); });
    await p.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
    await p.getByTestId("ls-login").click({ timeout: 2000 });
    await p.waitForURL(/\/account$/, { timeout: 15000 });
    await ctx.close();
  });

  await step("V09 映像の読み込み失敗：HTML の文字とボタンで表示し、ログインできる（待たせずに HOME へ）", async () => {
    const ctx = await loginContext(browser, U, { ...DEVICES.iphone, reducedMotion: "reduce", opening: true });
    const p = await ctx.newPage();
    await p.route("**/v6/*", (r) => r.abort());
    await p.goto(`${BASE}/`);
    await p.waitForTimeout(500);
    expect(await opening(p).evaluate((el) => el.classList.contains("nofilm")), "映像なし表示に切り替わる");
    expect(await p.locator("#ls-op-title").isVisible(), "タイトルが見える");
    await shot(p, "v4-09-no-images-iphone");
    await p.keyboard.press("Tab");
    expect(await p.evaluate(() => document.activeElement?.getAttribute("data-testid")) === "ls-login", "Tab で Login にフォーカス");
    await p.keyboard.press("Enter");
    await p.waitForURL(/\/account$/, { timeout: 10000 });
    await ctx.close();
  });

  await step("V10 端末別：iPhone 縦・iPad 縦横・PC（320px も）で横はみ出しなし、Login が画面内で押せる大きさ", async () => {
    for (const [name, dev] of Object.entries({ ...DEVICES, "iphone-se-320": { viewport: { width: 320, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } })) {
      const ctx = await browser.newContext(dev);
      const p = await ctx.newPage();
      await p.goto(`${BASE}/`);
      await p.waitForTimeout(1200);
      expect(await noOverflow(p), `${name}：横はみ出しなし`);
      const b = await p.getByTestId("ls-login").boundingBox();
      const vp = dev.viewport;
      expect(b && b.x >= 0 && b.y >= 0 && b.x + b.width <= vp.width && b.y + b.height <= vp.height, `${name}：Login が画面内`);
      expect(b.height >= 44 && b.width >= 120, `${name}：押せる大きさ（${Math.round(b.width)}×${Math.round(b.height)}）`);
      if (vp.width <= 640 && vp.height > vp.width) {
        const fit = await p.evaluate(() => [".ls6-stage", ".ls6-cstage"].every((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r && r.x >= -1 && r.right <= innerWidth + 1; }));
        expect(fit, `${name}：スマホ縦は映像・ログイン画面を縮小して全体を表示（左右が切れない）`);
      }
      await shot(p, `v4-10-opening-${name}`);
      await ctx.close();
    }
  });

  await step("V11 iPad の回転：縦 → 横で構図が切り替わり、Login の位置が追従する", async () => {
    const ctx = await browser.newContext(DEVICES["ipad-portrait"]);
    const p = await ctx.newPage();
    await p.goto(`${BASE}/`);
    await p.waitForTimeout(800);
    const a = await p.getByTestId("ls-login").boundingBox();
    await p.setViewportSize(DEVICES["ipad-landscape"].viewport);
    await p.waitForTimeout(500);
    const b = await p.getByTestId("ls-login").boundingBox();
    expect(a.y !== b.y && b.y + b.height <= 834, `位置が追従（${Math.round(a.y)} → ${Math.round(b.y)}）`);
    expect(await noOverflow(p), "横はみ出しなし");
    await ctx.close();
  });

  await step("V12 APP01 → HOME：アプリから戻る内部遷移では OPENING を出さない。直接リンクも挟まない", async () => {
    const ctx = await loginContext(browser, U, { ...DEVICES.pc });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/account`);
    await p.getByTestId("ls-app-APP01").click();
    await p.waitForURL(/apps\/APP01$/);
    await p.locator(".ls-brand").click();
    await p.waitForURL(/\/account$/);
    await p.waitForTimeout(600);
    expect(!(await visible(opening(p))), "内部遷移では表示しない");
    await p.goto(`${BASE}/apps/APP01/quest`);
    expect(!(await opening(p).count()), "アプリへの直接リンクは OPENING を挟まない");
    await ctx.close();
  });

  await step("V13 招待リンク：/invite は既存どおり（OPENING を挟まない）", async () => {
    const ctx = await browser.newContext({ ...DEVICES.pc });
    const p = await ctx.newPage();
    const r = await p.goto(`${BASE}/invite?token=${"x".repeat(32)}`);
    expect(r.status() < 500, `表示できる（${r.status()}）`);
    expect(!(await opening(p).count()), "OPENING を挟まない");
    await ctx.close();
  });

  await step("V14 データ：演出・ログインの操作で利用者・権限・管理者のデータが変わらない（DB 変更なし）", async () => {
    const after = await dataBefore().catch(() => "n/a");
    expect(after === before, `件数が同じ（${before} → ${after}）`);
  });

  await step("録画：Login → 扉 → 未来の自分 → HOME（PC・iPhone）／演出のコマの撮影", async () => {
    for (const [name, dev, size] of [["pc", DEVICES.pc, { width: 1440, height: 900 }], ["iphone", DEVICES.iphone, { width: 390, height: 844 }]]) {
      const ctx = await loginContext(browser, U, { ...dev, deviceScaleFactor: 1, recordVideo: { dir: VIDEOS, size }, opening: true });
      const p = await ctx.newPage();
      await p.goto(`${BASE}/account`);
      await p.evaluate(() => localStorage.removeItem("ls-encounter-seen"));
      await p.reload();
      await p.waitForTimeout(2500);
      await p.getByTestId("ls-login").click();
      if (name === "pc") {
        for (let i = 1; i <= 3; i++) {
          await opening(p).locator(`[data-step="${i}"]`).count();
          await p.waitForFunction((n) => Number(document.querySelector('[data-testid="ls-opening"]')?.getAttribute("data-step")) >= n, i, { timeout: 8000 }).catch(() => {});
          await p.waitForTimeout(500);
          await p.screenshot({ path: path.join(SHOTS, `v4-seq-${i}.png`) }).catch(() => {});
        }
      }
      await opening(p).waitFor({ state: "detached", timeout: 12000 });
      await p.waitForTimeout(1500);
      await shot(p, `v4-home-after-${name}`);
      const v = await p.video().path();
      await ctx.close();
      const dst = path.join(VIDEOS, `v4-login-to-home-${name}.mp4`);
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", v, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "22", "-movflags", "+faststart", "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", dst]);
    }
  });

  const { failed } = summary();
  await browser.close();
  await db.end();
  process.exit(failed.length ? 1 : 0);
})();
