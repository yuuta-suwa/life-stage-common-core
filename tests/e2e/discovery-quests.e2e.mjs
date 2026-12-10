/**
 * APP02 DISCOVERY｜教育クエスト本体の総合 E2E（画面操作だけで 10 クエスト → 正式修了）。
 * - 管理者が利用権限を付与 → 利用者が実際の画面で教材を開き、回答し、自動保存し、クエストを完了する
 * - 各クリア後の画像段階、修了前に 100% が出ないこと、13 条件・BOOK（生成・確認・保存・再生成・PDF）
 * - 保存失敗・競合・教材読込失敗・権限取り消し・他人のデータの拒否・レスポンシブ
 * 教材本文は非公開の教材パック（リポジトリ外）を事前に登録しておく。このファイルには原典の文言を書かない。
 * 実行：/tmp 側の実行スクリプトが DB 初期化 → 教材登録 → 画像登録 → 本ファイルを実行（ローカル Supabase と next start -p 3100）
 */
import fs from "node:fs";
import path from "node:path";
import { chromium, createUser, db, env, expect, loginContext, sql, step, summary } from "./lib.mjs";

const RUN = Date.now().toString(36);
const SA = `dq-sa-${RUN}@e2e.test`, U = `dq-u-${RUN}@e2e.test`, O = `dq-o-${RUN}@e2e.test`, N = `dq-n-${RUN}@e2e.test`;
const OUT = process.env.E2E_SHOTS ?? "/tmp/e2e-shots";
const SHOTS = path.join(OUT, "discovery-quests");
fs.mkdirSync(SHOTS, { recursive: true });
const BASE = "http://localhost:3100";
const HOME = `${BASE}/apps/APP02_DISCOVERY`;
const DEVICES = {
  pc: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  "ipad-landscape": { viewport: { width: 1194, height: 834 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  iphone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
};
const HIDDEN = (process.env.E2E_HIDDEN_TERMS ?? "").split(",").map((x) => x.trim()).filter(Boolean);
const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const shot = (p, name, full = false) => p.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: full });
const TREASURE = "E2E-TREASURE-夕日の海で感じた自由";
const DESIRE = "E2E-DESIRE-家族と世界を旅する";
const SENSITIVE = "E2E-SENSITIVE-家計の詳細";
const PURPOSE = "E2E-PURPOSE-人の可能性を広げる人生";
// 旧 APP02（成長戦略）で本人が書いた記録（DISCOVERY に参考として引き継ぐ）
const LEGACY_WHY = "E2E-LEGACY-家族に誇れる生き方をしたい";
const LEGACY_SALES = "E2E-LEGACY-想いを伝えて仲間を増やす";
const LEGACY_ATTR = "E2E-LEGACY-出会いの場を広げる";
const GOAL_LONG = "E2E-GOAL-教室を3拠点";
const VISION_CAPTION = "E2E-VISION-ハワイの海辺で家族と";
const GAP = "E2E-GAP-貯蓄の詳細";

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
const rpcErr = (uid, fn, args = []) => rpcAs(uid, fn, args).then(() => "ok", (e) => e.message);
const dbCount = async (uid) => (await sql("select count(*)::int n from public.discovery_quest_clears where user_id=$1", [uid]))[0].n;
const others = async () => {
  const t = await sql(`select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE'
    and (table_name like 'app0%' or table_name like 'a0_%' or table_name like 'self_value%') order by 1`);
  const out = {};
  for (const { table_name } of t) out[table_name] = (await sql(`select md5(coalesce(string_agg(x::text, '|' order by x::text), '')) h from public."${table_name}" x`))[0].h;
  return out;
};
const imgLevel = (p) => p.getByTestId("dsc-visual").evaluate(async (fig) => {
  const img = fig.querySelector("img");
  if (img && !img.complete) await new Promise((r) => { img.onload = r; img.onerror = r; });
  const filled = [...fig.querySelectorAll("[data-filled]")].filter((e) => e.dataset.filled === "1").map((e) => Number(e.dataset.no));
  return { level: fig.dataset.level, failed: fig.dataset.failed, src: img?.currentSrc ?? "", nw: img?.naturalWidth ?? 0, filled: filled.length, maxNo: filled.length ? Math.max(...filled) : 0 };
});
const skipFx = async (p) => {
  if (await p.getByTestId("dsc-clear-fx").count()) { await p.getByTestId("dsc-fx-skip").click().catch(() => {}); await p.getByTestId("dsc-fx-home").click(); }
};
/** 教材本文に未公開フェーズ名・架空の例・制作メモが混ざっていない */
async function cleanText(p, where) {
  const t = await p.locator("main").innerText();
  for (const w of [...HIDDEN, "架空", "サンプル", "プロトタイプ", "制作チーム"]) expect(!t.includes(w), `${where} に「${w}」`);
}

/**
 * 画面の設問に回答する（実際の入力操作。保存の完了＝「保存しました」を待つ）。
 * plan：キー → 値（選択肢の値／文章／"HOLD"＝保留）。指定のない必須項目は、確認 → 先頭の選択肢 → 文章で回答。
 */
