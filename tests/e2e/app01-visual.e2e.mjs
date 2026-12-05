/**
 * APP01 ビジュアル Ver.2.1 E2E：各 LEVEL のキービジュアル（独立・文字は HTML）、ステージ別の写真セクション、
 * 写真ロードマップ、本人画像の扱い（無い場合は未作成・見本を本人の画像にしない）、成果物の表紙、
 * 既存の回答・XP が変わらないこと、5 端末幅で横はみ出しなし。
 * 実行：E2E_LOCAL_SECRET_KEY=... node tests/e2e/app01-visual.e2e.mjs（ローカル Supabase と next start -p 3100 が必要）
 */
import fs from "node:fs";
import path from "node:path";
import { chromium, createUser, db, expect, loginContext, sql, step, summary } from "./lib.mjs";

const RUN = Date.now().toString(36);
const SA = `vis-sa-${RUN}@e2e.test`, U = `vis-u-${RUN}@e2e.test`, F = `vis-f-${RUN}@e2e.test`;
const OUT = process.env.E2E_SHOTS ?? "/tmp/e2e-shots";
const SHOTS = path.join(OUT, "app01-visual");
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

const ANS = {
  1: { q1: "海の見える家", q9: "家族と世界一周\n海の見える家に住む" }, 2: { q1: "200000", q9_amount: "50000000", q9_year: "2035" },
  3: { rights_confirmed: true, images: [] }, 4: { q1: "家族の笑顔のため", q6: "大切な人と豊かな時間を分かち合う" }, 5: { q1: "今の状況" },
  6: { q5: "今しかないから" }, 7: { q7: ["attract"], q8: "人を集める力" }, 8: { q1: "自己理解" },
  9: { q1: "世界一周", q2: "独立", q3: "貯金", q4_long: "2035-01-01", q4_mid: "2030-01-01", q4_short: "2027-01-01", q7: "毎朝計画を立てる", q8: "2026-12-10" },
};

async function prepare(uid, upTo) {
  const [{ v }] = await sql("select coalesce((select consent_version from public.consent_records where consent_type='app01_terms' limit 1), '1.0') v");
  await rpcAs(uid, "record_consent", ["app01_terms", v, "APP01"]);
  for (let s = 1; s <= upTo; s++) {
    await rpcAs(uid, "app01_save_draft", [s, ANS[s]]);
    await rpcAs(uid, "app01_confirm_stage", [s]);
  }
}

const snapshot = (uid) => sql("select stage_no, status, answers::text a, first_confirmed_at from public.app01_stage_answers where user_id=$1 order by stage_no", [uid]);

