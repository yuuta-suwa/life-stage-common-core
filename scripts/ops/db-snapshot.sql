-- =====================================================================
-- 本番反映前の DB 内スナップショット（管理作業・Supabase の SQL で実行。migration ではない）
-- 対象：public・private の全テーブル、auth.users／auth.identities／auth.mfa_factors、storage.buckets／storage.objects（メタデータ）
-- 保存先：スキーマ :SNAP（API に公開されないスキーマ。anon・authenticated からは参照不可）
-- 画像などのファイル本体は対象外（今回の反映はファイルを変更しない）。
-- 使い方：下の SNAP 名を置き換えて実行 → 最後の照合で全テーブルの件数・md5 が一致することを確認。
-- =====================================================================
do $$
declare
  snap text := 'backup_20261206_dsc';
  r record; n integer := 0;
begin
  execute format('create schema %I', snap);
  execute format('revoke all on schema %I from public, anon, authenticated', snap);
  for r in
    select table_schema s, table_name t from information_schema.tables
     where table_type = 'BASE TABLE'
       and (table_schema in ('public', 'private')
            or (table_schema = 'auth' and table_name in ('users', 'identities', 'mfa_factors'))
            or (table_schema = 'storage' and table_name in ('buckets', 'objects')))
  loop
    execute format('create table %I.%I as table %I.%I', snap, r.s || '__' || r.t, r.s, r.t);
    execute format('alter table %I.%I enable row level security', snap, r.s || '__' || r.t);
    execute format('revoke all on %I.%I from public, anon, authenticated', snap, r.s || '__' || r.t);
    n := n + 1;
  end loop;
  execute format('create table %I._manifest as select now() as taken_at, %L::int as tables', snap, n);
  execute format('revoke all on %I._manifest from public, anon, authenticated', snap);
end $$;
