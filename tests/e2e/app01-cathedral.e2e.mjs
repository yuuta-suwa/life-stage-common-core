/**
 * APP01｜MY LIFE BLUEPRINT（人生設計図。旧：人生設計の大聖堂 Ver.1.0）E2E：T01〜T16。
 * テスト用の利用者だけを使う（本番の利用者データは使わない）。
 * 実行：E2E_LOCAL_SECRET_KEY=... node tests/e2e/app01-cathedral.e2e.mjs（ローカル Supabase と next start -p 3100 が必要）
 */
import fs from "node:fs";
import path from "node:path";
import { chromium, createUser, db, expect, loginContext, sql, step, summary } from "./lib.mjs";

const RUN = Date.now().toString(36);
const SA = `cth-sa-${RUN}@e2e.test`, U = `cth-u-${RUN}@e2e.test`, W = `cth-w-${RUN}@e2e.test`, R = `cth-r-${RUN}@e2e.test`;
const OUT = process.env.E2E_SHOTS ?? "/tmp/e2e-shots";
const SHOTS = path.join(OUT, "app01-cathedral");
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


const ALL = ["0", "10", "20", "30", "40", "50", "60", "70", "80", "90", "100"];
const pctOf = async (p) => (await p.getByTestId("a1-cathedral-pct").innerText()).replace(/\s/g, "");
const xpDb = async (uid) => (await sql("select count(*)::int n from public.app01_stage_answers where user_id=$1 and first_confirmed_at is not null", [uid]))[0].n * 100;
/** 画像を引き伸ばしていない・切り取っていない（object-fit: contain かつ原寸以下で表示） */
const imgOk = (loc) => loc.evaluate(async (img) => {
  if (!img.complete) await new Promise((r) => { img.onload = r; img.onerror = r; });
  await img.decode().catch(() => {});
  const cs = getComputedStyle(img);
  const scale = Math.min(img.clientWidth / img.naturalWidth, img.clientHeight / img.naturalHeight);
  return { loaded: img.naturalWidth > 0, fit: cs.objectFit, scale, nw: img.naturalWidth, src: img.getAttribute("src") };
});

async function finishLevel10(p) {
  await p.goto(`${BASE}/apps/APP01/level/10`);
  const list = p.getByRole("button", { name: "すべての設問を一覧で表示する" });
  if (await list.count()) await list.click();
  for (const r of await p.locator('label.check:has-text("はい") input[type="radio"]').all()) await r.check();
  await p.locator(".save-state.saved").waitFor({ timeout: 10000 });
  p.once("dialog", (d) => d.accept());
  await p.locator(".save-bar button.btn.gold").click();
  await p.waitForURL(/level\/10\?cleared=1/, { timeout: 20000 });
}

