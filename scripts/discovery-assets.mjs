#!/usr/bin/env node
/**
 * DISCOVERY の進捗画像を非公開ストレージ（discovery-private/progress/）へ登録する。
 * 画像は公開リポジトリに置かない（D-101）。配信は RLS（到達済み＋次の 1 段階、100% は正式修了後）で制御する。
 *
 * 使い方：node scripts/discovery-assets.mjs <画像フォルダ> [--allow-remote]
 *   環境変数：NEXT_PUBLIC_SUPABASE_URL、SUPABASE_SECRET_KEY（またはローカル用 E2E_LOCAL_SECRET_KEY）
 * - 既定ではローカル（127.0.0.1／localhost）だけに登録する。本番・検証環境への登録は責任者の承認後に --allow-remote を付けて実行する。
 * - 秘密鍵は環境変数からのみ読み、表示・保存しない。
 */
import fs from "node:fs";
import path from "node:path";

const [dir, ...flags] = process.argv.slice(2);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const key = process.env.SUPABASE_SECRET_KEY ?? process.env.E2E_LOCAL_SECRET_KEY;
if (!dir || !key) {
  console.error("usage: SUPABASE_SECRET_KEY=... node scripts/discovery-assets.mjs <dir> [--allow-remote]");
  process.exit(2);
}
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url) && !flags.includes("--allow-remote")) {
  console.error("ローカル以外への登録には --allow-remote が必要です（責任者の承認後に実行）");
  process.exit(2);
}
const NAME = /^discovery_progress_(000|010|020|030|040|050|060|070|080|090|100)(-960)?\.webp$/;
const files = fs.readdirSync(dir).filter((f) => NAME.test(f)).sort();
if (files.length !== 22) {
  console.error(`画像が 22 枚（11 段階×2 サイズ）ではありません：${files.length}`);
  process.exit(1);
}
for (const f of files) {
  const body = fs.readFileSync(path.join(dir, f));
  const res = await fetch(`${url}/storage/v1/object/discovery-private/progress/${f}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, apikey: key, "Content-Type": "image/webp", "x-upsert": "true", "Cache-Control": "private, max-age=600" },
    body,
  });
  if (!res.ok) {
    console.error(`${f}: ${res.status}`);
    process.exit(1);
  }
}
console.log(`登録しました：${files.length} 件（discovery-private/progress/）`);
