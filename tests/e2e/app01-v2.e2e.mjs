/**
 * APP01 UI・UX改善 Ver.2.0 E2E：ビジョンボード（願望選択・アシスト・プロンプト・コピー・入力保持・画像登録）、
 * 願望名変更後の紐づけ、修了時の演出と遷移（APP02 案内・権限）、修了後 HOME・STAGE 管理、演出 OFF、端末別表示。
 * 実行：E2E_LOCAL_SECRET_KEY=... node tests/e2e/app01-v2.e2e.mjs（ローカル Supabase と next start -p 3100 が必要）
 */
import fs from "node:fs";
import path from "node:path";
import { chromium, createUser, db, expect, loginContext, sql, step, summary } from "./lib.mjs";

const RUN = Date.now().toString(36);
const SA = `v2-sa-${RUN}@e2e.test`, U = `v2-u-${RUN}@e2e.test`, N = `v2-n-${RUN}@e2e.test`, E = `v2-e-${RUN}@e2e.test`;
const OUT = process.env.E2E_SHOTS ?? "/tmp/e2e-shots";
const SHOTS = path.join(OUT, "app01-v2");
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
// 実際に読み込める小さな画像（2x2 の PNG）
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR42mP8z8DwnwEIGBkZGBgYGAAiRgP9W6mEOgAAAABJRU5ErkJggg==", "base64");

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

const L1 = { q1: "海の見える家", q3: "北欧", q9: "家族と世界一周\n海の見える家に住む\n自分の会社を経営する" };
const ANS = {
  1: L1, 2: { q1: "200000", q9_amount: "50000000", q9_year: "2035" }, 3: { rights_confirmed: true, images: [] },
  4: { q1: "家族の笑顔のため", q6: "大切な人と豊かな時間を分かち合う" }, 5: { q1: "今の状況" }, 6: { q5: "今しかないから" },
  7: { q7: ["attract"], q8: "人を集める力" }, 8: { q1: "自己理解" },
  9: { q1: "世界一周", q2: "独立", q3: "貯金", q4_long: "2035-01-01", q4_mid: "2030-01-01", q4_short: "2027-01-01", q7: "毎朝計画を立てる", q8: "2026-12-10" },
};

async function prepare(uid, upTo = 9) {
  await rpcAs(uid, "record_consent", ["app01_terms", "1.0", "APP01"]).catch(async () => {
    const [{ v }] = await sql("select consent_version v from public.consent_records where consent_type='app01_terms' limit 1").catch(() => [{ v: "1.0" }]);
    await rpcAs(uid, "record_consent", ["app01_terms", v, "APP01"]);
  });
  for (let s = 1; s <= upTo; s++) {
    await rpcAs(uid, "app01_save_draft", [s, ANS[s]]);
    await rpcAs(uid, "app01_confirm_stage", [s]);
  }
}

