-- スナップショットからの表の復元（障害時のみ・責任者の承認後）。:s / :t を対象の表に置き換える。
-- 1 つの transaction で、現在の行を退避 → 削除 → スナップショットの行を戻す。列が増えた表は列名を明示して戻す。
-- 外部キーの参照先から順に戻す（profiles → 各アプリの表）。auth スキーマは原則戻さない（ログイン情報は Supabase の復旧手順で扱う）。
begin;
  set local session_replication_role = replica;   -- 復元中だけトリガー（更新禁止・監査）を止める
  create temp table _cur as select * from public.app01_stage_history;          -- 例：app01_stage_history
  delete from public.app01_stage_history;
  insert into public.app01_stage_history select * from backup_20261206_dsc.public__app01_stage_history;
commit;