async function answerScreen(p, plan = {}) {
  const qs = await p.locator(".dsc-q[data-key]").evaluateAll((els) => els.map((e) => ({ key: e.dataset.key, kind: e.dataset.kind, req: e.dataset.required === "1" })));
  for (const q of qs) {
    if (q.kind === "cells") continue;
    const want = plan[q.key];
    if (want === undefined && !q.req) continue;
    const box = p.locator(`.dsc-q[data-key="${q.key}"]`);
    if (q.kind === "ack") {
      const cb = box.locator('input[type="checkbox"]');
      if (await cb.isChecked()) continue;
      await cb.check();
    } else if (q.kind === "choice" || q.kind === "scale5") {
      const v = want ?? (await box.locator('input[type="radio"]').first().getAttribute("value"));
      const input = box.locator(`input[type="radio"][value="${v}"]`);
      if (await input.isChecked()) continue;
      await box.locator(`label:has(input[value="${v}"])`).click();
    } else if (q.kind === "text") {
      if (want === "HOLD") await box.locator('input[type="checkbox"]').check();
      else {
        const ta = box.locator("textarea");
        if (!want && (await ta.inputValue())) continue;
        await ta.fill(want ?? `E2E の回答（${q.key}）`);
        await ta.blur();
      }
    } else if (q.kind === "year") {
      const inp = box.locator("input");
      await inp.fill(String(want ?? 2027));
      await inp.blur();
    }
    await p.locator(`.dsc-q[data-key="${q.key}"][data-phase="saved"]`).waitFor({ timeout: 10000 });
  }
}

/** クエストのすべての画面を開き、教材を確認して回答する */
async function playQuest(p, n, plans = {}, onScreen = async () => {}) {
  await p.goto(`${HOME}/quest/${n}`);
  expect((await p.getByTestId("dsc-quest").getAttribute("data-locked")) === "0", `QUEST ${n} が開かない`);
  const keys = await p.getByTestId("dsc-steps").locator("a").evaluateAll((as) => as.map((a) => a.getAttribute("href").split("/").pop()));
  expect(keys.length > 0, `QUEST ${n} の画面がない`);
  for (const k of keys) {
    await p.goto(`${HOME}/quest/${n}/${k}`);
    expect((await p.getByTestId("dsc-screen").getAttribute("data-key")) === k, `画面 ${k}`);
    expect(await p.getByTestId("dsc-lessons").locator("p, table, dl").count() > 0, `${k} の教材本文がない`);
    await cleanText(p, k);
    await answerScreen(p, plans[k] ?? {});
    await onScreen(k);
  }
  return keys;
}

/** クエストを完了（画面のボタン）→ HOME の演出・画像段階を確認 */
async function completeQuest(p, uid, n) {
  await p.goto(`${HOME}/quest/${n}`);
  expect((await p.getByTestId("dsc-quest").getAttribute("data-missing")) === "0", `QUEST ${n} の未達 ${await p.getByTestId("dsc-quest").getAttribute("data-missing")}`);
  await p.getByTestId("dsc-quest-complete").getByRole("button", { name: "クエストを完了する" }).click();
  await p.waitForURL(HOME);
  expect(await dbCount(uid) === n, `記録数 ${n}`);
  if (n <= 9) {
    const fx = p.getByTestId("dsc-clear-fx");
    expect(await fx.count() === 1 && (await fx.getAttribute("data-to")) === String(n), `クリア演出 ${n}`);
  }
  await skipFx(p);
  const s = await imgLevel(p);
  const want = Math.min(n, 9);
  expect(s.level === String(want) && s.failed === "0" && s.nw > 0 && s.filled === want && s.maxNo === want, `QUEST ${n} 後の本 ${JSON.stringify(s)}`);
  expect((await p.getByTestId("dsc-percent").getAttribute("data-percent")) === String(want * 10), "進捗率");
  expect(!(await p.getByTestId("dsc-percent").innerText()).includes("COMPLETE"), "修了前の COMPLETE 表示");
  expect((await p.request.get(`${HOME}/world/10`)).status() === 404, "修了前に 100% の画像を取得できた");
  await shot(p, `home-after-q${String(n).padStart(2, "0")}`);
}