(async () => {
  await db.connect();
  const browser = await chromium.launch();
  const ids = {};
  let before;

  await step("準備：LEVEL09 まで確定した利用者・LEVEL01 未着手の利用者", async () => {
    for (const e of [SA, U, F]) ids[e] = await createUser(e);
    const has = await sql("select 1 from public.admin_roles where role='super_admin' and revoked_at is null");
    if (!has.length) {
      const [{ r }] = await sql("select private.bootstrap_super_admin($1) as r", [SA]);
      await rpcAs(ids[SA], "accept_invitation", [r.token]);
    } else {
      await sql("insert into public.profiles(id,email,display_name,status) values($1,$2,'sa','active') on conflict do nothing", [ids[SA], SA]);
      await sql("insert into public.admin_roles(user_id, role) values($1,'super_admin')", [ids[SA]]);
    }
    for (const e of [U, F]) {
      const inv = await rpcAs(ids[SA], "admin_create_invitation", [e, ["APP01"], null, "e2e", 72], "aal2");
      await rpcAs(ids[e], "accept_invitation", [inv.token]);
    }
    await prepare(ids[U], 9);
    await prepare(ids[F], 0);
    before = await snapshot(ids[U]);
  });

  let ctx;
  await step("HOME：写真ヒーロー（文字は HTML）と 10 ステージの写真ロードマップ、山の SVG 地図なし", async () => {
    ctx = await loginContext(browser, U, DEVICES["ipad-landscape"]);
    const p = await ctx.newPage();
    await p.goto(`${BASE}/apps/APP01`);
    const hero = p.getByTestId("a1-home-hero");
    expect(await hero.count() === 1, "HOME ヒーロー");
    expect((await hero.innerText()).includes("THE FINAL DISCOVERY"), "タイトルは HTML テキスト");
    const items = p.getByTestId("a1-photo-journey").locator("li");
    expect(await items.count() === 10, "写真ロードマップ 10 件");
    expect(await p.locator(".a1-map svg").count() === 0, "SVG 地図は表示しない");
    expect(await p.getByTestId("a1-route").locator("img.v3-route-photo").count() === 1, "STAGE 順路：実写の空撮の道");
    expect(await p.locator(".v3-journey li.confirmed").count() === 9, "確定した 9 LEVEL が順路上で確定表示");
    expect(await p.locator(".v3-route-svg .lit").count() === 1, "確定した区間の道が灯る");
    await p.screenshot({ path: path.join(SHOTS, "01-home-ipad.png"), fullPage: true });
  });

  await step("各 LEVEL：独立したキービジュアル（10 種・重複なし）・LEVEL 番号・テーマが HTML", async () => {
    const p = await ctx.newPage();
    const srcs = new Set();
    for (let n = 1; n <= 10; n++) {
      await p.goto(`${BASE}/apps/APP01/level/${n}`);
      const hero = p.getByTestId("a1-stage-hero");
      expect(await hero.count() === 1, `LEVEL${n} キービジュアル`);
      const t = await hero.innerText();
      expect(t.includes(`LEVEL ${String(n).padStart(2, "0")}`), `LEVEL${n} 番号`);
      const src = await hero.locator("img.bg").getAttribute("src");
      expect(src === `/app01/photo/l${String(n).padStart(2, "0")}.webp`, `LEVEL${n} の写真 ${src}`);
      srcs.add(src);
      const ok = await hero.locator("img.bg").evaluate((img) => img.complete ? img.naturalWidth > 0 : new Promise((r) => { img.onload = () => r(img.naturalWidth > 0); img.onerror = () => r(false); }));
      expect(ok, `LEVEL${n} 写真の読み込み`);
    }
    expect(srcs.size === 10, "10 ステージで写真を使い回さない");
  });

  await step("ステージ別：L01 願望カテゴリー 8・L02 支出 6・L05 4 視点・L06 二つの未来・L07 6 能力・L08 1.0〜5.0", async () => {
    const p = await ctx.newPage();
    const check = async (n, sel, count, name) => {
      await p.goto(`${BASE}/apps/APP01/level/${n}`);
      const c = await p.locator(sel).count();
      expect(c === count, `${name}：${c} 件（期待 ${count}）`);
    };
    await check(1, ".v3-cards.eight .v3-card", 8, "L01 願望カテゴリー");
    await p.screenshot({ path: path.join(SHOTS, "02-l01-ipad.png"), fullPage: true });
    expect(await p.locator(".v3-desires li").count() === 2, "L01 本人の願望カード（本人の言葉のみ）");
    await check(2, ".v3-cards.six .v3-card", 6, "L02 支出カード");
    await check(5, ".v3-gap .axes li", 4, "L05 4 つの視点");
    await check(6, ".v3-two > div", 2, "L06 二つの未来");
    await check(7, ".v3-cards.three .v3-card", 6, "L07 6 大能力");
    await p.screenshot({ path: path.join(SHOTS, "03-l07-ipad.png"), fullPage: true });
    await check(8, ".v3-path li", 5, "L08 LIFE STAGE");
  });

  await step("L09・L10：本人の画像が無い場合は「未作成」（見本写真を本人の画像として表示しない）", async () => {
    const p = await ctx.newPage();
    for (const n of [9, 10]) {
      await p.goto(`${BASE}/apps/APP01/level/${n}`);
      expect(await p.locator(".v3-empty").count() === 1, `L${n} 未作成の表示`);
      expect(await p.locator(".v3-visions img").count() === 0, `L${n} 見本を本人画像にしない`);
    }
  });

  await step("STAGE 管理：写真ロードマップとステージカードの写真", async () => {
    const p = await ctx.newPage();
    await p.goto(`${BASE}/apps/APP01/quest`);
    expect(await p.getByTestId("a1-photo-journey").count() === 1, "写真ロードマップ");
    expect(await p.locator(".v2-stage .v3-stage-thumb").count() === 10, "カードの写真 10");
    await p.screenshot({ path: path.join(SHOTS, "04-quest-ipad.png"), fullPage: true });
  });

  await step("MY LIFE BOOK：革装の表紙と、成果物ごとの実写の表紙（絵本風イラストなし）", async () => {
    const p = await ctx.newPage();
    await p.goto(`${BASE}/apps/APP01/book`);
    expect(await p.getByTestId("a1-lifebook").count() === 1, "革装の MY LIFE BOOK");
    expect(await p.locator(".a1-shelf .a1-art .cover img.ph").count() === 9, "成果物 9 冊の写真表紙");
    await p.screenshot({ path: path.join(SHOTS, "05a-book-ipad.png"), fullPage: true });
    await p.goto(`${BASE}/apps/APP01/book/budget`);
    expect(await p.locator(".a1-leather-head").count() === 1, "成果物ページの革装の見出し");
    await p.screenshot({ path: path.join(SHOTS, "05b-budget-ipad.png"), fullPage: true });
  });

  await step("成果物：MY FUTURE LIFE STORY の表紙（本人画像が無い場合は象徴写真＋「写真はイメージです」）", async () => {
    const p = await ctx.newPage();
    await p.goto(`${BASE}/apps/APP01/book/story`);
    const cover = p.getByTestId("a1-book-cover");
    expect(await cover.count() === 1, "表紙");
    expect((await cover.innerText()).includes("写真はイメージです"), "象徴写真である旨の表示");
    await p.screenshot({ path: path.join(SHOTS, "05-story-ipad.png"), fullPage: true });
  });

  await step("未着手の利用者：LEVEL01 のキービジュアルと入力欄が表示される（本人の願望カードは出さない）", async () => {
    const c = await loginContext(browser, F, DEVICES.iphone);
    const p = await c.newPage();
    await p.goto(`${BASE}/apps/APP01/level/1`);
    expect(await p.getByTestId("a1-stage-hero").count() === 1, "キービジュアル");
    expect(await p.locator(".v3-desires").count() === 0, "願望が無ければ願望カードなし");
    expect(await p.locator("textarea, input[type=text]").count() > 0, "入力欄");
    await p.screenshot({ path: path.join(SHOTS, "06-l01-iphone.png"), fullPage: true });
    await c.close();
  });

  await step("閲覧だけでは回答・状態・初回クリア日は変わらない", async () => {
    const after = await snapshot(ids[U]);
    expect(JSON.stringify(after) === JSON.stringify(before), "回答・状態が不変");
  });

  await step("5 端末幅で横はみ出しなし（HOME・STAGE 管理・L01・L07・L08・成果物）", async () => {
    for (const [name, dev] of Object.entries(DEVICES)) {
      const c = await loginContext(browser, U, dev);
      const p = await c.newPage();
      for (const u of ["/apps/APP01", "/apps/APP01/quest", "/apps/APP01/level/1", "/apps/APP01/level/7", "/apps/APP01/level/8", "/apps/APP01/book", "/apps/APP01/book/budget", "/apps/APP01/book/story"]) {
        await p.goto(`${BASE}${u}`);
        expect(await noOverflow(p), `${name} ${u} で横はみ出し`);
      }
      await p.goto(`${BASE}/apps/APP01/level/2`);
      await p.screenshot({ path: path.join(SHOTS, `07-l02-${name}.png`), fullPage: false });
      await p.goto(`${BASE}/apps/APP01`);
      await p.getByTestId("a1-route").scrollIntoViewIfNeeded();
      await p.waitForTimeout(2600);
      await p.getByTestId("a1-route").screenshot({ path: path.join(SHOTS, `08-route-${name}.png`) });
      await c.close();
    }
  });

  await ctx?.close();
  await browser.close();
  await db.end();
  summary();
})();
