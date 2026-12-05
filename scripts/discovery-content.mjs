#!/usr/bin/env node
/**
 * DISCOVERY の教材パック（非公開の JSON）を DB に登録する。教材本文は公開リポジトリに置かない（D-95・D-100）。
 *
 * 使い方：node scripts/discovery-content.mjs <pack.json> [--activate] [--allow-remote]
 *   環境変数：DISCOVERY_DB_URL（既定：ローカル postgresql://postgres:postgres@127.0.0.1:54322/postgres）
 * - 同じ版番号で内容（sha256）が異なるパックは DB 側で拒否される（CONFLICT）。登録内容は監査ログに残る。
 * - ローカル以外への登録は責任者の承認後に --allow-remote を付けて実行する。接続文字列は表示しない。
 */
import fs from "node:fs";
import pg from "pg";

const [file, ...flags] = process.argv.slice(2);
if (!file) {
  console.error("usage: node scripts/discovery-content.mjs <pack.json> [--activate] [--allow-remote]");
  process.exit(2);
}
const dbUrl = process.env.DISCOVERY_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
if (!/@(127\.0\.0\.1|localhost)[:/]/.test(dbUrl) && !flags.includes("--allow-remote")) {
  console.error("ローカル以外への登録には --allow-remote が必要です（責任者の承認後に実行）");
  process.exit(2);
}
const pack = JSON.parse(fs.readFileSync(file, "utf8"));
if (pack.format !== 1 || !/^[0-9a-f]{64}$/.test(pack.sha256 ?? "")) {
  console.error("教材パックの形式が正しくありません");
  process.exit(1);
}
const db = new pg.Client({ connectionString: dbUrl });
await db.connect();
try {
  const { rows } = await db.query("select private.discovery_import_content($1::jsonb, $2, null) as r", [JSON.stringify(pack), flags.includes("--activate")]);
  console.log(`登録しました：版 ${rows[0].r.version}${rows[0].r.active ? "（有効化）" : "（下書き）"}`);
} finally {
  await db.end();
}
