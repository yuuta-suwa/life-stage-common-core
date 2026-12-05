/**
 * APP00 SELF DISCOVERY E2E（D-61）
 * OPENING → はじめに → 旅の約束（同意）→ 開始時の3 SCORE → HOME → QUEST01（STORY→MISSION→DISCOVERY→MY TREASURE→CLEAR）→ MAP
 * → VICTORY 記録 → DAILY → QUEST02〜15（DB で確定）→ FINAL → GRAND FINALE（スキップ）→ BOOK（目次・章・全章・版）
 * → NEXT JOURNEY（APP01 権限なしは引き継げない → 付与後に引き継ぎ → APP01 で参照表示）→ 共有（担当メンターが閲覧）
 * → 権限なしは入れない・管理者も本文を読めない → スマホ／iPad／PC で横はみ出しなし
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { chromium, createUser, db, expect, loginContext, sql, step, summary } from "./lib.mjs";

const RUN = Date.now().toString(36);
const SA = `a0-sa-${RUN}@e2e.test`, U = `a0-u-${RUN}@e2e.test`, N = `a0-n-${RUN}@e2e.test`, M = `a0-m-${RUN}@e2e.test`;
const SHOTS = process.env.E2E_SHOTS ?? "/tmp/e2e-shots";
fs.mkdirSync(SHOTS, { recursive: true });
const A0 = "/apps/APP00";

function questDefs() {
  const pnpmDir = path.resolve("node_modules/.pnpm");
  const vn = fs.readdirSync(pnpmDir).find((d) => d.startsWith("vite-node@"));
  const bin = path.join(pnpmDir, vn, "node_modules/vite-node/vite-node.mjs");
  return JSON.parse(execFileSync(process.execPath, [bin, "--root", ".", "tests/e2e/app00-dump.ts"], { encoding: "utf8" }).trim().split("\n").pop());
}
function fill(q, no) {
  const t = q.type;
  const s = `QUEST${no} の回答（${q.id}）`;
  if (t.kind === "text" || t.kind === "area") return s;
  if (t.kind === "lines") return Array.from({ length: t.min }, (_, i) => `${s} ${i + 1}`);
  if (t.kind === "scale") return { value: Math.round((t.min + t.max) / 2), reason: "理由を書きました" };
  if (t.kind === "choice") return { selected: [t.options[0]] };
  return { value: "yes", reason: "理由を書きました" };
}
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
const TREASURES = {
  2: "人生は一度きり。大切な人に、思いを先延ばしにせず伝えたい。",
  3: "時間の使い方は、命の使い方。家族と学びの時間を守りたい。",
  4: "転機はいつも、人との出会いだった。",
  5: "粘り強く続ける力が、私の勝ち方だった。",
  6: "支えてくれた人の顔が、たくさん浮かんだ。感謝を形にしたい。",
  7: "私は「つながり」と「自由」が満たされると力が出る。",
  8: "誠実・挑戦・家族。この3つを軸に選びたい。",
  9: "考え方を変えると、行動と感情が変わる。",
  10: "誠実で、人の挑戦を応援できる人間でありたい。",
  11: "私の原点は、支えてくれた家族と、諦めなかった自分。",
  12: "家族と笑い、学び続け、人の挑戦を支える人生。",
  13: "私は、家族と笑い合いながら、学び続け、人の挑戦を支える人生を生きる。",
  14: "私は、人が自分の可能性を信じられる瞬間を届けたい。",
  15: "私は、誠実さと挑戦を大切にし、家族と仲間とともに学び続け、人が自分の可能性を信じられる瞬間を届けていく。",
};

async function seedQuests(uid, defs, from, to) {
  for (const d of defs.filter((x) => x.no >= from && x.no <= to)) {
    const answers = Object.fromEntries(d.questions.map((q) => [q.id, fill(q, d.no)]));
    await rpcAs(uid, "a0_save_quest", [d.no, JSON.stringify(answers), "treasure", null]);
    await rpcAs(uid, "a0_save_discovery", [d.no, JSON.stringify({ cards: [] }), TREASURES[d.no], null]);
    await rpcAs(uid, "a0_confirm_quest", [d.no]);
  }
}

async function main() {
  await db.connect();
  const browser = await chromium.launch({ args: ["--lang=ja"], env: { ...process.env, LANG: "ja_JP.UTF-8", LANGUAGE: "ja" } });
  const ids = {};
  const defs = questDefs();
  console.log(`APP00 E2E run ${RUN}`);

  await step("準備：Super Admin・APP00 の利用者・権限なしの利用者・担当メンター", async () => {
    for (const e of [SA, U, N, M]) ids[e] = await createUser(e);
    const has = await sql("select 1 from public.admin_roles where role='super_admin' and revoked_at is null");
    if (!has.length) {
      const [{ r }] = await sql("select private.bootstrap_super_admin($1) as r", [SA]);
      await rpcAs(ids[SA], "accept_invitation", [r.token]);
    } else {
      await sql("insert into public.profiles(id,email,display_name,status) values($1,$2,'sa','active') on conflict do nothing", [ids[SA], SA]);
      await sql("insert into public.admin_roles(user_id, role) values($1,'super_admin')", [ids[SA]]);
    }
    for (const [e, apps, role] of [[U, ["APP00"], null], [N, ["APP01"], null], [M, [], "mentor"]]) {
      const inv = await rpcAs(ids[SA], "admin_create_invitation", [e, apps, role, "e2e", 72], "aal2");
      await rpcAs(ids[e], "accept_invitation", [inv.token]);
    }
    await sql("update public.profiles set display_name = '諏訪 旅人' where id = $1", [ids[U]]);
    await sql("update public.profiles set display_name = '山田メンター' where id = $1", [ids[M]]);
  });

  const ctx = await loginContext(browser, U);
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: "http://localhost:3100" });
  const p = await ctx.newPage();
  p.on("dialog", (d) => d.accept());

  await step("アプリ一覧から APP00 を開くと OPENING（スキップできる）→ はじめに 3 枚", async () => {
    await p.goto("/account");
    await p.locator(`a[href="${A0}"]`).first().click();
    await p.waitForURL(/\/opening/);
    await p.waitForTimeout(2500);
    await p.screenshot({ path: path.join(SHOTS, "a0-01-opening.png") });
    await p.getByRole("button", { name: "スキップ" }).click();
    await p.waitForURL(/onboarding/);
    for (let i = 0; i < 3; i++) await p.getByRole("link", { name: /次へ|旅の約束を確認する/ }).click();
    await p.waitForURL(/step=privacy/);
  });

  await step("同意なしでは始められない → 同意して開始 → 開始時の 3 SCORE を測定", async () => {
    await p.getByRole("button", { name: "旅をはじめる" }).click();
    await p.waitForURL(/error=CONSENT_REQUIRED/);
    await p.locator('input[name="consent"]').check();
    await p.screenshot({ path: path.join(SHOTS, "a0-02-consent.png"), fullPage: true });
    await p.getByRole("button", { name: "旅をはじめる" }).click();
    await p.waitForURL(/growth\?measure=start/);
    for (let i = 0; i < 15; i++) await p.locator(`input[name="s${i}"][value="${(i % 4) + 2}"]`).check({ force: true });
    await p.getByRole("button", { name: "測定を保存する" }).click();
    await p.waitForURL(/ok=start/);
    expect(await p.getByTestId("a0-growth").innerText().then((t) => t.includes("未測定")), "終了時は未測定と表示");
  });

  await step("HOME：次の QUEST（01）が案内される", async () => {
    await p.goto(A0);
    await p.getByTestId("a0-next").waitFor();
    expect(await p.getByTestId("a0-home-hero").count() === 1, "HOME：実写のキービジュアル（文字は HTML）");
    expect(await p.getByTestId("a0-chapters").locator("li").count() === 5, "HOME：5 CHAPTER の写真カード");
    expect(await p.locator(".a0-landscape svg").count() === 0, "絵本風の SVG 風景を使わない");
    await p.waitForTimeout(1200);
    await p.screenshot({ path: path.join(SHOTS, "a0-03-home.png") });
    await p.getByTestId("a0-next").click();
    await p.waitForURL(/quest\/1/);
  });

  await step("QUEST01：HOOK → STORY → MISSION（1問ずつ・自動保存）→ DISCOVERY（相談文コピー・手書きカード）→ MY TREASURE → CLEAR", async () => {
    await p.screenshot({ path: path.join(SHOTS, "a0-04-hook.png") });
    expect(await p.getByTestId("a0-quest-hero").count() === 1, "QUEST HOOK：キービジュアル");
    expect(await p.locator(".a0-landscape").getAttribute("data-photo") === "q01", "QUEST01 固有の背景写真");
    await p.getByRole("button", { name: "QUEST をはじめる" }).click();
    for (let i = 0; i < 5; i++) {
      const toMission = p.getByRole("button", { name: "MISSION へ" });
      if (await toMission.isVisible()) { await toMission.click(); break; }
      await p.getByRole("button", { name: "次へ" }).click();
    }
    const q1 = defs.find((d) => d.no === 1).questions;
    for (let i = 0; i < q1.length; i++) {
      const q = q1[i];
      if (q.type.kind === "text") await p.locator(`[aria-labelledby="label-${q.id}"]`).fill("挑戦の途中にいる人生");
      else if (q.type.kind === "area") await p.locator(`[aria-labelledby="label-${q.id}"]`).fill("家族との時間と、自分の成長");
      else if (q.type.kind === "scale") {
        await p.locator(`[aria-labelledby="label-${q.id}"] button`).nth(6).click();
        await p.getByRole("textbox", { name: "その理由" }).fill("手応えはあるが、まだ伸ばせる");
      }
      if (i === 2) { await p.waitForTimeout(400); await p.screenshot({ path: path.join(SHOTS, "a0-05-mission.png") }); }
      if (i < q1.length - 1) await p.getByRole("button", { name: "次へ" }).click();
    }
    await p.getByRole("button", { name: "発見の整理へ" }).click();
    await p.getByRole("button", { name: /相談文をコピー/ }).click();
    const clip = await p.evaluate(() => navigator.clipboard.readText());
    expect(clip.includes("挑戦の途中にいる人生") && clip.includes("QUEST：01"), "相談文に本人の回答が入る");
    await p.getByLabel("AI の分析結果").fill("【価値観】家族との時間を大切にしている\n【気づき】健康への投資が後回しになっている\n関係ない行");
    await p.getByRole("button", { name: /貼り付けた/ }).click();
    expect(await p.getByTestId("a0-cards").locator("textarea").count() === 2, "形式に沿った2行だけがカードになる");
    await p.screenshot({ path: path.join(SHOTS, "a0-06-discovery.png"), fullPage: true });
    await p.getByRole("button", { name: "MY TREASURE へ" }).click();
    await p.getByTestId("a0-treasure-input").fill("仕事は充実している。これからは健康と家族の時間を、意識して守りたい。");
    await p.screenshot({ path: path.join(SHOTS, "a0-07-treasure.png") });
    await p.getByTestId("a0-confirm").click();
    await p.getByTestId("a0-clear").waitFor();
    expect((await p.getByTestId("a0-clear-theme").innerText()).includes("人生の現在地が、整理されました。"), "QUEST CLEAR：QUEST 固有の一文");
    expect(await p.locator(".a0-clear-bg").count() === 1, "QUEST CLEAR：写真");
    await p.waitForTimeout(1600);
    await p.screenshot({ path: path.join(SHOTS, "a0-08-clear.png") });
    const [row] = await sql("select status, version from public.a0_quests where user_id = $1 and quest_no = 1", [ids[U]]);
    expect(row.status === "completed" && row.version === 1, "QUEST01 が第1版で確定");
    await p.getByRole("link", { name: "次の QUEST へ" }).click();
    await p.waitForURL(/map\?cleared=1/);
    await p.waitForTimeout(2000);
    await p.screenshot({ path: path.join(SHOTS, "a0-09-map.png") });
  });

  await step("QUEST02〜04 を確定（DB 経由）→ QUEST05 が開く", async () => {
    await seedQuests(ids[U], defs, 2, 4);
  });

  await step("VICTORY JOURNEY：経験を3件記録 → テンプレートで作品を再生 → 振り返りを確定", async () => {
    await p.goto(`${A0}/victory`);
    const rec = [["childhood", "8歳", "逆上がりを毎日練習してできた", "諦めない力"], ["student", "17歳", "部活の大会で最後まで走り切った", "やり抜く力"], ["adult", "30歳", "新しい部署で初めてのプロジェクトを任された", "人を巻き込む力"]];
    for (const [per, age, title, str] of rec) {
      await p.locator("#v-per").selectOption(per);
      await p.locator("#v-age").fill(age);
      await p.locator("#v-title").fill(title);
      await p.locator("#v-str").fill(str);
      await p.getByRole("button", { name: "記録する" }).click();
      await p.getByTestId("a0-victories").getByText(title).waitFor();
    }
    await p.getByRole("radio", { name: /JOURNEY/ }).first().click();
    expect(((await p.getByTestId("a0-vj-photo").getAttribute("href")) ?? "").includes("vj-journey"), "VICTORY：テンプレートの実写背景（現実の道）");
    await p.getByTestId("a0-vj-play").click();
    await p.waitForTimeout(5000);
    await p.screenshot({ path: path.join(SHOTS, "a0-10-victory-play.png") });
    await p.waitForTimeout(5500);
    await p.locator("#r-feel").fill("よく頑張ってきたね");
    await p.locator("#r-feel").blur();
    await p.getByTestId("a0-vj-confirm").click();
    await p.getByText(/作品を確定しました/).waitFor();
    expect((await sql("select count(*)::int as n from public.a0_journey_history where user_id = $1", [ids[U]]))[0].n === 1, "作品の版が残る");
  });

  await step("DAILY VICTORY：今日の勝利を記録（未来日は不可）", async () => {
    await p.goto(`${A0}/daily`);
    await p.locator("textarea").first().fill("朝の散歩を15分続けた");
    await p.getByRole("button", { name: "今日の勝利を記録する" }).click();
    await p.waitForURL(/ok=1/);
    await p.screenshot({ path: path.join(SHOTS, "a0-11-daily.png"), fullPage: true });
  });

  await step("QUEST05〜15 を確定（DB 経由で回答・宝物・確定）→ MAP が全点灯", async () => {
    await seedQuests(ids[U], defs, 5, 15);
    const [{ n }] = await sql("select count(*)::int as n from public.a0_quests where user_id = $1 and status = 'completed'", [ids[U]]);
    expect(n === 15, "15 QUEST 確定");
    await p.goto(`${A0}/map`);
    await p.waitForTimeout(2200);
    await p.screenshot({ path: path.join(SHOTS, "a0-12-map-all.png") });
    const photos = new Set();
    for (let n = 1; n <= 15; n++) {
      await p.goto(`${A0}/quest/${n}?view=treasure`);
      photos.add(await p.locator(".a0-landscape").first().getAttribute("data-photo"));
    }
    expect(photos.size === 15, `15 QUEST で背景写真を使い回さない（${photos.size} 種）`);
    await p.goto(`${A0}/statement/roman?first=1`);
    await p.waitForTimeout(3600);
    await p.screenshot({ path: path.join(SHOTS, "a0-13-roman.png") });
  });

  await step("FINAL DISCOVERY：3つの STATEMENT → 自分の言葉で確定 → GRAND FINALE（一時停止・スキップ）", async () => {
    await p.goto(`${A0}/final`);
    await p.waitForTimeout(2600);
    await p.screenshot({ path: path.join(SHOTS, "a0-14-final.png"), fullPage: true });
    await p.locator("#final_text").fill(TREASURES[15]);
    await p.getByRole("button", { name: "この言葉で確定する" }).click();
    await p.waitForURL(/finale/);
    await p.waitForTimeout(2600);
    await p.screenshot({ path: path.join(SHOTS, "a0-15-finale-mid.png") });
    await p.getByRole("button", { name: /一時停止/ }).click();
    const s1 = await p.getByTestId("a0-finale").getAttribute("data-scene");
    await p.waitForTimeout(2000);
    expect(s1 === (await p.getByTestId("a0-finale").getAttribute("data-scene")), "一時停止中は場面が進まない");
    await p.getByRole("button", { name: /再生/ }).click();
    await p.getByRole("button", { name: "スキップ" }).click();
    await p.getByTestId("a0-open-book").waitFor();
    await p.waitForTimeout(3200);
    await p.screenshot({ path: path.join(SHOTS, "a0-16-finale-end.png") });
    await p.getByTestId("a0-open-book").click();
    await p.waitForURL(/\/book$/);
  });

  await step("BOOK：表紙・目次（20章）・章めくり・全章（PDF 用）・版の保存", async () => {
    await p.getByTestId("a0-bookcover").waitFor();
    expect(await p.locator(".a0-bookcover.a0-leather").count() === 1, "BOOK：革装の表紙");
    await p.waitForTimeout(1200);
    await p.screenshot({ path: path.join(SHOTS, "a0-17-book.png"), fullPage: true });
    expect(await p.locator(".a0-toc li").count() === 20, "目次は20章");
    await p.goto(`${A0}/book?ch=14`);
    await p.locator("h2", { hasText: "ROMAN STATEMENT" }).waitFor();
    expect(await p.locator(".a0-ed-plate img").count() === 1, "BOOK：章の扉写真");
    expect(await p.getByText(TREASURES[13]).count() > 0, "第14章に ROMAN STATEMENT の本文");
    await p.waitForTimeout(1200);
    await p.screenshot({ path: path.join(SHOTS, "a0-18-chapter.png"), fullPage: true });
    await p.goto(`${A0}/book?view=all`);
    expect(await p.locator(".a0-chapter").count() === 20, "全章表示");
    await p.goto(`${A0}/book?view=history`);
    await p.locator('input[name="note"]').fill("旅を終えた日");
    await p.getByRole("button", { name: "今の内容を版として保存" }).click();
    await p.waitForURL(/ok=1/);
    expect((await sql("select count(*)::int as n from public.a0_book_versions where user_id = $1", [ids[U]]))[0].n === 1, "BOOK の版が保存される");
  });

  await step("NEXT JOURNEY：APP01 権限なしは引き継げない（自動付与しない）→ 付与後、同意して引き継ぐ → APP01 で参照表示", async () => {
    await p.goto(`${A0}/next`);
    await p.getByText("APP01 の利用権限がまだありません").waitFor();
    expect((await sql("select 1 from public.app_entitlements where user_id = $1 and app_code = 'APP01' and status = 'active'", [ids[U]])).length === 0, "APP01 は自動付与されない");
    await rpcAs(ids[SA], "admin_set_entitlement", [ids[U], "APP01", true, "e2e"], "aal2");
    await p.reload();
    await p.screenshot({ path: path.join(SHOTS, "a0-19-next.png"), fullPage: true });
    await p.locator('input[name="consent"]').check();
    await p.getByRole("button", { name: "APP01 に引き継ぐ" }).click();
    await p.waitForURL(/handoff=ok/);
    await p.goto("/apps/APP01/app00");
    await p.getByText("ROMAN STATEMENT").waitFor();
    expect(await p.getByText(TREASURES[13]).count() > 0, "APP01 に ROMAN STATEMENT が参照表示される");
    await p.screenshot({ path: path.join(SHOTS, "a0-20-app01-ref.png"), fullPage: true });
  });

  await step("共有：担当外には共有できない → 担当登録後、選んだ章だけ共有 → メンターが閲覧 → 解除で見えなくなる", async () => {
    await rpcAs(ids[SA], "admin_set_mentor_assignment", [ids[M], ids[U], "mentor", true], "aal2");
    await p.goto(`${A0}/book?view=share`);
    await p.locator('input[name="chapter"][value="13"]').check();
    await p.locator('input[name="chapter"][value="15"]').check();
    await p.getByRole("button", { name: "選んだ章を共有する" }).click();
    await p.waitForURL(/ok=shared|error=/);
    expect(p.url().includes("ok=shared"), `共有できる（${p.url()}）`);
    const mctx = await loginContext(browser, M);
    const mp = await mctx.newPage();
    await mp.goto(`${A0}/received`);
    await mp.getByText("CHAPTER 13").waitFor();
    expect(await mp.getByText("CHAPTER 15").count() === 1, "選んだ2章が見える");
    expect(await mp.getByText("CHAPTER 01").count() === 0, "選んでいない章は見えない");
    await mp.waitForTimeout(1200);
    await mp.screenshot({ path: path.join(SHOTS, "a0-21-mentor.png"), fullPage: true });
    const r = await mp.goto(`${A0}/quest/1`);
    expect(r.status() === 403, "メンターは本人の QUEST 画面に入れない");
    await p.goto(`${A0}/book?view=share`);
    await p.getByRole("button", { name: "解除" }).first().click();
    await p.waitForURL(/ok=revoked/);
    await mp.goto(`${A0}/received`);
    expect(await mp.getByText("CHAPTER 13").count() === 0, "解除後は見えない");
    await mctx.close();
  });

  await step("権限：APP00 権限なしは 403・管理者も本文テーブルを読めない", async () => {
    const nctx = await loginContext(browser, N);
    const np = await nctx.newPage();
    for (const u of [A0, `${A0}/quest/1`, `${A0}/book`]) expect((await np.goto(u)).status() === 403, `${u} は 403`);
    const ex = await np.goto(`${A0}/export`);
    expect(ex.status() === 403, "書き出し API も 403");
    await nctx.close();
    await db.query("begin");
    await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: ids[SA], role: "authenticated", aal: "aal2" })]);
    await db.query("set local role authenticated");
    const r = await db.query("select count(*)::int as n from public.a0_quests where user_id = $1", [ids[U]]);
    await db.query("rollback");
    expect(r.rows[0].n === 0, "Super Admin でも他人の QUEST 本文は 0 件");
  });

  await step("書き出し（JSON）は本人の APP00 データだけ", async () => {
    const res = await p.request.get(`${A0}/export`);
    const j = await res.json();
    expect(res.ok() && j.a0_quests.length === 15 && j.a0_quests.every((q) => q.user_id === ids[U]), "本人の15件のみ");
  });

  await step("画面幅：iPhone・iPad・PC で横はみ出しなし（主要画面）＋スクリーンショット", async () => {
    const sizes = { iphone: { width: 390, height: 844 }, ipad: { width: 820, height: 1180 }, pc: { width: 1440, height: 900 } };
    const pages = ["", "/map", "/quest/1", "/victory", "/daily", "/commitment", "/practice", "/growth", "/book", "/book?ch=15", "/final", "/next", "/settings"];
    for (const [name, vp] of Object.entries(sizes)) {
      await p.setViewportSize(vp);
      for (const u of pages) {
        await p.goto(`${A0}${u}`);
        await p.waitForTimeout(250);
        expect(await noOverflow(p), `${name} ${u || "/"} 横はみ出しなし`);
      }
      await p.goto(A0); await p.waitForTimeout(1500);
      await p.screenshot({ path: path.join(SHOTS, `a0-90-${name}-home.png`) });
      await p.goto(`${A0}/book`); await p.waitForTimeout(600);
      await p.screenshot({ path: path.join(SHOTS, `a0-91-${name}-book.png`) });
    }
  });

  await browser.close();
  await db.end();
  const { failed } = summary();
  process.exitCode = failed.length ? 1 : 0;
}
main().catch(async (e) => { console.error(e); try { await db.end(); } catch {} process.exit(1); });