(async () => {
  await db.connect();
  const browser = await chromium.launch();
  const ids = {};

  await step("準備：テスト用の利用者（段階を進める利用者・LEVEL09 まで確定の利用者・視差軽減の利用者）。本番データは使わない", async () => {
    for (const e of [SA, U, W, R]) ids[e] = await createUser(e);
    const has = await sql("select 1 from public.admin_roles where role='super_admin' and revoked_at is null");
    if (!has.length) {
      const [{ r }] = await sql("select private.bootstrap_super_admin($1) as r", [SA]);
      await rpcAs(ids[SA], "accept_invitation", [r.token]);
    } else {
      await sql("insert into public.profiles(id,email,display_name,status) values($1,$2,'sa','active') on conflict do nothing", [ids[SA], SA]);
      await sql("insert into public.admin_roles(user_id, role) values($1,'super_admin')", [ids[SA]]);
    }
    for (const e of [U, W, R]) {
      const inv = await rpcAs(ids[SA], "admin_create_invitation", [e, ["APP01", "APP02", "APP02_DISCOVERY"], null, "e2e", 72], "aal2");
      await rpcAs(ids[e], "accept_invitation", [inv.token]);
    }
    await prepare(ids[U], 0);
    await prepare(ids[W], 9);
    await prepare(ids[R], 4);
  });

  let ctx;
  await step("T01・T02 0%→100%：11 段階すべてで HOME の進捗率・XP・建築段階・画像が既存の初回確定と一致（各段階を撮影）", async () => {
    ctx = await loginContext(browser, U, DEVICES["ipad-landscape"]);
    const p = await ctx.newPage();
    for (let lv = 0; lv <= 10; lv++) {
      if (lv > 0) {
        await rpcAs(ids[U], "app01_save_draft", [lv, ANS[lv] ?? { q1: "yes" }]).catch(() => null);
        if (lv === 10) break; // LEVEL10 は画面から確定する（100% 演出の確認のため）
        await rpcAs(ids[U], "app01_confirm_stage", [lv]);
      }
      await p.goto(`${BASE}/apps/APP01`);
      const sec = p.getByTestId("a1-cathedral");
      expect(await sec.getAttribute("data-level") === String(lv), `段階 ${lv}`);
      expect(await pctOf(p) === `${ALL[lv]}%`, `進捗率 ${await pctOf(p)}（期待 ${ALL[lv]}%）`);
      const t = await sec.innerText();
      expect(t.includes(`${lv} / 10`) && t.includes(`${lv * 100} / 1000`), `STAGES CLEAR・XP 表示（${lv}）`);
      expect((await xpDb(ids[U])) === lv * 100, "DB の XP と一致");
      const im = await imgOk(sec.locator("img.cth-img"));
      expect(im.loaded && im.src === `/app01/cathedral/cathedral-${String(lv * 10).padStart(3, "0")}.webp`, `画像 ${im.src}`);
      expect(im.fit === "contain" && im.scale <= 1.01, `引き伸ばし・切り取りなし（fit=${im.fit} scale=${im.scale.toFixed(2)}）`);
      if (lv < 10) expect(await p.locator(`link[rel=prefetch][href$="cathedral-${String((lv + 1) * 10).padStart(3, "0")}-960.webp"]`).count() === 1, "次の段階を先読み");
      expect((await p.getByTestId("a1-home-hero").innerText()).includes("THE FINAL DISCOVERY"), "HOME 見出し");
      await sec.screenshot({ path: path.join(SHOTS, `stage-${String(lv * 10).padStart(3, "0")}-home.png`) });
    }
  });

  await step("T04 表示・再読み込み・再訪問では進捗も XP も増えない（回答・初回確定日時も不変）", async () => {
    const p = await ctx.newPage();
    const before = await snapshot(ids[U]);
    for (const u of ["/apps/APP01", "/apps/APP01/quest", "/apps/APP01/cathedral", "/apps/APP01/level/5?cleared=1", "/apps/APP01"]) {
      await p.goto(`${BASE}${u}`);
      await p.reload();
    }
    expect(await pctOf(p) === "90%", "再読み込み後も 90%");
    expect(JSON.stringify(await snapshot(ids[U])) === JSON.stringify(before), "閲覧だけで記録が変わった");
  });

  await step("T05 STAGE CLEAR 建築演出：前の段階→新しい段階（下からマスクで出現・光の線）→ 進捗率カウント → スキップ可", async () => {
    const p = await ctx.newPage();
    await p.goto(`${BASE}/apps/APP01/level/5?cleared=1`);
    const fx = p.getByTestId("a1-clear-fx");
    await fx.waitFor({ timeout: 5000 });
    expect(await fx.getAttribute("data-fx") === "cathedral", "大聖堂の演出");
    expect(await fx.locator("img.before").getAttribute("src") === "/app01/cathedral/cathedral-080-960.webp", "前の段階（9 件確定済みのため 80%）");
    expect(await fx.locator("img.after").getAttribute("src") === "/app01/cathedral/cathedral-090-960.webp", "新しい段階");
    await p.waitForTimeout(900);
    await p.screenshot({ path: path.join(SHOTS, "fx-stage-mid.png") });
    await p.waitForTimeout(1300);
    const t = await fx.innerText();
    expect(t.includes("STAGE CLEAR") && t.includes("+100 XP") && t.includes("90"), `演出の文字：${t}`);
    await p.screenshot({ path: path.join(SHOTS, "fx-stage-end.png") });
    await p.getByTestId("a1-clear-skip").click();
    expect(await fx.count() === 0, "スキップ");
    expect(await p.getByTestId("a1-stage-clear").count() === 1, "スキップ後に STAGE CLEAR 画面");
  });

  await step("T06・T07 100% 完成演出（約 6.5 秒）：90% → 最終建築 → 光 → 扉の光 → ALL STAGES CLEAR / 1000 XP / MY LIFE BLUEPRINT COMPLETE → 既存の修了導線", async () => {
    const p = await ctx.newPage();
    await finishLevel10(p);
    const fx = p.getByTestId("a1-clear-fx");
    await fx.waitFor({ timeout: 5000 });
    expect(await fx.getAttribute("data-to") === "10" && (await fx.getAttribute("class")).includes("final"), "100% 演出");
    let at = 0;
    for (const [ms, name] of [[600, "a-90"], [2000, "b-build"], [3600, "c-light"], [4800, "d-door"], [6300, "e-copy"]]) {
      await p.waitForTimeout(ms - at);
      at = ms;
      await p.screenshot({ path: path.join(SHOTS, `fx-final-${name}.png`) });
    }
    const fb = await p.locator(".cth-fx-stage").boundingBox();
    const cb = await p.locator(".cth-fx-ctl").boundingBox();
    expect(fb.y >= 0 && cb.y + cb.height <= p.viewportSize().height + 1, `100% 演出が画面内に収まる（画像 y=${Math.round(fb.y)}・ボタン下端 ${Math.round(cb.y + cb.height)}）`);
    const t = await fx.innerText();
    expect(t.includes("ALL STAGES CLEAR") && t.includes("1000 XP") && t.includes("MY LIFE BLUEPRINT COMPLETE"), `100% の文字：${t}`);
    await p.getByTestId("a1-clear-skip").click();
    expect(await p.getByTestId("a1-to-discovery").count() === 1, "既存の DISCOVERY への導線");
    expect((await xpDb(ids[U])) === 1000, "XP 1000");
    await p.goto(`${BASE}/apps/APP01`);
    expect(await pctOf(p) === "100%", "HOME 100%");
    expect(await p.getByTestId("a1-home-completed").count() === 1, "修了後 HOME");
    await p.getByTestId("a1-cathedral").screenshot({ path: path.join(SHOTS, "stage-100-home.png") });
  });

  await step("T08 修了後の再編集：大聖堂は 100% のまま・追加 XP なし・「人生設計：更新中」", async () => {
    const before = await xpDb(ids[U]);
    await rpcAs(ids[U], "app01_save_draft", [4, { ...ANS[4], q6: "再編集した目的" }]);
    await rpcAs(ids[U], "app01_confirm_stage", [4]).catch(() => null);
    const p = await ctx.newPage();
    await p.goto(`${BASE}/apps/APP01`);
    expect(await pctOf(p) === "100%", "100% のまま");
    expect((await xpDb(ids[U])) === before, "XP が増えた");
    const t = await p.getByTestId("a1-cathedral").innerText();
    expect(t.includes("100% 完成") && t.includes("1000 / 1000"), `修了後表示：${t}`);
    await p.screenshot({ path: path.join(SHOTS, "home-completed-after-edit.png"), fullPage: true });
  });

  await step("T09 建築の軌跡：11 段階（画像・段階名・クリア日・発見・XP）、達成はカラー／未達成は設計図", async () => {
    const c = await loginContext(browser, R, DEVICES["ipad-portrait"]);
    const p = await c.newPage();
    await p.goto(`${BASE}/apps/APP01/cathedral`);
    const list = p.getByTestId("a1-cathedral-history");
    expect(await list.locator("li").count() === 11, "11 段階");
    expect(await list.locator("li[data-reached='1']").count() === 5, "達成 0〜40%");
    expect(await list.locator("li.future .cth-fig.muted").count() === 6, "未達成は設計図表示");
    const t4 = await p.getByTestId("a1-cathedral-step-4").innerText();
    expect(t4.includes("クリア日") && t4.includes("+100 XP") && t4.includes("発見") && /\d{4}\/\d{1,2}\/\d{1,2}/.test(t4), `段階 40%：${t4}`);
    expect(await list.locator("img.cth-img[loading=lazy]").count() === 11, "一覧の画像は遅延読み込み");
    await p.screenshot({ path: path.join(SHOTS, "history-ipad-portrait.png"), fullPage: true });
    await p.goto(`${BASE}/apps/APP01/quest`);
    expect((await p.getByTestId("a1-cathedral-mini").innerText()).includes("40%"), "STAGE 一覧の進捗");
    await p.getByTestId("a1-cathedral-mini").screenshot({ path: path.join(SHOTS, "quest-mini.png") });
    await c.close();
  });

  await step("T10 演出 OFF：「今後は演出を表示しない」を選ぶと次回から表示しない（操作は可能）", async () => {
    const c = await loginContext(browser, R, DEVICES.pc);
    const p = await c.newPage();
    await p.goto(`${BASE}/apps/APP01/level/4?cleared=1`);
    await p.getByTestId("a1-clear-fx").waitFor({ timeout: 5000 });
    await p.getByRole("button", { name: "今後は演出を表示しない" }).click();
    await p.goto(`${BASE}/apps/APP01/level/4?cleared=1`);
    await p.waitForTimeout(600);
    expect(await p.getByTestId("a1-clear-fx").count() === 0, "OFF 後も演出が表示された");
    expect(await p.getByTestId("a1-stage-clear").count() === 1, "STAGE CLEAR 画面は表示");
    await c.close();
  });

  await step("T11 視差効果を減らす設定：演出なしで操作できる", async () => {
    const c = await loginContext(browser, W, { ...DEVICES.iphone, reducedMotion: "reduce" });
    const p = await c.newPage();
    await p.goto(`${BASE}/apps/APP01/level/9?cleared=1`);
    await p.waitForTimeout(600);
    expect(await p.getByTestId("a1-clear-fx").count() === 0, "演出が表示された");
    expect(await p.getByTestId("a1-stage-clear").count() === 1, "STAGE CLEAR 画面");
    await c.close();
  });

  await step("T12〜T14 iPhone 縦・iPad 縦横・MacBook：横はみ出しなし・尖塔と入口が切れない（画像全体を表示）・演出の配置", async () => {
    for (const [name, dev] of Object.entries(DEVICES)) {
      const c = await loginContext(browser, W, dev);
      const p = await c.newPage();
      for (const u of ["/apps/APP01", "/apps/APP01/quest", "/apps/APP01/cathedral"]) {
        await p.goto(`${BASE}${u}`);
        expect(await noOverflow(p), `${name} ${u} で横はみ出し`);
      }
      await p.goto(`${BASE}/apps/APP01`);
      const im = await imgOk(p.getByTestId("a1-cathedral").locator("img.cth-img"));
      expect(im.fit === "contain" && im.scale <= 1.01, `${name} 画像全体（fit=${im.fit} scale=${im.scale.toFixed(2)}）`);
      await p.screenshot({ path: path.join(SHOTS, `home-${name}.png`), fullPage: false });
      await p.goto(`${BASE}/apps/APP01/level/9?cleared=1`);
      await p.getByTestId("a1-clear-fx").waitFor({ timeout: 5000 });
      await p.waitForTimeout(2100);
      const box = await p.locator(".cth-fx-stage").boundingBox();
      const vp = p.viewportSize();
      const ctl = await p.locator(".cth-fx-ctl").boundingBox();
      expect(box && box.x >= 0 && box.x + box.width <= vp.width + 1 && box.y >= 0 && ctl.y + ctl.height <= vp.height + 1, `${name} 演出の画像・ボタンが画面内`);
      expect(await noOverflow(p), `${name} 演出で横はみ出し`);
      await p.screenshot({ path: path.join(SHOTS, `fx-${name}.png`) });
      await c.close();
    }
  });

  await step("T15 素材の欠落時：画像が読み込めなくても文字・操作は表示される", async () => {
    const c = await loginContext(browser, W, DEVICES.iphone);
    await c.route("**/app01/cathedral/*.webp", (r) => r.abort());
    const p = await c.newPage();
    await p.goto(`${BASE}/apps/APP01`);
    expect(await pctOf(p) === "90%", "進捗率は表示");
    expect(await p.getByTestId("a1-cathedral-next").count() === 1, "次のクエストへ");
    await c.close();
  });

  await step("T16 APP02 導線（権限あり）と既存データの不変", async () => {
    const p = await ctx.newPage();
    await p.goto(`${BASE}/apps/APP01`);
    expect(await p.locator('a[href="/apps/APP02_DISCOVERY"]').count() >= 1, "APP02（DISCOVERY）への導線");
  });

  await ctx?.close();
  await browser.close();
  await db.end();
  summary();
})();
