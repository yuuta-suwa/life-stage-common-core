/**
 * Ver.2.1 試作の検証（ローカル Supabase 実スタック＋本番ビルド・ダミーデータ）
 * OP01〜OP04（OPENING・Login 遷移・内部遷移で再表示なし・端末/動き軽減/画像失敗/キーボード）
 * A01（既存の回答・XP・進捗が変わらない）・新画面の権限（APP01 権限なしは 403）・320px〜PC で横はみ出しなし
 * スクリーンショット（iPhone・iPad・PC）と画面録画（WebM → MP4）
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { chromium, createUser, db, env, expect, loginContext, sql, step, summary } from "./lib.mjs";

const RUN = Date.now().toString(36);
const SA = `v21-sa-${RUN}@e2e.test`, FULL = `v21-full-${RUN}@e2e.test`, MID = `v21-mid-${RUN}@e2e.test`, N = `v21-n-${RUN}@e2e.test`;
const OUT = process.env.E2E_SHOTS ?? "/tmp/e2e-shots";
const SHOTS = path.join(OUT, "screens"), VIDEOS = path.join(OUT, "videos");
fs.mkdirSync(SHOTS, { recursive: true });
fs.mkdirSync(VIDEOS, { recursive: true });
const BASE = "http://localhost:3100";
const DEVICES = {
  iphone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  ipad: { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  pc: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};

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
const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

const ANSWERS = {
  1: { q1: "家族が集まれる、海の見える家", q2: "家族で世界の絶景を巡る旅", q3: "スイスのアルプス、北欧のオーロラ", q4: "自然に囲まれ、好きな仕事をしながら家族とゆったり過ごす暮らし", q5: "毎年の家族旅行と、日々の食卓の時間", q6: "人の成長を支える教育事業を立ち上げる", q7: "人を育てる力、経営の力", q8: "関わった人が、自分の可能性を信じられる場をつくる", q9: ["家族と過ごす時間を最優先にする暮らし", "教育事業の立ち上げ", "年に一度の家族での海外旅行"] },
  2: { q1: "250000", q2: "120000", q3: "30000", q4: "40000", q8: "60000", q8_note: "学び・自己投資", q5: "1200000", q6: "360000", q7: "480000", q9_amount: "60000000", q9_year: "2040", q10_income: "600000", q10_expense: "450000", q10_assets: "8000000" },
  4: { q1: "家族と笑い合い、自分らしく挑戦し続けたいから", q2: "大切な人の笑顔と、自分が役に立てている実感", q3: "家族と、共に学ぶ仲間", q4: "自分の可能性を信じられずにいる人に、一歩を踏み出すきっかけを", q5: "誠実・挑戦・家族", q6: "自分の可能性を信じ、人が自分らしく生きられる社会に貢献する" },
  5: { q1: "毎月の収入は安定しているが、貯蓄は目標の 1 割ほど", q2: "月 60 万円の不足、資産は 5,200 万円の差", q3: "平日は夜の 1 時間、休日は半日ほど", q4: "週 10 時間を事業の準備に使いたい", q5: "職場の信頼できる先輩と、学びの仲間 3 名", q6: "事業を一緒に進める仲間と、相談できるメンター", q7: "人前で話す力はある。これからは仕組みをつくる力が必要", q8: "事業の準備に使う時間を確保すること" },
  6: { q1: "やりたいことを先延ばしにしたまま、毎日が過ぎていく", q2: "家族と過ごせる時間、挑戦できる体力", q3: "自分の仕事で人が変わっていく喜び", q4: "子どもに、挑戦する背中を見せられる", q5: "一度きりの人生を、自分で選んだ道で生きたいから" },
  7: { q1: "講座に参加してくれる人と出会うために必要", q2: "事業を一緒に進める仲間を集めるために必要", q3: "学んだことを相手が実践できるように伝えるために必要", q4: "受講生一人ひとりの成長を支えるために必要", q5: "講座を継続的に開くための仕組みづくりに必要", q6: "事業を持続させるために必要", q7: ["education", "development"], q8: "人の成長を支えることが、自分の目的の中心にあるから" },
  8: { q1: "自分を知り、望む人生を描くこと", q2: "仲間と共通のビジョンを持つこと", q3: "基礎を実践し、成果につなげること", q4: "再現性のある仕組みと、人を育てる力", q5: "教育事業に必要な力を、段階的に身につけられる", q6: "人を育てる力（教育・育成）" },
  9: { q1: "教育事業を通じて、人が自分の可能性を信じられる場を全国に広げる", q2: "40歳までに教育事業を立ち上げ、家族と海の見える家で暮らす", q3: "1年以内に講座を開き、最初の受講生 10 名と出会う", q4_long: "2045-12-31", q4_mid: "2032-03-31", q4_short: "2027-12-31", q5: "立ち上げ資金 300 万円、週 10 時間の準備時間、家族の理解", q6: ["education", "management"], q7: "毎朝 30 分、講座の企画を書き進める", q8: "2026-12-07" },
  10: { q1: "yes", q2: "yes", q3: "yes", q4: "yes", q5: "yes", q6: "yes" },
};

async function uploadVision(uid, arts) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  const meta = [
    { desire: "家族と過ごす時間を最優先にする暮らし", when: "2032年", who: "家族と", feeling: "穏やかで満ち足りた気持ち", caption: "朝日の中で、家族と一日を始める" },
    { desire: "教育事業の立ち上げ", when: "2027年", who: "受講生と仲間と", feeling: "誇らしく、わくわくしている", caption: "大きな木のように、人が育つ場をつくる" },
    { desire: "年に一度の家族での海外旅行", when: "毎年夏", who: "家族と", feeling: "自由で、感謝に満ちている", caption: "まだ見ぬ景色へ続く道" },
    { desire: "関わった人が自分の可能性を信じられる場", when: "2045年", who: "全国の仲間と", feeling: "静かな達成感", caption: "頂上から、歩いてきた道を見渡す" },
  ];
  const images = [];
  for (let i = 0; i < arts.length; i++) {
    await page.setContent(`<html><body style="margin:0">${arts[i].replace('class="x"', 'width="800" height="600"')}</body></html>`);
    const buf = await page.screenshot({ type: "png" });
    const key = `${uid}/APP01/vision/demo${RUN}${i}x.png`;
    const r = await fetch(`${env.sbUrl}/storage/v1/object/user-files/${key}`, { method: "POST", headers: { apikey: env.sbSecret, Authorization: `Bearer ${env.sbSecret}`, "content-type": "image/png", "x-upsert": "true" }, body: buf });
    if (!r.ok) throw new Error(`upload ${r.status} ${await r.text()}`);
    images.push({ key, ...meta[i] });
  }
  await browser.close();
  return { images };
}

async function seedApp01(uid, upTo, vision) {
  await rpcAs(uid, "record_consent", ["app01_terms", "2026-11", "APP01"]);
  for (let n = 1; n <= upTo; n++) {
    const a = n === 3 ? vision : ANSWERS[n];
    await rpcAs(uid, "app01_save_draft", [n, JSON.stringify(a)]);
    if (n < 10) await rpcAs(uid, "app01_confirm_stage", [n]);
  }
}

async function shot(page, name, full = false) {
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: full });
}

async function main() {
  await db.connect();
  const browser = await chromium.launch({ args: ["--lang=ja"], env: { ...process.env, LANG: "ja_JP.UTF-8", LANGUAGE: "ja" } });
  const ids = {};
  console.log(`v2.1 prototype E2E run ${RUN}`);
  const VN = path.join("node_modules/.pnpm", fs.readdirSync("node_modules/.pnpm").find((d) => d.startsWith("vite-node@")), "node_modules/vite-node/vite-node.mjs");
  const arts = JSON.parse(execFileSync(process.execPath, [VN, "--root", ".", "tests/e2e/v21-art.tsx"], { encoding: "utf8" }).trim().split("\n").pop());

  await step("準備：利用者（全 LEVEL 完成・途中）・権限なし・ダミーデータ（回答・画像・APP00 の進捗）", async () => {
    for (const e of [SA, FULL, MID, N]) ids[e] = await createUser(e);
    const has = await sql("select 1 from public.admin_roles where role='super_admin' and revoked_at is null");
    if (!has.length) {
      const [{ r }] = await sql("select private.bootstrap_super_admin($1) as r", [SA]);
      await rpcAs(ids[SA], "accept_invitation", [r.token]);
    } else {
      await sql("insert into public.profiles(id,email,display_name,status) values($1,$2,'sa','active') on conflict do nothing", [ids[SA], SA]);
      await sql("insert into public.admin_roles(user_id, role) values($1,'super_admin')", [ids[SA]]);
    }
    for (const [e, apps] of [[FULL, ["APP00", "APP01", "APP02"]], [MID, ["APP00", "APP01", "APP02"]], [N, ["APP02"]]]) {
      const inv = await rpcAs(ids[SA], "admin_create_invitation", [e, apps, null, "e2e", 72], "aal2");
      await rpcAs(ids[e], "accept_invitation", [inv.token]);
    }
    await sql("update public.profiles set display_name = '諏訪 未来' where id = $1", [ids[FULL]]);
    await sql("update public.profiles set display_name = '青山 ひかり' where id = $1", [ids[MID]]);
    const vision = await uploadVision(ids[FULL], arts);
    await seedApp01(ids[FULL], 10, vision);
    const visionMid = { images: vision.images.slice(0, 2).map((x) => ({ ...x })) };
    await seedApp01(ids[MID], 4, { images: [] });
    void visionMid;
    // 途中の利用者：LEVEL05 は入力中（下書き）
    await rpcAs(ids[MID], "app01_save_draft", [5, JSON.stringify({ q1: ANSWERS[5].q1, q2: ANSWERS[5].q2 })]);
    // APP00：途中の利用者は 6 QUEST 確定
    await rpcAs(ids[MID], "a0_save_profile", [JSON.stringify({ consent_version: "2026-12" })]);
    for (let q = 1; q <= 6; q++) {
      await rpcAs(ids[MID], "a0_save_quest", [q, JSON.stringify({ x: "回答" }), "treasure", null]);
      await rpcAs(ids[MID], "a0_save_discovery", [q, JSON.stringify({ cards: [] }), `発見 ${q}`, null]);
      if (q === 5) await rpcAs(ids[MID], "a0_save_victory", [null, "11111111-1111-4111-8111-111111111111", JSON.stringify({ category: "growth", period: "adult", title: "初めての講座を開いた" })]);
      await rpcAs(ids[MID], "a0_confirm_quest", [q]);
    }
  });

  // LEVEL10 は画面から確定（人生設計の完成＝MY LIFE BLUEPRINT の作成も既存の処理で行う）
  const full = await loginContext(browser, FULL);
  const fp = await full.newPage();
  fp.on("dialog", (d) => d.accept());
  await step("全 LEVEL の利用者：LEVEL10 を画面から確定（既存の確定処理）→ 人生設計の完成", async () => {
    await fp.goto(`${BASE}/apps/APP01/level/10`);
    await fp.locator("#a1-confirm").click();
    await fp.waitForURL(/level\/10\?cleared=1/, { timeout: 30000 });
    const [{ n }] = await sql("select count(*)::int as n from public.app_snapshots where user_id = $1 and app_code = 'APP01' and superseded_at is null", [ids[FULL]]);
    expect(n === 1, "人生設計（スナップショット）が 1 件作成される");
  });

  // 既存データの基準値（A01）
  const snapshotState = async (uid) => sql("select stage_no, status, version, first_confirmed_at, updated_at, answers::text from public.app01_stage_answers where user_id = $1 order by stage_no", [uid]);
  const before = { full: await snapshotState(ids[FULL]), mid: await snapshotState(ids[MID]) };

  await step("OP01：/ を新しく開く・再読み込みするたびに OPENING。正式文言が一致", async () => {
    const ctx = await browser.newContext({ ...DEVICES.pc });
    const p = await ctx.newPage();
    for (let i = 0; i < 2; i++) {
      if (i === 0) await p.goto(`${BASE}/`); else await p.reload();
      await p.getByTestId("ls-opening").waitFor();
      expect((await p.locator("#ls-op-title").textContent()).startsWith("LIFE STAGE Program"), "タイトル「LIFE STAGE Program」");
      expect((await p.locator(".ls6-sub").textContent()).trim() === "あなたのための人生創造&人生経営プログラム", "サブタイトル（正式なログイン画面の文言）");
      expect((await p.getByTestId("ls-login").innerText()).replace(/\s+/g, " ").trim() === "Login →", "ボタン「Login →」");
    }
    await ctx.close();
  });

  await step("OP02：未ログインの Login は演出中（0.3 秒）でも押せて、既存の Google 認証へ進む", async () => {
    const ctx = await browser.newContext({ ...DEVICES.pc });
    const p = await ctx.newPage();
    let authUrl = "";
    p.on("request", (r) => { if (r.url().includes("/auth/v1/authorize")) authUrl = r.url(); });
    await p.goto(`${BASE}/`);
    await p.waitForTimeout(300);
    await p.getByTestId("ls-login").click();
    await p.waitForTimeout(4000);
    expect(authUrl.includes("provider=google"), `Google 認証へ（${authUrl.slice(0, 80)}）`);
    expect(decodeURIComponent(decodeURIComponent(authUrl)).includes("next=/account"), "戻り先は HOME（/account）");
    await ctx.close();
  });

  await step("OP02：ログイン済みの Login は再認証せずに HOME へ。HOME で OPENING を二重に出さない", async () => {
    const ctx = await loginContext(browser, MID, { ...DEVICES.pc, opening: true });
    const p = await ctx.newPage();
    let auth = false;
    p.on("request", (r) => { if (r.url().includes("/auth/v1/authorize")) auth = true; });
    await p.goto(`${BASE}/`);
    await p.getByTestId("ls-login").click();
    await p.waitForURL(/\/account$/);
    await p.getByTestId("ls-continue-cta").waitFor();
    expect(!auth, "Google 認証に行かない");
    expect(!(await p.getByTestId("ls-opening").isVisible().catch(() => false)), "HOME で OPENING が二重に出ない");
    await ctx.close();
  });

  await step("OP03：HOME の再読み込みでは OPENING、アプリから HOME に戻る内部遷移では出ない。直接リンク・コールバック後も二重表示なし", async () => {
    const ctx = await loginContext(browser, MID, { ...DEVICES.pc, opening: true });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/account`);
    expect(await p.getByTestId("ls-opening").isVisible(), "HOME を新しく開くと OPENING");
    await p.getByTestId("ls-login").click();
    await p.getByTestId("ls-opening").waitFor({ state: "detached" });
    await p.getByTestId("ls-app-APP01").click();
    await p.waitForURL(/apps\/APP01$/);
    await p.locator('.ls-brand').click();
    await p.waitForURL(/\/account$/);
    await p.waitForTimeout(600);
    expect(!(await p.getByTestId("ls-opening").isVisible().catch(() => false)), "アプリから HOME に戻ると表示しない");
    await p.goto(`${BASE}/apps/APP01/quest`);
    expect(!(await p.getByTestId("ls-opening").count()), "アプリへの直接リンクは OPENING を挟まない");
    // Google 認証から戻った直後（Login で印を付けた）は表示しない
    await p.evaluate(() => sessionStorage.setItem("ls-opening-pass", String(Date.now())));
    await p.goto(`${BASE}/account`);
    await p.waitForTimeout(500);
    expect(!(await p.getByTestId("ls-opening").isVisible().catch(() => false)), "認証コールバック後は二重表示しない");
    await p.reload();
    expect(await p.getByTestId("ls-opening").isVisible(), "その後の再読み込みでは再び表示");
    await ctx.close();
  });

  await step("OP04：動き軽減・画像の読み込み失敗・キーボード操作（Tab → Enter）", async () => {
    const ctx = await loginContext(browser, MID, { ...DEVICES.iphone, reducedMotion: "reduce", opening: true });
    const p = await ctx.newPage();
    await p.route("**/visuals/**", (r) => r.abort());
    await p.goto(`${BASE}/`);
    await p.waitForTimeout(300);
    const op = await p.locator(".ls-op-title").evaluate((el) => getComputedStyle(el).opacity);
    expect(Number(op) > 0.95, `動き軽減：最初から最終状態（opacity ${op}）`);
    await shot(p, "op-04-reduced-motion-no-images-iphone");
    await p.keyboard.press("Tab");
    expect(await p.evaluate(() => document.activeElement?.getAttribute("data-testid")) === "ls-login", "Tab で最初に Login にフォーカス");
    await p.keyboard.press("Enter");
    await p.waitForURL(/\/account$/);
    expect(await noOverflow(p), "画像なしでも横はみ出しなし");
    await ctx.close();
  });

  await step("権限：APP01 権限のない利用者は新しい APP01 画面に入れない（403）・HOME では「権限なし」", async () => {
    const ctx = await loginContext(browser, N, { ...DEVICES.pc });
    const p = await ctx.newPage();
    for (const u of ["/apps/APP01", "/apps/APP01/quest", "/apps/APP01/victory", "/apps/APP01/book", "/apps/APP01/book/blueprint", "/apps/APP01/book/budget", "/apps/APP01/mypage"]) {
      const r = await p.goto(`${BASE}${u}`);
      expect(r.status() === 403, `${u} は 403（${r.status()}）`);
    }
    await p.goto(`${BASE}/account`);
    await p.evaluate(() => document.documentElement.setAttribute("data-ls-opening", "done"));
    expect((await p.locator(".lh-card.off").count()) >= 2, "権限のないアプリは押せないカード");
    await ctx.close();
  });

  await step("一問ずつ入力：次へ・戻る・番号で移動、入力は既存の自動保存で保存される", async () => {
    const ctx = await loginContext(browser, MID, { ...DEVICES.pc, opening: true });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/apps/APP01/level/5`);
    await p.locator(".a1-stepper").waitFor();
    expect((await p.locator(".a1-qhead").innerText()).includes("設問 1 / 8"), "設問 1 / 8");
    await p.getByTestId("a1-next-q").click();
    await p.getByTestId("a1-next-q").click();
    expect((await p.locator(".a1-qhead").innerText()).includes("設問 3 / 8"), "次へで設問 3");
    await p.locator(".a1-stepper textarea").fill("平日は夜の 1 時間、休日は半日ほど");
    await p.locator(".a1-saved.ok").waitFor({ timeout: 8000 });
    const [row] = await sql("select answers->>'q3' as q3 from public.app01_stage_answers where user_id = $1 and stage_no = 5", [ids[MID]]);
    expect(row.q3 === "平日は夜の 1 時間、休日は半日ほど", "自動保存で DB に反映");
    await p.getByRole("button", { name: "← 戻る" }).click();
    expect((await p.locator(".a1-qhead").innerText()).includes("設問 2 / 8"), "戻るで設問 2");
    await p.getByRole("button", { name: "すべての設問を一覧で表示する" }).click();
    expect((await p.locator(".app01-question").count()) === 8, "一覧表示にも切り替えられる");
    await ctx.close();
    before.mid = await snapshotState(ids[MID]); // この試験で行った入力を基準に含める
  });

  await step("スクリーンショット：iPhone・iPad・PC（OPENING・HOME・APP01 HOME・ロードマップ・ワーク・成果物）", async () => {
    for (const [dev, opt] of Object.entries(DEVICES)) {
      const anon = await browser.newContext({ ...opt });
      const a = await anon.newPage();
      await a.goto(`${BASE}/`);
      await a.waitForTimeout(4200);
      await shot(a, `01-opening-${dev}`);
      await anon.close();

      const ctx = await loginContext(browser, MID, { ...opt, opening: true });
      const p = await ctx.newPage();
      await p.goto(`${BASE}/account`);
      await p.getByTestId("ls-login").click();
      await p.getByTestId("ls-opening").waitFor({ state: "detached" });
      await p.waitForTimeout(500);
      await shot(p, `02-home-${dev}`);
      await shot(p, `02-home-full-${dev}`, true);
      await p.goto(`${BASE}/apps/APP01`);
      await shot(p, `03-app01-home-${dev}`);
      await shot(p, `03-app01-home-full-${dev}`, true);
      await p.goto(`${BASE}/apps/APP01/quest`);
      await p.waitForTimeout(2400);
      await shot(p, `04-journey-map-${dev}`);
      await p.goto(`${BASE}/apps/APP01/level/5`);
      await p.getByTestId("a1-next-q").click();
      await p.getByTestId("a1-next-q").click();
      await shot(p, `05-work-level05-${dev}`);
      for (const u of ["/account", "/apps/APP01", "/apps/APP01/quest", "/apps/APP01/level/5", "/apps/APP01/victory", "/apps/APP01/book", "/apps/APP01/mypage"]) {
        await p.goto(`${BASE}${u}`);
        await p.evaluate(() => document.documentElement.setAttribute("data-ls-opening", "done"));
        expect(await noOverflow(p), `${dev} ${u} 横はみ出しなし`);
      }
      await ctx.close();

      const fctx = await loginContext(browser, FULL, { ...opt });
      const q = await fctx.newPage();
      await q.goto(`${BASE}/apps/APP01/level/1`);
      await shot(q, `05-work-level01-${dev}`);
      for (const [u, n] of [["/apps/APP01/book", "06-book"], ["/apps/APP01/book/vision", "07-vision-board"], ["/apps/APP01/book/budget", "08-future-budget"], ["/apps/APP01/book/story", "09-life-story"], ["/apps/APP01/book/blueprint", "10-life-blueprint"], ["/apps/APP01/victory", "11-victory"], ["/apps/APP01/quest", "04-journey-map-complete"]]) {
        await q.goto(`${BASE}${u}`);
        await q.waitForTimeout(u.endsWith("quest") ? 2400 : 300);
        await shot(q, `${n}-${dev}`);
        if (n !== "04-journey-map-complete") await shot(q, `${n}-full-${dev}`, true);
        expect(await noOverflow(q), `${dev} ${u} 横はみ出しなし`);
      }
      await fctx.close();
    }
  });

  await step("320px 幅でも横はみ出しなし（OPENING・HOME・APP01 主要画面・成果物）", async () => {
    const ctx = await loginContext(browser, FULL, { viewport: { width: 320, height: 640 }, isMobile: true });
    const p = await ctx.newPage();
    for (const u of ["/", "/account", "/apps/APP01", "/apps/APP01/quest", "/apps/APP01/level/2", "/apps/APP01/book", "/apps/APP01/book/budget", "/apps/APP01/book/story", "/apps/APP01/book/vision", "/apps/APP01/book/blueprint", "/apps/APP01/discovery", "/apps/APP01/final"]) {
      await p.goto(`${BASE}${u}`);
      await p.evaluate(() => document.documentElement.setAttribute("data-ls-opening", "done"));
      await p.waitForTimeout(150);
      expect(await noOverflow(p), `320px ${u}`);
    }
    await ctx.close();
  });

  await step("画面録画：OPENING → Login → HOME → APP01 HOME → ロードマップ → ワーク → 成果物（iPhone・iPad・PC）", async () => {
    for (const [dev, opt] of Object.entries(DEVICES)) {
      const size = { width: opt.viewport.width, height: opt.viewport.height };
      const ctx = await loginContext(browser, MID, { ...opt, recordVideo: { dir: VIDEOS, size }, opening: true });
      const p = await ctx.newPage();
      await p.goto(`${BASE}/`);
      await p.waitForTimeout(4600);
      await p.getByTestId("ls-login").click();
      await p.waitForURL(/\/account$/);
      await p.waitForTimeout(2200);
      await p.mouse.wheel(0, 700); await p.waitForTimeout(1200); await p.mouse.wheel(0, -700); await p.waitForTimeout(600);
      await p.getByTestId("ls-continue-cta").scrollIntoViewIfNeeded();
      await p.getByTestId("ls-app-APP01").click();
      await p.waitForURL(/apps\/APP01$/);
      await p.waitForTimeout(2000);
      await p.mouse.wheel(0, 600); await p.waitForTimeout(1800);
      await p.goto(`${BASE}/apps/APP01/quest`);
      await p.waitForTimeout(3200);
      await p.goto(`${BASE}/apps/APP01/level/5`);
      await p.waitForTimeout(800);
      await p.getByTestId("a1-next-q").click(); await p.waitForTimeout(900);
      await p.getByTestId("a1-next-q").click(); await p.waitForTimeout(900);
      await p.locator(".a1-stepper textarea").pressSequentially("週末に 3 時間", { delay: 60 });
      await p.waitForTimeout(1800);
      await ctx.close();
      const vid = await p.video().path();
      fs.renameSync(vid, path.join(VIDEOS, `v21-flow-${dev}.webm`));

      const fctx = await loginContext(browser, FULL, { ...opt, recordVideo: { dir: VIDEOS, size } });
      const q = await fctx.newPage();
      for (const u of ["/apps/APP01/quest", "/apps/APP01/book", "/apps/APP01/book/vision", "/apps/APP01/book/budget", "/apps/APP01/book/story", "/apps/APP01/book/blueprint"]) {
        await q.goto(`${BASE}${u}`);
        await q.waitForTimeout(u.endsWith("quest") ? 3000 : 1400);
        await q.mouse.wheel(0, 500); await q.waitForTimeout(900);
      }
      await fctx.close();
      fs.renameSync(await q.video().path(), path.join(VIDEOS, `v21-artifacts-${dev}.webm`));
    }
    // 端末で再生しやすい MP4 に変換
    for (const f of fs.readdirSync(VIDEOS).filter((x) => x.startsWith("v21-") && x.endsWith(".webm"))) {
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", path.join(VIDEOS, f), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "24", "-movflags", "+faststart", "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", path.join(VIDEOS, f.replace(".webm", ".mp4"))]);
    }
  });

  await step("A01：画面の閲覧・移動で既存の回答・版・確定日・XP が変わらない（入力した分を除く）", async () => {
    const after = { full: await snapshotState(ids[FULL]), mid: await snapshotState(ids[MID]) };
    expect(JSON.stringify(after.full) === JSON.stringify(before.full), "全 LEVEL の利用者：変化なし");
    expect(JSON.stringify(after.mid.filter((r) => r.stage_no !== 5)) === JSON.stringify(before.mid.filter((r) => r.stage_no !== 5)), "途中の利用者：録画で入力した LEVEL05 以外は変化なし");
    const xp = after.full.filter((r) => r.first_confirmed_at).length * 100;
    expect(xp === 1000, `XP 1000（${xp}）`);
  });

  await browser.close();
  await db.end();
  const { failed } = summary();
  process.exitCode = failed.length ? 1 : 0;
}
main().catch(async (e) => { console.error(e); try { await db.end(); } catch {} process.exit(1); });