/** LEVEL10 を画面で完成させる */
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

  await step("準備：利用者（APP01＋APP02）・APP02 権限なしの利用者・願望未登録の利用者", async () => {
    for (const e of [SA, U, N, E]) ids[e] = await createUser(e);
    const has = await sql("select 1 from public.admin_roles where role='super_admin' and revoked_at is null");
    if (!has.length) {
      const [{ r }] = await sql("select private.bootstrap_super_admin($1) as r", [SA]);
      await rpcAs(ids[SA], "accept_invitation", [r.token]);
    } else {
      await sql("insert into public.profiles(id,email,display_name,status) values($1,$2,'sa','active') on conflict do nothing", [ids[SA], SA]);
      await sql("insert into public.admin_roles(user_id, role) values($1,'super_admin')", [ids[SA]]);
    }
    for (const [e, apps] of [[U, ["APP01", "APP02", "APP02_DISCOVERY"]], [N, ["APP01"]], [E, ["APP01"]]]) {
      const inv = await rpcAs(ids[SA], "admin_create_invitation", [e, apps, null, "e2e", 72], "aal2");
      await rpcAs(ids[e], "accept_invitation", [inv.token]);
    }
    await prepare(ids[U]);
    await prepare(ids[N]);
    // 願望未登録：LEVEL01 は確定済みだが願望の記入がない
    await prepare(ids[E], 0);
    await rpcAs(ids[E], "app01_save_draft", [1, { q2: "" }]); await rpcAs(ids[E], "app01_confirm_stage", [1]);
    await rpcAs(ids[E], "app01_save_draft", [2, { q1: "1" }]); await rpcAs(ids[E], "app01_confirm_stage", [2]);
  });

  let ctx;
  await step("T11 願望選択：LEVEL01 の願望をカードで表示（優先順位・作成状況）", async () => {
    ctx = await loginContext(browser, U, DEVICES["ipad-landscape"]);
    await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/apps/APP01/vision`);
    const card = p.getByTestId("a1-desire-q9-0");
    expect((await card.innerText()).includes("家族と世界一周") && (await card.innerText()).includes("優先順位 1") && (await card.innerText()).includes("未作成"), "優先願望のカード");
    expect(await p.getByTestId("a1-desire-q3-0").count() === 1, "その他の願望（行ってみたい場所）");
    await p.screenshot({ path: path.join(SHOTS, "v01-desires-ipad.png"), fullPage: true });
  });

  await step("T14〜T17 入力支援 → プロンプト反映 → コピー → 移動しても入力保持", async () => {
    const p = await ctx.newPage();
    await p.goto(`${BASE}/apps/APP01/vision/q9-0`);
    await p.getByRole("button", { name: "海外", exact: true }).click();
    await p.getByRole("button", { name: "家族", exact: true }).click();
    await p.getByRole("button", { name: "感謝", exact: true }).click();
    await p.getByPlaceholder("例：家族と夕食を囲み、旅の計画を話している").fill("夕日の甲板で乾杯している");
    await p.getByLabel("画像サイズ").selectOption("ipad-land");
    await p.getByLabel("自分の後ろ姿を参考にする").check();
    const prompt = await p.getByTestId("a1-vision-prompt").inputValue();
    for (const t of ["家族と世界一周", "海外", "家族と夕日の甲板で乾杯している", "感謝", "横長 4:3", "後ろ姿"]) expect(prompt.includes(t), `プロンプトに「${t}」がありません`);
    expect(!prompt.includes("■ 実現時期"), "入力していない時期が作られています");
    await p.getByTestId("a1-vision-copy").click();
    await p.getByText("コピーしました").waitFor({ timeout: 5000 });
    const clip = await p.evaluate(() => navigator.clipboard.readText());
    expect(clip === prompt, "コピーした内容がプロンプトと一致しません");
    await p.getByText("入力内容を保存しました").waitFor({ timeout: 10000 });
    await p.screenshot({ path: path.join(SHOTS, "v02-assist-ipad.png"), fullPage: true });
    // ChatGPT へ移動した想定：別の画面へ移動して戻る
    await p.goto(`${BASE}/apps/APP01`);
    await p.goto(`${BASE}/apps/APP01/vision/q9-0`);
    expect(await p.getByRole("button", { name: "海外", exact: true }).getAttribute("aria-pressed") === "true", "戻ったときに入力が失われています");
    expect((await p.getByTestId("a1-vision-prompt").inputValue()).includes("夕日の甲板"), "戻ったときにプロンプトが失われています");
    await p.goto(`${BASE}/apps/APP01/vision`);
    expect((await p.getByTestId("a1-desire-q9-0").innerText()).includes("作成準備中"), "作成状況が「作成準備中」になりません");
  });

  await step("T19・T07 画像登録：願望に紐づけて保存、LEVEL03 は確定のまま・他ステージの再確認なし", async () => {
    const p = await ctx.newPage();
    await p.goto(`${BASE}/apps/APP01/vision/q9-0`);
    await p.getByTestId("a1-vision-file").setInputFiles({ name: "future.png", mimeType: "image/png", buffer: PNG });
    await p.getByText("画像を登録しました").waitFor({ timeout: 15000 });
    expect(await p.getByTestId("a1-vision-img").count() === 1, "登録した画像が表示されません");
    const [row] = await sql("select status, answers->'images'->0 as img from public.app01_stage_answers where user_id=$1 and stage_no=3", [ids[U]]);
    expect(row.status === "confirmed", `LEVEL03 が確定状態ではありません：${row.status}`);
    expect(row.img.desire_id === "q9-0" && row.img.main === true && String(row.img.prompt).includes("夕日の甲板"), `画像の紐づけ・メイン・指示文：${JSON.stringify(row.img)}`);
    const re = await sql("select stage_no from public.app01_stage_answers where user_id=$1 and needs_recheck", [ids[U]]);
    expect(re.length === 0, `画像の登録で他のステージが要確認になりました：${JSON.stringify(re)}`);
    // 不正な画像は登録しない
    await p.getByTestId("a1-vision-file").setInputFiles({ name: "bad.png", mimeType: "image/png", buffer: Buffer.from("not an image") });
    await p.getByText("画像を読み込めませんでした").waitFor({ timeout: 5000 });
    expect(await p.getByTestId("a1-vision-img").count() === 1, "読み込めない画像で既存の画像が消えました");
    await p.screenshot({ path: path.join(SHOTS, "v03-registered.png"), fullPage: true });
  });

  await step("T12 願望名を変更しても画像との紐づけを保持", async () => {
    await rpcAs(ids[U], "app01_save_draft", [1, { ...L1, q9: "家族で世界一周を実現する\n海の見える家に住む\n自分の会社を経営する" }]);
    await rpcAs(ids[U], "app01_confirm_stage", [1]);
    const p = await ctx.newPage();
    await p.goto(`${BASE}/apps/APP01/vision`);
    const t = await p.getByTestId("a1-desire-q9-0").innerText();
    expect(t.includes("家族で世界一周を実現する") && t.includes("画像登録済み"), `名前変更後の紐づけ：${t}`);
    // 願望の変更は LEVEL03・04・09 だけを確認候補にする
    const re = await sql("select stage_no from public.app01_stage_answers where user_id=$1 and needs_recheck order by stage_no", [ids[U]]);
    expect(JSON.stringify(re.map((r) => r.stage_no)) === "[3,4,9]", `確認候補：${JSON.stringify(re)}`);
    for (const s of [3, 4, 9]) await rpcAs(ids[U], "app01_confirm_stage", [s]);
  });

  await step("MY FUTURE MODE：メイン画像を大きく、未作成の優先願望は作成導線", async () => {
    const p = await ctx.newPage();
    await p.goto(`${BASE}/apps/APP01/vision?mode=future`);
    expect(await p.locator(".v2-future figure.hero").count() === 1, "メイン画像の大きな表示");
    expect(await p.locator(".v2-future .todo").count() >= 2, "未作成の優先願望の作成導線");
    await p.screenshot({ path: path.join(SHOTS, "v04-future-ipad.png"), fullPage: true });
  });

  await step("T03・T04・T24 修了：STAGE CLEAR 演出（スキップ可）→ DISCOVERY → 最終演出 → 最終メッセージ＋NEXT STAGE → APP02 へ", async () => {
    const p = await ctx.newPage();
    await finishLevel10(p);
    await p.getByTestId("a1-clear-fx").waitFor({ timeout: 5000 });
    await p.getByTestId("a1-clear-skip").click();
    expect(await p.getByTestId("a1-clear-fx").count() === 0, "スキップできません");
    await p.getByTestId("a1-to-discovery").click();
    await p.waitForURL(/discovery/);
    await p.getByTestId("a1-to-final").click();
    await p.waitForURL(/final\?celebrate=1/);
    await p.getByTestId("a1-clear-fx").waitFor({ timeout: 5000 });
    expect((await p.getByTestId("a1-clear-fx").innerText()).includes("ALL STAGES CLEAR"), "最終修了演出");
    await p.waitForTimeout(500);
    await p.screenshot({ path: path.join(SHOTS, "v05-final-fx.png") });
    await p.getByTestId("a1-clear-skip").click();
    const html = await p.locator("main").innerText();
    expect(html.includes("二度ない人生を") || html.includes("THE FINAL DISCOVERY"), "承認済みの最終メッセージ");
    const next = await p.getByTestId("a1-next-stage").innerText();
    expect(next.includes("NEXT STAGE｜APP02") && next.includes("DISCOVERY") && next.includes("人生を実現するために必要な力の発見へ"), "NEXT STAGE の案内");
    await p.screenshot({ path: path.join(SHOTS, "v06-final-next.png"), fullPage: true });
    const [{ n }] = await sql("select count(*)::int n from public.data_transfers d join public.app_snapshots s on s.id = d.source_snapshot_id where s.user_id=$1", [ids[U]]);
    await p.getByTestId("a1-start-app02").click();
    await p.waitForURL(/\/apps\/APP02_DISCOVERY/, { timeout: 15000 });
    const [{ n: n2 }] = await sql("select count(*)::int n from public.data_transfers d join public.app_snapshots s on s.id = d.source_snapshot_id where s.user_id=$1", [ids[U]]);
    expect(n === n2, "APP02 を開いただけで自動的に引き継ぎ（上書き）が行われました");
  });

  await step("T23・T06 修了後 HOME（成果中心）・STAGE 管理（閲覧／編集・初回クリア日・最終更新）", async () => {
    const p = await ctx.newPage();
    await p.goto(`${BASE}/apps/APP01`);
    const t = await p.getByTestId("a1-home-completed").innerText();
    expect(t.includes("10 / 10 STAGE CLEAR") && t.includes("1000 XP") && t.includes("YOUR LIFE. YOUR QUEST."), `修了後 HOME：${t}`);
    expect(await p.locator(".v2-board figure").count() >= 1, "ビジョンボードの表示");
    await p.screenshot({ path: path.join(SHOTS, "v07-home-completed-ipad.png"), fullPage: true });
    await p.getByTestId("a1-stage-management").click();
    await p.waitForURL(/quest/);
    const c = await p.getByTestId("a1-stage-5").innerText();
    expect(c.includes("修了済み") && c.includes("初回クリア") && c.includes("最終更新") && c.includes("閲覧") && c.includes("編集"), `ステージカード：${c}`);
    await p.getByTestId("a1-stage-5").getByRole("link", { name: "閲覧" }).click();
    await p.waitForURL(/level\/5\?view=1/);
    expect((await p.locator("main").innerText()).includes("閲覧中"), "閲覧モード");
    await p.screenshot({ path: path.join(SHOTS, "v08-quest-ipad.png"), fullPage: true });
  });

  await step("T05 APP02 権限なし：案内のみ表示し、APP02 へは遷移できない／T25 視差効果軽減の端末では演出なしで操作可能", async () => {
    const c2 = await loginContext(browser, N, { ...DEVICES.iphone, reducedMotion: "reduce" });
    const p = await c2.newPage();
    await finishLevel10(p);
    expect(await p.getByTestId("a1-clear-fx").count() === 0, "視差効果を減らす設定なのに演出が表示されました");
    await p.goto(`${BASE}/apps/APP01/final?celebrate=1`);
    expect(await p.getByTestId("a1-app02-denied").count() === 1 && await p.getByTestId("a1-start-app02").count() === 0, "権限なしの案内");
    const r = await p.goto(`${BASE}/apps/APP02_DISCOVERY`);
    expect(!/\/apps\/APP02_DISCOVERY$/.test(p.url()) || r.status() >= 400 || (await p.content()).includes("権限"), `権限なしで APP02 に入れました：${p.url()}`);
    await c2.close();
  });

  await step("T13 願望未登録：理由と LEVEL01 への導線", async () => {
    const c3 = await loginContext(browser, E, DEVICES.iphone);
    const p = await c3.newPage();
    await p.goto(`${BASE}/apps/APP01/vision`);
    await p.getByTestId("a1-no-desires").waitFor();
    expect(await p.getByRole("link", { name: /LEVEL01 で願望を登録する/ }).count() === 1, "LEVEL01 への導線");
    await c3.close();
  });

  await step("T30 端末別：iPhone・iPad 縦横・PC・320px で横はみ出しなし（HOME・STAGE・ビジョンボード・アシスト・最終）", async () => {
    const pages = ["/apps/APP01", "/apps/APP01/quest", "/apps/APP01/vision", "/apps/APP01/vision?mode=future", "/apps/APP01/vision/q9-0", "/apps/APP01/final"];
    for (const [name, dev] of Object.entries(DEVICES)) {
      const c = await loginContext(browser, U, dev);
      const p = await c.newPage();
      for (const u of pages) {
        await p.goto(`${BASE}${u}`);
        expect(await noOverflow(p), `${name} ${u} で横はみ出し`);
      }
      await p.goto(`${BASE}/apps/APP01/vision/q9-0`);
      await p.screenshot({ path: path.join(SHOTS, `v09-assist-${name}.png`), fullPage: true });
      await p.goto(`${BASE}/apps/APP01`);
      await p.screenshot({ path: path.join(SHOTS, `v09-home-${name}.png`), fullPage: true });
      await c.close();
    }
  });

  await ctx?.close();
  await browser.close();
  await db.end();
  summary();
})();
