/**
 * APP02 DISCOVERY｜QUEST PROGRESS SYSTEM Ver.1.0 E2E：Q01〜Q23（Q24 実機は対象外）。
 * テスト用の利用者だけを使う（本番の利用者データは使わない）。進捗の表示・演出・画像配信を集中して試すため、
 * 工程の完了は内部関数で記録する（画面操作でのクエスト完了は discovery-quests.e2e.mjs で検証）。
 * 実行：E2E_LOCAL_SECRET_KEY=... node tests/e2e/discovery-progress.e2e.mjs（ローカル Supabase と next start -p 3100 が必要）
 */
import fs from "node:fs";
import path from "node:path";
import { chromium, createUser, db, expect, loginContext, sql, step, summary } from "./lib.mjs";

const RUN = Date.now().toString(36);
const SA = `dsc-sa-${RUN}@e2e.test`, U = `dsc-u-${RUN}@e2e.test`, N = `dsc-n-${RUN}@e2e.test`, R = `dsc-r-${RUN}@e2e.test`;
const OUT = process.env.E2E_SHOTS ?? "/tmp/e2e-shots";
const SHOTS = path.join(OUT, "discovery-progress");
fs.mkdirSync(SHOTS, { recursive: true });
const BASE = "http://localhost:3100";
const HOME = `${BASE}/apps/APP02_DISCOVERY`;
const DEVICES = {
  pc: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  "ipad-landscape": { viewport: { width: 1194, height: 834 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  "ipad-portrait": { viewport: { width: 834, height: 1194 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  iphone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  "iphone-se-320": { viewport: { width: 320, height: 640 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
};
// 未公開フェーズの名称は公開リポジトリに書かない（D-95）。検査語は実行時に環境変数で渡す（カンマ区切り）
const HIDDEN = (process.env.E2E_HIDDEN_TERMS ?? "").split(",").map((x) => x.trim()).filter(Boolean);
const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const shot = (p, name) => p.screenshot({ path: path.join(SHOTS, `${name}.png`) });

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
const clear = async (uid, q) => (await sql("select private.discovery_record_quest_clear($1, $2::smallint, 'e2e') as r", [uid, q]))[0].r;
/** 13 修了条件を満たす回答と確認済み BOOK を記録（進捗の表示を試すための準備。画面での回答は別の E2E で検証） */
async function satisfyAll(uid) {
  const reqs = await sql(`select r.key, i.kind, i.vals from public.discovery_content_reqs r
    join public.discovery_content_versions v on v.id = r.version_id and v.status = 'active'
    left join public.discovery_content_items i on i.version_id = r.version_id and i.key = r.key`);
  for (const r of reqs) {
    if (r.key === "book") continue;
    const v = r.kind === "ack" ? true : r.kind === "choice" ? r.vals[0] : r.kind === "scale5" ? "3" : r.kind === "year" ? 2027 : "e2e";
    await sql("insert into public.discovery_answers(user_id,item_key,value,status) values($1,$2,$3,'answered') on conflict do nothing", [uid, r.key, JSON.stringify(v)]);
  }
  await sql("insert into public.discovery_books(user_id,version_no,content_version,snapshot,confirmed_at) values($1,1,'e2e','{}',now()) on conflict do nothing", [uid]);
}
const dbCount = async (uid) => (await sql("select count(*)::int n from public.discovery_quest_clears where user_id=$1", [uid]))[0].n;
/** 他アプリのデータの指紋（DISCOVERY の操作で変わらないこと） */
const others = async () => {
  const t = await sql(`select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE'
    and (table_name like 'app0%' or table_name like 'self_value%') order by 1`);
  const out = {};
  for (const { table_name } of t) out[table_name] = (await sql(`select md5(coalesce(string_agg(x::text, '|' order by x::text), '')) h from public."${table_name}" x`))[0].h;
  return out;
};
/** 進捗の本の表示状態（区画の埋まり方・背景写真の読込・引き伸ばしなし） */
const imgState = (p) => p.getByTestId("dsc-visual").evaluate(async (fig) => {
  const img = fig.querySelector("img");
  if (img && !img.complete) await new Promise((r) => { img.onload = r; img.onerror = r; });
  const box = fig.getBoundingClientRect();
  const ib = img?.getBoundingClientRect();
  const filled = [...fig.querySelectorAll("[data-filled]")].filter((e) => e.dataset.filled === "1").map((e) => Number(e.dataset.no));
  return {
    level: fig.dataset.level, failed: fig.dataset.failed, src: img?.currentSrc ?? null, nw: img?.naturalWidth ?? 0, nh: img?.naturalHeight ?? 0,
    filled: filled.length, maxNo: filled.length ? Math.max(...filled) : 0, sections: fig.querySelectorAll("[data-filled]").length,
    pct: fig.querySelector(".bk-pct")?.textContent ?? "",
    stretch: img && img.naturalWidth ? Math.abs(ib.width / ib.height - img.naturalWidth / img.naturalHeight) : 0,
    bottom: box.bottom, right: box.right, vw: window.innerWidth,
  };
});
const BOOK = /\/app02\/book\/book-(960|1448)\.webp/;
const waitFxGone = async (p) => { if (await p.getByTestId("dsc-clear-fx").count()) { await p.getByTestId("dsc-fx-skip").click().catch(() => {}); await p.getByTestId("dsc-fx-home").click(); } };

(async () => {
  await db.connect();
  const browser = await chromium.launch();
  const ids = {};
  let before;

  if (!HIDDEN.length) console.log("  ! E2E_HIDDEN_TERMS 未設定：未公開フェーズ名の検査は省略");
  await step("準備：テスト用の利用者（DISCOVERY 付与・未付与・視差軽減）。本番データは使わない", async () => {
    for (const e of [SA, U, N, R]) ids[e] = await createUser(e);
    const has = await sql("select 1 from public.admin_roles where role='super_admin' and revoked_at is null");
    if (!has.length) {
      const [{ r }] = await sql("select private.bootstrap_super_admin($1) as r", [SA]);
      await rpcAs(ids[SA], "accept_invitation", [r.token]);
    } else {
      await sql("insert into public.profiles(id,email,display_name,status) values($1,$2,'sa','active') on conflict do nothing", [ids[SA], SA]);
      await sql("insert into public.admin_roles(user_id, role) values($1,'super_admin')", [ids[SA]]);
    }
    for (const [e, apps] of [[U, ["APP01", "APP02_DISCOVERY"]], [N, ["APP01", "APP02"]], [R, ["APP02_DISCOVERY"]]]) {
      const inv = await rpcAs(ids[SA], "admin_create_invitation", [e, apps, null, "e2e", 72], "aal2");
      await rpcAs(ids[e], "accept_invitation", [inv.token]);
    }
    before = await others();
  });

  await step("Q01 画像素材：0〜100% の 11 枚（＋縮小版）が非公開ストレージにあり、リポジトリには置かない", async () => {
    expect(!fs.existsSync("assets/app02/discovery/progress"), "リポジトリに画像が残っている");
    const objs = await sql("select name from storage.objects where bucket_id='discovery-private' order by 1");
    const names = new Set(objs.map((o) => o.name));
    for (let lv = 0; lv <= 10; lv++) {
      const n = `progress/discovery_progress_${String(lv * 10).padStart(3, "0")}`;
      for (const f of [`${n}.webp`, `${n}-960.webp`]) expect(names.has(f), `${f} がない`);
    }
    const [{ pub }] = await sql("select public as pub from storage.buckets where id='discovery-private'");
    expect(pub === false, "バケットが公開");
  });

  await step("Q19・Q20 認可制・完全非表示：未付与の利用者には HOME に名称も入口もなく、URL 直打ち 403・画像 404", async () => {
    const ctx = await loginContext(browser, N, DEVICES.pc);
    const p = await ctx.newPage();
    await p.goto(`${BASE}/account`);
    const html = await p.content();
    for (const w of ["APP02_DISCOVERY", "ディスカバリー", "THE NEW WORLD", "QUEST PROGRESS", "discovery_progress", ...HIDDEN]) expect(!html.includes(w), `HOME に「${w}」が含まれる`);
    const res = await p.goto(HOME);
    expect(res.status() === 403, `HOME 直打ち ${res.status()}`);
    const body = await p.content();
    for (const w of ["ディスカバリー", "QUEST PROGRESS", "THE NEW WORLD", ...HIDDEN]) expect(!body.includes(w), `403 画面に「${w}」`);
    for (const u of ["/world/0", "/world/0?w=960", "/journey", "/quest/1"]) {
      const r = await ctx.request.get(`${HOME}${u}`, { maxRedirects: 0 });
      expect([403, 404].includes(r.status()), `${u} → ${r.status()}`);
      expect(!(r.headers()["content-type"] ?? "").includes("image"), `${u} が画像を返した`);
    }
    await shot(p, "q19-unauthorized-403");
    await ctx.close();
    // 未ログインも画像を取得できない
    const anon = await browser.newContext();
    const r = await anon.request.get(`${HOME}/world/0`, { maxRedirects: 0 });
    expect([307, 404].includes(r.status()) && !(r.headers()["content-type"] ?? "").includes("image"), `未ログイン画像 ${r.status()}`);
    if (r.status() === 307) expect((r.headers().location ?? "").includes("/login"), "ログインへの誘導");
    await anon.close();
  });

  let ctx, p;
  await step("Q02・Q16 初期表示：未開始は 0% の画像、「学習を始める」から QUEST 01 へ。付与済みでも未公開フェーズの表示なし", async () => {
    ctx = await loginContext(browser, U, DEVICES["ipad-landscape"]);
    p = await ctx.newPage();
    await p.goto(`${BASE}/account`);
    expect(await p.getByTestId("ls-app-APP02_DISCOVERY").count() === 1, "付与済みの利用者の HOME の APP02 枠に入口がない");
    await p.goto(HOME);
    const s = await imgState(p);
    expect(s.level === "0" && s.nw > 0 && BOOK.test(s.src) && s.filled === 0 && s.sections === 10 && s.pct.includes("0%"), `0% の本 ${JSON.stringify(s)}`);
    const cta = p.getByTestId("dsc-cta");
    expect((await cta.innerText()).includes("学習を始める"), "CTA 文言");
    expect((await cta.getAttribute("href")).endsWith("/quest/1"), "CTA 遷移先");
    const html = await p.content();
    for (const w of HIDDEN) expect(!html.includes(w), "未公開フェーズの表示");
    expect(await p.getByTestId("dsc-clear-fx").count() === 0, "未開始で演出が出た");
    await shot(p, "q02-home-000-ipad");
  });

  await step("禁止事項：画面の閲覧・クエスト画面を開く・再読み込み・時間経過では進捗が増えない", async () => {
    for (const u of ["", "/quest/1", "/journey", "/quest/2", ""]) await p.goto(`${HOME}${u}`);
    await p.reload();
    expect(await dbCount(ids[U]) === 0, "閲覧で進捗が増えた");
    expect((await p.getByTestId("dsc-percent").getAttribute("data-percent")) === "0", "表示が 0% でない");
  });

  await step("Q03・Q04・Q06 1 工程ごとに 10% 更新。表示段階・画像・記録が一致し、クリア演出が一度だけ出る（0〜90% を撮影）", async () => {
    for (let lv = 1; lv <= 9; lv++) {
      expect(await clear(ids[U], lv) === true, `工程 ${lv} の記録`);
      await p.goto(HOME);
      const fx = p.getByTestId("dsc-clear-fx");
      expect(await fx.count() === 1 && (await fx.getAttribute("data-to")) === String(lv), `演出 ${lv}`);
      if (lv === 1) {
        await p.waitForFunction(() => document.querySelector('[data-testid="dsc-clear-fx"]')?.getAttribute("data-phase") === "1");
        await shot(p, "fx-clear-01-transition");
        await p.getByTestId("dsc-fx-next").waitFor({ timeout: 5000 });
        await shot(p, "fx-clear-01-next");
        expect((await p.getByTestId("dsc-fx-next").getAttribute("href")).endsWith("/quest/2"), "NEXT QUEST の遷移先");
      }
      await waitFxGone(p);
      const s = await imgState(p);
      expect(s.level === String(lv) && s.failed === "0" && s.nw > 0 && s.filled === lv && s.maxNo === lv && s.pct.includes(`${lv * 10}%`), `段階 ${lv} の本 ${JSON.stringify(s)}`);
      expect((await p.getByTestId("dsc-percent").getAttribute("data-percent")) === String(lv * 10), "進捗率");
      expect((await p.getByTestId("dsc-cta").innerText()).includes("続きから再開"), "再開ボタン");
      expect(await dbCount(ids[U]) === lv, "サーバーの記録数");
      await shot(p, `home-${String(lv * 10).padStart(3, "0")}`);
      await p.reload();
      expect(await p.getByTestId("dsc-clear-fx").count() === 0, `再読み込みで演出が再表示（${lv}）`);
    }
  });

  await step("Q05 二重加算：同じ工程の再記録・順序飛ばしは進捗を増やさない", async () => {
    expect(await clear(ids[U], 3) === false, "二重記録");
    expect(await dbCount(ids[U]) === 9, "記録数");
    const r = await sql("select private.discovery_record_quest_clear($1, 10::smallint, 'e2e')", [ids[R]]).then(() => "ok", (e) => e.message);
    expect(String(r).includes("DISCOVERY_PREVIOUS_QUEST_INCOMPLETE"), `順序飛ばし ${r}`);
  });

  await step("Q07・Q08 再ログイン・端末同期：別の端末（iPhone）でも同じ進捗。演出は端末を変えても繰り返さない", async () => {
    const c2 = await loginContext(browser, U, DEVICES.iphone);
    const p2 = await c2.newPage();
    await p2.goto(HOME);
    const s = await imgState(p2);
    expect(s.level === "9" && (await p2.getByTestId("dsc-percent").getAttribute("data-percent")) === "90", `同期 ${s.level}`);
    expect(await p2.getByTestId("dsc-clear-fx").count() === 0, "別端末で演出が再表示");
    await shot(p2, "q08-iphone-090");
    await c2.close();
  });

  await step("画像の配信制限：到達済み＋次の 1 段階だけ。未到達の先の段階・100% は 404", async () => {
    const st = async (lv) => (await ctx.request.get(`${HOME}/world/${lv}`)).status();
    expect(await st(9) === 200 && await st(0) === 200, "到達済み");
    expect(await st(10) === 404, "修了前の 100%");
    for (const bad of ["11", "-1", "abc", "01"]) expect((await ctx.request.get(`${HOME}/world/${bad}`)).status() === 404, `不正値 ${bad}`);
    const r = await ctx.request.get(`${HOME}/world/5?w=960`);
    expect(r.headers()["content-type"] === "image/webp" && /private/.test(r.headers()["cache-control"]), "形式・キャッシュ");
    const c3 = await loginContext(browser, R, DEVICES.pc);
    const s3 = async (lv) => (await c3.request.get(`${HOME}/world/${lv}`)).status();
    expect(await s3(0) === 200 && await s3(1) === 200 && await s3(2) === 404 && await s3(9) === 404, "未開始の利用者は 0・1 だけ");
    await c3.close();
  });

  await step("Q09 修了判定：10 工程完了でも正式修了前は COMPLETE を出さず 90% の世界＋修了の確認", async () => {
    expect(await clear(ids[U], 10) === true, "工程 10");
    await p.goto(HOME);
    await waitFxGone(p);
    const s = await imgState(p);
    expect(s.level === "9" && s.filled === 9 && s.maxNo === 9, `修了前の段階 ${JSON.stringify(s)}`);
    const status = await p.getByTestId("dsc-percent").innerText();
    expect(!status.includes("COMPLETE") && status.includes("修了の確認待ち"), `状態表示 ${status}`);
    expect(await p.getByTestId("dsc-complete-fx").count() === 0, "修了前に 100% 演出");
    expect(await p.getByTestId("dsc-to-final").count() === 1, "修了の確認への案内");
    await shot(p, "q09-awaiting-completion");
    // 13 条件が未成立なら修了できない（サーバー判定）
    await p.goto(`${HOME}/quest/10/D23`);
    expect(await p.getByTestId("dsc-complete").count() === 0, "条件未成立で修了ボタン");
    expect((await rpcAs(ids[U], "discovery_complete").then(() => "ok", (e) => e.message)).includes("DISCOVERY_NOT_READY"), "条件未成立で修了できた");
  });

  await step("Q10・Q22 修了演出：本人の修了操作 → 100% COMPLETE 特別演出（約 8 秒・各場面）→ 修了記念カード", async () => {
    await satisfyAll(ids[U]);
    await p.goto(`${HOME}/quest/10/D23`);
    await p.getByTestId("dsc-complete").locator("button").click();
    await p.getByTestId("dsc-complete-fx").waitFor({ timeout: 15000 });
    const t0 = Date.now();
    for (const ph of ["1", "2", "3", "4"]) {
      await p.waitForFunction((v) => document.querySelector('[data-testid="dsc-complete-fx"]')?.getAttribute("data-phase") === v, ph, { timeout: 6000 });
      await shot(p, `fx-complete-phase${ph}`);
    }
    await p.getByTestId("dsc-memorial").waitFor({ timeout: 6000 });
    await p.waitForFunction(() => document.querySelector('[data-testid="dsc-complete-fx"]')?.getAttribute("data-phase") === "5", null, { timeout: 4000 });
    const ms = Date.now() - t0;
    expect(ms > 6500 && ms < 10500, `演出時間 ${ms}ms`);
    expect((await p.getByTestId("dsc-memorial").innerText()).includes("自分の可能性を発見しました。"), "記念カード");
    await shot(p, "fx-complete-memorial");
    const [row] = await sql("select completed_at, completion_seen_at from public.discovery_progress_state where user_id=$1", [ids[U]]);
    expect(row.completed_at && row.completion_seen_at, "修了・閲覧の記録");
    await p.getByTestId("dsc-fx-home").click();
    const s = await imgState(p);
    expect(s.level === "10" && s.filled === 10 && s.nw > 0 && s.pct.includes("100%"), `100% の本 ${JSON.stringify(s)}`);
    expect((await p.getByTestId("dsc-percent").innerText()).includes("COMPLETE"), "COMPLETE 表示");
    await shot(p, "home-100-complete");
  });

  await step("Q11 演出制御：再ログインで自動再生しない・再閲覧ボタンで再生・スキップ可能", async () => {
    await p.reload();
    expect(await p.getByTestId("dsc-complete-fx").count() === 0, "再読み込みで自動再生");
    const c2 = await loginContext(browser, U, DEVICES.pc);
    const p2 = await c2.newPage();
    await p2.goto(HOME);
    expect(await p2.getByTestId("dsc-complete-fx").count() === 0, "再ログインで自動再生");
    await p2.getByTestId("dsc-replay").click();
    await p2.getByTestId("dsc-complete-fx").waitFor();
    await p2.getByTestId("dsc-fx-skip").click();
    expect((await p2.getByTestId("dsc-complete-fx").getAttribute("data-phase")) === "5", "スキップで最終場面");
    await p2.getByTestId("dsc-fx-home").click();
    expect(await p2.getByTestId("dsc-complete-fx").count() === 0, "閉じられない");
    await c2.close();
  });

  await step("Q18・Q22 MY DISCOVERY JOURNEY：到達済みの段階だけ（100% は修了記念として保持）", async () => {
    await p.goto(`${HOME}/journey`);
    const lv = await p.getByTestId("dsc-journey").locator("li").evaluateAll((els) => els.map((e) => e.getAttribute("data-level")));
    expect(lv.join(",") === "10,9,8,7,6,5,4,3,2,1,0", `段階 ${lv}`);
    await shot(p, "q18-journey-complete");
    const c3 = await loginContext(browser, R, DEVICES.pc);
    for (let q = 1; q <= 3; q++) await clear(ids[R], q);
    const p3 = await c3.newPage();
    const req = [];
    p3.on("request", (r) => { if (r.url().includes("/world/")) req.push(r.url()); });
    await p3.goto(`${HOME}/journey`);
    const lv3 = await p3.getByTestId("dsc-journey").locator("li").evaluateAll((els) => els.map((e) => e.getAttribute("data-level")));
    expect(lv3.join(",") === "3,2,1,0", `未到達を予告しない ${lv3}`);
    expect(!(await p3.content()).includes("100%"), "未到達の 100% の記述");
    await p3.waitForTimeout(500);
    expect(req.length === 0, `journey が世界の画像を取得 ${req}`);
    await c3.close();
  });

  await step("Q23 性能：本の写真 1 枚だけを取得（段階ごとの画像を読まない）・表示時間", async () => {
    await rpcAs(ids[R], "discovery_mark_progress_seen"); // 演出（前の段階の画像を使う）を除いて計測する
    const c4 = await loginContext(browser, R, DEVICES.pc);
    const p4 = await c4.newPage();
    const req = [];
    p4.on("requestfinished", async (r) => { if (/\/world\/|\/app02\/book\//.test(r.url())) req.push({ u: new URL(r.url()).pathname, t: r.timing().responseEnd }); });
    const t0 = Date.now();
    await p4.goto(HOME);
    await waitFxGone(p4);
    await imgState(p4);
    const loadMs = Date.now() - t0;
    await p4.waitForTimeout(2000);
    const got = [...new Set(req.map((r) => r.u))];
    expect(got.length === 1 && BOOK.test(got[0]), `取得した画像 ${got}`);
    const max = Math.max(...req.map((r) => r.t));
    console.log(`      HOME 表示〜本の読込 ${loadMs}ms／画像応答 最大 ${Math.round(max)}ms（ローカル）`);
    expect(loadMs < 5000, `表示 ${loadMs}ms`);
    await c4.close();
  });

  await step("Q17 エラー対応：本の写真の取得に失敗しても区画・進捗率は文字で表示され、別の段階を出さない", async () => {
    const c5 = await loginContext(browser, R, DEVICES.iphone);
    await c5.route("**/app02/book/**", (r) => r.fulfill({ status: 500, body: "" }));
    const p5 = await c5.newPage();
    await p5.goto(HOME);
    await waitFxGone(p5);
    const s = await imgState(p5);
    expect(s.nw === 0 && s.level === "3" && s.filled === 3 && s.pct.includes("30%"), `写真なしの表示 ${JSON.stringify(s)}`);
    expect((await p5.getByTestId("dsc-percent").innerText()).includes("3"), "工程数の文字表示");
    expect(await p5.getByTestId("dsc-cta").isVisible(), "再開ボタン");
    await shot(p5, "q17-image-error-iphone");
    await c5.close();
  });

  await step("視差効果を減らす設定：演出は動きを省いて最後の画面だけを表示（操作は可能）", async () => {
    await clear(ids[R], 4);
    const c6 = await loginContext(browser, R, { ...DEVICES.pc, reducedMotion: "reduce" });
    const p6 = await c6.newPage();
    await p6.goto(HOME);
    const fx = p6.getByTestId("dsc-clear-fx");
    await fx.waitFor();
    await p6.waitForTimeout(100);
    expect((await fx.getAttribute("data-phase")) === "3", `phase ${await fx.getAttribute("data-phase")}`);
    await p6.getByTestId("dsc-fx-home").click();
    await c6.close();
  });

  await step("Q15 レスポンシブ：PC・iPad 横/縦・iPhone・320px で横はみ出しなし、本の写真の引き伸ばしなし、主ボタンが初期表示内", async () => {
    for (const [name, dev] of Object.entries(DEVICES)) {
      const c = await loginContext(browser, R, dev);
      const pg = await c.newPage();
      for (const u of ["", "/journey", "/quest/5", "/quest/9"]) {
        await pg.goto(`${HOME}${u}`);
        await waitFxGone(pg);
        expect(await noOverflow(pg), `${name}${u} 横はみ出し`);
      }
      await pg.goto(HOME);
      const s = await imgState(pg);
      expect(s.stretch < 0.02 && s.right <= s.vw + 1 && s.nw > 0, `${name} 本 ${JSON.stringify(s)}`);
      const cta = await pg.getByTestId("dsc-cta").boundingBox();
      if (name !== "iphone-se-320") expect(cta && cta.y + cta.height <= dev.viewport.height, `${name} CTA 位置 ${cta?.y}`);
      await shot(pg, `q15-home-${name}`);
      await c.close();
    }
  });

  await step("クエスト入口：未開放の工程は開かない（前の工程の完了が必要）", async () => {
    const c = await loginContext(browser, R, DEVICES.pc);
    const pg = await c.newPage();
    await pg.goto(`${HOME}/quest/9`);
    expect((await pg.getByTestId("dsc-quest").getAttribute("data-locked")) === "1", "工程 9 が開いている");
    await pg.goto(`${HOME}/quest/5`);
    expect((await pg.getByTestId("dsc-quest").getAttribute("data-locked")) === "0", "工程 5 が開かない");
    expect((await pg.goto(`${HOME}/quest/11`)).status() === 404, "範囲外");
    await c.close();
  });

  await step("権限の取り消し：直後から HOME・画像とも拒否、記録は保持", async () => {
    await rpcAs(ids[SA], "admin_set_entitlement", [ids[R], "APP02_DISCOVERY", false, "e2e"], "aal2");
    const c = await loginContext(browser, R, DEVICES.pc);
    const pg = await c.newPage();
    expect((await pg.goto(HOME)).status() === 403, "取り消し後の HOME");
    expect((await c.request.get(`${HOME}/world/0`)).status() === 404, "取り消し後の画像");
    expect(await dbCount(ids[R]) === 4, "記録の保持");
    await c.close();
  });

  await step("Q21 データ保全：既存アプリ（APP00〜APP03・自己価値）のデータに変化なし", async () => {
    const after = await others();
    const changed = Object.keys(before).filter((k) => before[k] !== after[k]);
    expect(changed.length === 0, `変化した表 ${changed}`);
    expect(Object.keys(before).length > 5, "比較対象の表");
  });

  await ctx?.close();
  await browser.close();
  await db.end();
  const { failed } = summary();
  process.exit(failed.length ? 1 : 0);
})();