(async () => {
  await db.connect();
  const browser = await chromium.launch();
  const ids = {};
  let before;
  if (!HIDDEN.length) console.log("  ! E2E_HIDDEN_TERMS 未設定：未公開フェーズ名の検査は省略");
  const ver = await sql("select version from public.discovery_content_versions where status='active'");
  if (!ver.length) { console.log("  ✗ 教材パックが登録されていません（実行スクリプトで登録してください）"); process.exit(1); }

  await step("準備：管理者が DISCOVERY を付与（画面外の RPC）。利用者の APP00・APP01 確定記録を用意", async () => {
    for (const e of [SA, U, O, N]) ids[e] = await createUser(e);
    const has = await sql("select 1 from public.admin_roles where role='super_admin' and revoked_at is null");
    if (!has.length) {
      const [{ r }] = await sql("select private.bootstrap_super_admin($1) as r", [SA]);
      await rpcAs(ids[SA], "accept_invitation", [r.token]);
    } else {
      await sql("insert into public.profiles(id,email,display_name,status) values($1,$2,'sa','active') on conflict do nothing", [ids[SA], SA]);
      await sql("insert into public.admin_roles(user_id, role) values($1,'super_admin')", [ids[SA]]);
    }
    for (const [e, apps] of [[U, ["APP00", "APP01", "APP02", "APP02_DISCOVERY"]], [O, ["APP02_DISCOVERY"]], [N, ["APP01"]]]) {
      const inv = await rpcAs(ids[SA], "admin_create_invitation", [e, apps, null, "e2e", 72], "aal2");
      await rpcAs(ids[e], "accept_invitation", [inv.token]);
    }
    await sql("insert into public.a0_quests(user_id, quest_no, status, step, treasure, confirmed_at) values($1, 1, 'completed', 'clear', $2, now())", [ids[U], TREASURE]);
    // APP01 全 10 LEVEL の確定版（家計簿・ビジョンボード画像と説明・願望・期限・目的・目標と期限を含む）
    const imgKey = `${ids[U]}/APP01/e2e-vision.webp`;
    const up = await fetch(`${env.sbUrl}/storage/v1/object/user-files/${imgKey}`, {
      method: "POST", headers: { apikey: env.sbSecret, Authorization: `Bearer ${env.sbSecret}`, "Content-Type": "image/webp", "x-upsert": "true" },
      body: fs.readFileSync("public/app00/photo/ch-discovery.webp"),
    });
    expect(up.ok, `画像の準備 ${up.status}`);
    const L = {
      1: { q1: DESIRE, q5: SENSITIVE, q9: [DESIRE, "E2E-自分の教室を開く"] },
      2: { q1: 150000, q2: 80000, q5: 600000, q9_amount: 30000000, q9_year: "2036" },
      3: { images: [{ key: imgKey, desire_id: "q9-0", when: "2030年夏", who: "家族と", feeling: "幸福", caption: VISION_CAPTION, main: true }] },
      4: { q6: PURPOSE }, 5: { q1: GAP }, 6: { q5: "E2E-今挑戦する理由" }, 7: { q1: "E2E-集客が役立つ" }, 8: { q6: "E2E-次に学びたいこと" },
      9: { q1: GOAL_LONG, q2: "E2E-1拠点目", q3: "E2E-企画書", q4_long: "2036-12-31", q4_mid: "2030-03-31", q4_short: "2027-06-30", q7: "E2E-物件を見る", q8: "2027-01-10" },
      10: { q1: "yes", q6: "yes" },
    };
    for (const [s, a] of Object.entries(L)) await sql("insert into public.app01_stage_history(user_id, stage_no, version, answers) values($1, $2, 1, $3)", [ids[U], Number(s), JSON.stringify(a)]);
    // 旧 APP02（成長戦略）の記録：理由・セールス力との関係・集客力との関係
    for (const [code, data] of [["vision", { why: LEGACY_WHY, confirmed: true }], ["sales", { relation: LEGACY_SALES }], ["abilities", { relations: { attraction: LEGACY_ATTR } }]])
      await sql("insert into public.app02_steps(user_id, step_code, data) values($1, $2, $3)", [ids[U], code, JSON.stringify(data)]);
    before = await others();
  });

  await step("未認可：DISCOVERY のない利用者は画面 403・教材 RPC 拒否（教材の取得不可）", async () => {
    const c = await loginContext(browser, N, DEVICES.pc);
    const pg = await c.newPage();
    for (const u of ["/quest/1", "/quest/1/D02", "/book"]) expect((await pg.goto(`${HOME}${u}`)).status() === 403, `${u}`);
    expect((await pg.content()).includes("ディスカバリー") === false, "403 画面に名称");
    for (const fn of ["discovery_outline", "discovery_my_answers"]) expect((await rpcErr(ids[N], fn)).includes("APP_ACCESS_DENIED"), fn);
    expect((await rpcErr(ids[N], "discovery_screen", ["D02"])).includes("APP_ACCESS_DENIED"), "discovery_screen");
    await c.close();
  });

  const ctx = await loginContext(browser, U, DEVICES["ipad-landscape"]);
  const p = await ctx.newPage();

  await step("閲覧だけでは完了しない：教材を開く・再読込しても進捗 0、完了ボタンは押せない、RPC でも未達が返る", async () => {
    await p.goto(HOME);
    await p.getByTestId("dsc-cta").click();
    await p.waitForURL(`${HOME}/quest/1`);
    await shot(p, "q01-overview");
    await p.getByTestId("dsc-step-D02").click();
    await p.waitForURL(/\/quest\/1\/D02$/);
    await cleanText(p, "D02");
    await shot(p, "q01-d02-opening", true);
    await p.reload();
    await p.goto(`${HOME}/quest/1`);
    expect(Number(await p.getByTestId("dsc-quest").getAttribute("data-missing")) > 0, "未達がない");
    expect(await p.getByTestId("dsc-quest-complete").getByRole("button").isDisabled(), "完了ボタンが押せる");
    const r = await rpcAs(ids[U], "discovery_complete_quest", [1]);
    expect(r.cleared_now === false && r.missing.length > 0, "RPC で完了した");
    expect(await dbCount(ids[U]) === 0, "閲覧で進捗が増えた");
  });

  await step("未解放のクエスト：QUEST 02 以降の画面・教材は開けない（URL 直打ち・RPC とも）", async () => {
    await p.goto(`${HOME}/quest/2/D04`);
    expect((await p.getByTestId("dsc-quest").getAttribute("data-locked")) === "1", "QUEST 02 の画面が開いた");
    expect(!(await p.locator("main").innerText()).includes("THE SEVEN POWERS｜"), "教材が出た");
    expect((await rpcErr(ids[U], "discovery_screen", ["D05"])).includes("DISCOVERY_PREVIOUS_QUEST_INCOMPLETE"), "RPC で取得できた");
    const out = await rpcAs(ids[U], "discovery_outline");
    expect(out.screens.every((s) => s.quest_no <= 1), "目次に未解放のクエスト");
  });

  await step("QUEST 01：APP00・APP01 の確定記録を原文のまま引き継ぎ、確認して回答・自動保存・再開", async () => {
    await p.goto(`${HOME}/quest/1/D03`);
    const prof = await p.getByTestId("dsc-profile").innerText();
    expect(prof.includes(TREASURE) && prof.includes(DESIRE), "引き継ぎの表示");
    expect((await p.getByTestId("dsc-profile").getAttribute("data-levels")) === "1,2,3,4,5,6,7,8,9,10", "全 10 LEVEL");
    expect((await p.getByTestId("dsc-hl-purpose").innerText()).includes(PURPOSE), "人生の目的");
    const goals = await p.getByTestId("dsc-hl-goals").innerText();
    expect(goals.includes(GOAL_LONG) && goals.includes("2036-12-31") && goals.includes("2027-06-30"), `目標と期限 ${goals}`);
    expect((await p.getByTestId("dsc-hl-budget").innerText()).includes("230,000円"), "未来家計簿");
    const vis = p.getByTestId("dsc-profile-vision");
    const vt = await vis.innerText();
    expect(vt.includes(VISION_CAPTION) && vt.includes("2030年夏") && vt.includes(DESIRE), `ビジョンボードの説明・期限・願望 ${vt}`);
    expect(await vis.locator("img").evaluate((im) => im.complete || new Promise((r) => { im.onload = r; im.onerror = r; })).then(() => vis.locator("img").evaluate((im) => im.naturalWidth > 0)), "ビジョンボードの画像が表示されない");
    for (const n of [2, 5, 7, 8, 10]) expect(await p.getByTestId(`dsc-profile-level-${n}`).count() === 1, `LEVEL ${n} の確定回答`);
    await p.getByTestId("dsc-profile-level-5").locator("summary").click();
    expect((await p.getByTestId("dsc-profile-level-5").innerText()).includes(GAP), "LEVEL05 の回答");
    const legacy = await p.getByTestId("dsc-app02-legacy").innerText();
    expect(legacy.includes(LEGACY_WHY) && legacy.includes(LEGACY_SALES) && legacy.includes(LEGACY_ATTR), `旧 APP02 の記録 ${legacy}`);
    expect(await p.locator('[data-testid="dsc-app02-legacy"] li[data-ability="2"]').count() === 1, "集客力 → 出会いと機会をつくる力（a2）への対応");
    await answerScreen(p, { "q1.app00": "confirmed", "q1.app01": "partly", "q1.note": "E2E：家族との時間をもっと大切にしたい" });
    await shot(p, "q01-d03-profile", true);
    await p.reload();
    expect((await p.locator('.dsc-q[data-key="q1.note"] textarea').inputValue()).includes("家族との時間"), "再開時に回答が復元されない");
    expect(await p.locator('.dsc-q[data-key="q1.app01"] input[value="partly"]').isChecked(), "選択の復元");
  });

  await step("保存失敗：通信が切れても入力は残り「保存できませんでした」→ 再試行で保存。失敗中は進捗が増えない", async () => {
    await p.route("**/*", (r) => (r.request().method() === "POST" && r.request().headers()["next-action"] ? r.abort() : r.continue()));
    const ta = p.locator('.dsc-q[data-key="q1.note"] textarea');
    await ta.fill("E2E：通信断の間に書いた文章");
    await ta.blur();
    await p.getByTestId("dsc-save-error").waitFor({ timeout: 10000 });
    expect((await ta.inputValue()).includes("通信断"), "入力が消えた");
    await shot(p, "error-save-failed");
    expect(await dbCount(ids[U]) === 0, "失敗中に進捗");
    await p.unroute("**/*");
    await p.getByTestId("dsc-retry").click();
    await p.locator('.dsc-q[data-key="q1.note"][data-phase="saved"]').waitFor({ timeout: 10000 });
    const [row] = await sql("select value from public.discovery_answers where user_id=$1 and item_key='q1.note'", [ids[U]]);
    expect(String(row.value).includes("通信断"), "再試行で保存されない");
  });

  await step("端末間の競合：別の端末で先に保存された設問は上書きせず、再読み込みを案内（最新の内容は保持）", async () => {
    const c2 = await loginContext(browser, U, DEVICES.iphone);
    const p2 = await c2.newPage();
    await p2.goto(`${HOME}/quest/1/D03`);
    await p2.locator('.dsc-q[data-key="q1.note"] textarea').fill("E2E：iPhone で先に保存");
    await p2.locator('.dsc-q[data-key="q1.note"] textarea').blur();
    await p2.locator('.dsc-q[data-key="q1.note"][data-phase="saved"]').waitFor();
    await shot(p2, "q01-d03-iphone");
    await c2.close();
    await p.locator('.dsc-q[data-key="q1.note"] textarea').fill("E2E：iPad の古い画面から上書き");
    await p.locator('.dsc-q[data-key="q1.note"] textarea').blur();
    await p.getByTestId("dsc-save-conflict").waitFor({ timeout: 10000 });
    const [row] = await sql("select value from public.discovery_answers where user_id=$1 and item_key='q1.note'", [ids[U]]);
    expect(String(row.value).includes("iPhone"), "古い画面で上書きされた");
    await p.reload();
    expect((await p.locator('.dsc-q[data-key="q1.note"] textarea').inputValue()).includes("iPhone"), "再読み込みで最新にならない");
  });

  await step("QUEST 01 を画面操作で完了 → 10% の世界・クリア演出", async () => {
    await playQuest(p, 1);
    await completeQuest(p, ids[U], 1);
  });

  await step("QUEST 02：7 つの力の教材（各能力）を学び、低い評価・判断できないでも完了できる", async () => {
    await playQuest(p, 2, { D05: { "a1.need2": "1", "a1.want2": "1" }, D06: { "a2.need2": "hold" } }, async (k) => {
      if (k === "D04") expect((await p.getByTestId("dsc-seven-cards").locator("img").count()) >= 7, "D04 に 7 つの力のカード（写真）がない");
      if (k !== "D05") return;
      // Ver.5.3：7 つの価値カードに 02〜08 の写真、AI GUIDE は未接続を明示し本人の識別情報を含めない
      expect((await p.getByTestId("dsc-values").locator("img").count()) === 7, "価値カードの写真が 7 枚でない");
      await p.getByTestId("dsc-guide-toggle").click();
      await p.getByTestId("dsc-guide").waitFor();
      expect((await p.getByTestId("dsc-guide-note").innerText()).includes("接続していません"), "AI 未接続の表示がない");
      const gp = await p.getByTestId("dsc-guide-prompt").innerText();
      expect(!gp.includes("@") && !/[0-9]{3,},?[0-9]{3}円/.test(gp), "AI GUIDE の依頼文に識別情報・金額が含まれる");
      await shot(p, "q02-d05-guide", true);
      await p.keyboard.press("Escape");
      await shot(p, "q02-d05-ability", true);
    });
    // Q02 の回答では Q05 の診断（必須）は満たされない（別の設問）
    const st = await rpcAs(ids[U], "discovery_quest_status", [5]);
    expect(st.missing.includes("a1.need"), "Q02 の回答で Q05 が満たされた");
    await completeQuest(p, ids[U], 2);
  });

  await step("QUEST 03：能力による未来の違い（7 能力）を確認して完了", async () => {
    await playQuest(p, 3, {}, async (k) => {
      if (k !== "F01") return;
      expect((await p.getByTestId("dsc-compare").locator("img").count()) === 2, "未来比較の A/B 写真が 2 枚でない");
      await shot(p, "q03-f01-compare", true);
    });
    await completeQuest(p, ids[U], 3);
  });

  await step("QUEST 04：願望と 7 能力の関係（本人が選ぶ・保留可）、外部 AI 依頼文（本人の記録のみ・家計等は除外）、AI 結果に同意しなくても完了", async () => {
    await playQuest(p, 4, {
      D12: { "a1.relation": "direct", "a2.relation": "none", "a3.relation": "hold", "q4.confirm": "differ", "q4.requirements": "E2E：時間とお金の余裕" },
    }, async () => {
      expect((await p.getByTestId("dsc-app02-legacy").innerText()).includes(LEGACY_ATTR), "D12 に旧 APP02 の関係の記録");
      const prompt = await p.getByTestId("dsc-ai-prompt").innerText();
      expect(prompt.includes(DESIRE) && prompt.includes(TREASURE) && prompt.includes(PURPOSE) && prompt.includes(GOAL_LONG), "依頼文に本人の記録がない");
      for (const w of [SENSITIVE, GAP, "150,000", "e2e-vision", VISION_CAPTION, U]) expect(!prompt.includes(w), `依頼文に含めない情報「${w}」が含まれる`);
      expect((await p.getByTestId("dsc-ai-scope").innerText()).includes("含めないもの"), "含める範囲の説明");
      const links = await p.getByTestId("dsc-ai-link").evaluateAll((as) => as.map((a) => [a.getAttribute("href"), a.getAttribute("target"), a.getAttribute("rel")]));
      expect(links.some(([h]) => h === "https://chatgpt.com/") && links.every(([, tg, rel]) => tg === "_blank" && rel.includes("noopener")), `AI へのリンク ${JSON.stringify(links)}`);
      // コピー → 貼り付け → 本人が修正 → 保存（自動保存）
      await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
      await p.getByRole("button", { name: "依頼文をコピー" }).click();
      expect((await p.evaluate(() => navigator.clipboard.readText())) === prompt, "コピーした内容が表示と違う");
      const ai = p.locator('.dsc-q[data-key="q4.ai_text"] textarea');
      await ai.fill("E2E-AI整理：発信は直接的な関連（本人が修正済み）");
      await ai.blur();
      for (let i = 0; i < 40; i++) {
        const r = await sql("select value #>> '{}' v from public.discovery_answers where user_id=$1 and item_key='q4.ai_text'", [ids[U]]);
        if (r[0]?.v?.includes("本人が修正済み")) break;
        await p.waitForTimeout(250);
      }
      expect((await sql("select value #>> '{}' v from public.discovery_answers where user_id=$1 and item_key='q4.ai_text'", [ids[U]]))[0]?.v?.includes("本人が修正済み"), "貼り付けた AI 整理文が保存されない");
      await shot(p, "q04-d12-relation", true);
    });
    await completeQuest(p, ids[U], 4);
  });

  await step("QUEST 05：欲求診断（保留可）→ 診断結果のグラフに保留・低い値をそのまま表示", async () => {
    await playQuest(p, 5, { D13: { "a3.need": "hold", "a2.want": "1", "a1.need": "5", "a1.want": "5", "a4.need": "4", "a4.want": "5" } }, async (k) => {
      if (k === "D14") {
        const t = await p.getByTestId("dsc-motivation-chart").innerText();
        expect(t.includes("保留"), "保留が表示されない");
        await shot(p, "q05-d14-chart", true);
      }
    });
    await completeQuest(p, ids[U], 5);
  });

  await step("QUEST 06：現在地（未経験も選べる）と理想 → MY ABILITY MAP（レーダー）", async () => {
    await playQuest(p, 6, { D15: { "a1.current": "2", "a1.ideal": "4", "a2.current": "none", "a3.ideal": "keep", "a4.current": "1", "a4.ideal": "5" } }, async (k) => {
      if (k === "D16") {
        const t = await p.getByTestId("dsc-ability-map").innerText();
        expect(t.includes("未経験") && t.includes("LV.4"), `能力マップ ${t.slice(0, 80)}`);
        await shot(p, "q06-d16-map", true);
      }
    });
    await completeQuest(p, ids[U], 6);
  });

  await step("QUEST 07：開始年・年ごとの目標・70 マス（重点候補は必要性・意欲がともに高い能力だけ）", async () => {
    await playQuest(p, 7, { D17: { "q7.start_year": "2027", "q7.m1": "E2E：最初の一年は基礎を固める" } }, async (k) => {
      if (k !== "D17") return;
      const focus = await p.getByTestId("dsc-focus").innerText();
      expect(focus.length > 0, "重点候補");
      const cell = p.getByTestId("dsc-cell-1-1");
      await cell.fill("E2E：毎週ひとつ発信する");
      await cell.blur();
      await p.locator('.dsc-q[data-key="q7.cells"][data-phase="saved"]').waitFor();
      await cell.focus();
      expect((await p.getByTestId("dsc-cell-detail").innerText()).includes("YEAR 01"), "選択したマスの詳細入力が出ない");
      expect((await p.getByTestId("dsc-cells-meta").innerText()).includes("記入 1"), "記入数の表示");
      await p.waitForFunction(() => document.querySelector('[data-testid="dsc-cells"]')?.textContent?.includes("2027"), null, { timeout: 8000 }).catch(() => {});
      expect((await p.getByTestId("dsc-cells").innerText()).includes("2027"), "開始年が反映されない");
      expect((await p.getByTestId("dsc-cell-1-1").inputValue()).includes("発信"), "画面更新で入力が消えた");
      await shot(p, "q07-d17-roadmap", true);
    });
    const [row] = await sql("select value from public.discovery_answers where user_id=$1 and item_key='q7.cells'", [ids[U]]);
    expect(row.value["1-1"].includes("発信"), "70 マスの保存");
    await completeQuest(p, ids[U], 7);
  });

  await step("QUEST 08：3 つの成長環境の比較を確認して完了", async () => {
    await playQuest(p, 8);
    await completeQuest(p, ids[U], 8);
  });

  await step("QUEST 09：最終振り返り（保留可）と意思決定（「もう少し考えたい」でも完了）", async () => {
    await p.goto(`${HOME}/book`);
    expect((await p.getByTestId("dsc-book-versions").innerText()).includes("クエスト 9 まで"), "Q09 前にブックを生成できる");
    await playQuest(p, 9, { D20: { "q9.r6": "HOLD", "q9.decision": "later" } }, async () => shot(p, "q09-d20-decision", true));
    await completeQuest(p, ids[U], 9);
  });

  await step("QUEST 10：BOOK 未確認では完了できない → 生成・アプリ内表示（10 章・図表・70 マス）・確認・保存・PDF", async () => {
    await playQuest(p, 10);
    const r = await rpcAs(ids[U], "discovery_complete_quest", [10]);
    expect(r.cleared_now === false && r.missing.includes("book"), "BOOK なしで完了した");
    await p.goto(`${HOME}/quest/10/D21`);
    await p.getByTestId("dsc-open-book").click();
    await p.waitForURL(/\/book$/);
    await p.getByRole("button", { name: "ブックを生成する" }).click();
    await p.waitForURL(/\/book\?v=1$/);
    const book = p.getByTestId("dsc-book");
    expect(await book.locator("[data-chapter]").count() === 10, "10 章");
    const bt = await book.innerText();
    for (const w of [TREASURE, DESIRE, "iPhone で先に保存", "発信", "保留", PURPOSE, GOAL_LONG, "2036-12-31", "150,000円", VISION_CAPTION, "E2E-AI整理", LEGACY_SALES]) expect(bt.includes(w), `BOOK に「${w}」がない`);
    expect(await book.getByTestId("dsc-book-vision").locator("img").count() === 1, "BOOK にビジョンボードの画像がない");
    expect(await book.getByTestId("dsc-motivation-chart").count() === 1 && await book.getByTestId("dsc-ability-map").count() === 1 && await book.getByTestId("dsc-book-cells").count() === 1, "図表");
    expect((await p.getByTestId("dsc-book-actions").getAttribute("data-confirmed")) === "0", "未確認のはず");
    await shot(p, "q10-book-v1", true);
    // PDF：端末の印刷（印刷用の表示で PDF を作れること）
    await p.emulateMedia({ media: "print" });
    const pdf = await p.pdf({ format: "A4", printBackground: true });
    fs.writeFileSync(path.join(SHOTS, "q10-book-v1.pdf"), pdf);
    expect(pdf.length > 20000, `PDF ${pdf.length}`);
    await p.emulateMedia({ media: "screen" });
    await p.getByRole("button", { name: "この内容で保存する" }).click();
    await p.getByTestId("dsc-book-confirmed").waitFor();
    // 再生成は新しい版として保存し、以前の版は残す
    await p.getByRole("button", { name: "最新の回答で再生成する" }).click();
    await p.waitForURL(/\/book\?v=2$/);
    const vs = await sql("select version_no, confirmed_at is not null c from public.discovery_books where user_id=$1 order by 1", [ids[U]]);
    expect(vs.length === 2 && vs[0].c === true && vs[1].c === false, `版 ${JSON.stringify(vs)}`);
    await completeQuest(p, ids[U], 10);
  });

  await step("10/10：修了前は 90% の世界のまま（100% の画像は取得不可）→ 修了条件 13 項目 → 本人の確定で 100% COMPLETE", async () => {
    await p.goto(HOME);
    expect((await imgLevel(p)).level === "9", "修了前に 90% 以外");
    expect((await p.getByTestId("dsc-percent").innerText()).includes("修了の確認待ち"), "確認待ち表示");
    expect(await p.getByTestId("dsc-complete-fx").count() === 0, "修了前に 100% 演出");
    await p.getByTestId("dsc-to-final").click();
    await p.waitForURL(/\/quest\/10\/D23$/);
    const conds = await p.getByTestId("dsc-conds").locator("li").evaluateAll((ls) => ls.map((l) => `${l.dataset.code}:${l.dataset.ok}`));
    expect(conds.length === 13 && conds.every((c) => c.endsWith(":1")), `条件 ${conds}`);
    await shot(p, "q10-d23-conditions", true);
    await p.getByTestId("dsc-complete").getByRole("button").click();
    await p.getByTestId("dsc-complete-fx").waitFor({ timeout: 15000 });
    await p.getByTestId("dsc-fx-skip").click();
    await p.getByTestId("dsc-fx-home").click();
    const s = await imgLevel(p);
    expect(s.level === "10" && s.filled === 10 && s.nw > 0, `100% の本 ${JSON.stringify(s)}`);
    expect((await p.getByTestId("dsc-percent").innerText()).includes("COMPLETE"), "COMPLETE");
    await shot(p, "home-100-complete");
  });

  await step("修了後の再閲覧・修正：回答の修正や再保存で進捗は変わらない（二重加算なし）", async () => {
    await p.goto(`${HOME}/quest/2/D05`);
    await answerScreen(p, { "a1.why2": "E2E：修了後に追記" });
    await p.goto(`${HOME}/quest/2`);
    expect((await p.getByTestId("dsc-quest").getAttribute("data-cleared")) === "1", "完了状態");
    expect(await dbCount(ids[U]) === 10, "記録数");
  });

  await step("他の利用者：自分以外の回答・BOOK は画面・RPC・表のどこからも見えない", async () => {
    const c = await loginContext(browser, O, DEVICES.pc);
    const pg = await c.newPage();
    await pg.goto(`${HOME}/book`);
    const t = await pg.locator("main").innerText();
    expect(!t.includes(TREASURE) && !t.includes("家族との時間") && !(await pg.getByTestId("dsc-book").count()), "他人の BOOK");
    await pg.goto(`${HOME}/quest/1/D03`);
    const t2 = await pg.locator("main").innerText();
    expect(!t2.includes(TREASURE) && !t2.includes(DESIRE) && !t2.includes("iPhone で先に保存"), "他人の記録・回答");
    expect(Object.keys(await rpcAs(ids[O], "discovery_my_answers")).length === 0, "RPC で他人の回答");
    await db.query("begin");
    await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: ids[O], role: "authenticated" })]);
    await db.query("set local role authenticated");
    const a = await db.query("select count(*)::int n from public.discovery_answers where user_id=$1", [ids[U]]);
    const b = await db.query("select count(*)::int n from public.discovery_books where user_id=$1", [ids[U]]);
    await db.query("rollback");
    expect(a.rows[0].n === 0 && b.rows[0].n === 0, "表から他人の行");
    expect((await rpcErr(ids[O], "discovery_book_confirm", [1])).includes("NOT_FOUND"), "他人の BOOK を確定できる");
    await c.close();
  });

  await step("教材の読込失敗：教材を一時的に無効化すると「教材を読み込めませんでした」、回答・進捗は保持", async () => {
    const c = await loginContext(browser, O, DEVICES.iphone);
    const pg = await c.newPage();
    await sql("update public.discovery_content_versions set status='draft' where status='active'");
    try {
      await pg.goto(`${HOME}/quest/1/D02`);
      expect(await pg.getByTestId("dsc-content-error").count() === 1, "読込失敗の表示");
      await shot(pg, "error-content-iphone");
    } finally {
      await sql("update public.discovery_content_versions set status='active' where version=$1", [ver[0].version]);
    }
    expect(await dbCount(ids[U]) === 10, "記録の保持");
    await c.close();
  });

  await step("レスポンシブ（ブラウザの画面サイズ再現。実機ではない）：PC・iPad 横・iPhone で横はみ出しなし・文字入力 16px 以上・主ボタンが画面内", async () => {
    for (const [name, dev] of Object.entries(DEVICES)) {
      const c = await loginContext(browser, U, dev);
      const pg = await c.newPage();
      for (const u of ["/quest/1", "/quest/1/D02", "/quest/1/D03", "/quest/2/D05", "/quest/4/D12", "/quest/5/D13", "/quest/5/D14", "/quest/6/D16", "/quest/7/D17", "/quest/10/D23", "/book"]) {
        await pg.goto(`${HOME}${u}`);
        expect(await noOverflow(pg), `${name}${u} 横はみ出し`);
        const small = await pg.locator(".dsc-q textarea, .dsc-q input[type=number]").evaluateAll((els) => els.filter((e) => parseFloat(getComputedStyle(e).fontSize) < 16).length);
        expect(small === 0, `${name}${u} 16px 未満の入力欄 ${small}`);
        const btn = pg.locator(".dsc-pager .ls-btn.gold, [data-testid=dsc-book-versions] button").first();
        if (await btn.count()) {
          const bb = await btn.boundingBox();
          expect(bb && bb.x >= 0 && bb.x + bb.width <= dev.viewport.width + 1, `${name}${u} ボタンがはみ出す`);
        }
      }
      for (const [u, nm] of [["/quest/7/D17", "d17"], ["/quest/5/D14", "d14"], ["/book", "book"]]) {
        await pg.goto(`${HOME}${u}`);
        await shot(pg, `resp-${nm}-${name}`);
      }
      await c.close();
    }
  });

  await step("HOME：APP02 の枠が DISCOVERY（本人の世界の画像）。旧 APP02 は HOME に出ないが、URL・データは残る", async () => {
    const c = await loginContext(browser, U, DEVICES.pc);
    const hp = await c.newPage();
    await hp.goto(`${BASE}/account`);
    const card = hp.getByTestId("ls-app-APP02_DISCOVERY");
    const ct = await card.innerText();
    expect(ct.includes("APP02") && ct.includes("DISCOVERY") && ct.includes("ディスカバリー"), `APP02 の枠 ${ct}`);
    expect((await card.getAttribute("href")) === "/apps/APP02_DISCOVERY", "APP02 の枠の遷移先");
    expect(/\/apps\/APP02_DISCOVERY\/world\/\d+/.test(await card.locator("img").getAttribute("src")), "DISCOVERY の世界の画像");
    expect(await hp.getByTestId("ls-app-APP02").count() === 0 && await hp.getByTestId("ls-mini-APP02").count() === 0, "旧 APP02 が HOME に残っている");
    expect(!(await hp.locator("main").innerText()).includes("SELF-REALIZATION ENGINE"), "旧 APP02 の名称が HOME に残っている");
    await shot(hp, "home-app02-discovery");
    const r = await hp.goto(`${BASE}/apps/APP02`);
    expect(r.status() === 200 && /\/apps\/APP02$/.test(hp.url()), `旧 APP02 の URL ${r.status()} ${hp.url()}`);
    await c.close();
    // 未付与の利用者：APP02 の枠は番号と「準備中」だけ（名称を出さない）
    const cn = await loginContext(browser, N, DEVICES.pc);
    const np = await cn.newPage();
    await np.goto(`${BASE}/account`);
    const nh = await np.content();
    // 「DISCOVERY」単体は APP00/APP01 の名称にも含まれるため、DISCOVERY 固有の語で確認する
    for (const w of ["APP02_DISCOVERY", "ディスカバリー", "望む人生に必要な力"]) expect(!nh.includes(w), `未付与の HOME に「${w}」`);
    expect((await np.locator("main").innerText()).includes("準備中"), "未付与の APP02 は「準備中」");
    await cn.close();
  });

  await step("権限の取り消し：直後から画面 403・保存 RPC 拒否。回答・BOOK・進捗は保持", async () => {
    await rpcAs(ids[SA], "admin_set_entitlement", [ids[U], "APP02_DISCOVERY", false, "e2e"], "aal2");
    const c = await loginContext(browser, U, DEVICES.pc);
    const pg = await c.newPage();
    for (const u of ["/quest/1/D02", "/book", ""]) expect((await pg.goto(`${HOME}${u}`)).status() === 403, `取り消し後 ${u}`);
    expect((await rpcErr(ids[U], "discovery_save_answer", ["q1.note", JSON.stringify("x"), false, null])).includes("APP_ACCESS_DENIED"), "保存できた");
    const [{ n }] = await sql("select count(*)::int n from public.discovery_answers where user_id=$1", [ids[U]]);
    expect(n > 50 && (await dbCount(ids[U])) === 10, "記録の保持");
    await c.close();
  });

  await step("データ保全：既存アプリ（APP00〜APP03・自己価値）のデータに変化なし", async () => {
    const after = await others();
    const changed = Object.keys(before).filter((k) => before[k] !== after[k]);
    expect(changed.length === 0, `変化した表 ${changed}`);
  });

  await ctx.close();
  await browser.close();
  await db.end();
  const { failed } = summary();
  process.exit(failed.length ? 1 : 0);
})();
