-- =====================================================================
-- APP02 DISCOVERY：非公開の保管庫（教材パック・進捗画像の原本・原典確認資料）（追加のみ）
--  - バケット discovery-archive（非公開）。storage.objects にこのバケット向けのポリシーを作らないため、
--    利用者・匿名・管理者の画面からは一覧・取得・書き込みのいずれもできない（RLS で拒否）。
--  - 出し入れは Supabase の secret key（サーバー側の管理作業）だけで行う。アプリは使わない。
-- ロールバック：中身を退避したうえで delete from storage.buckets where id = 'discovery-archive'（承認後）。
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit)
values ('discovery-archive', 'discovery-archive', false, 52428800)
on conflict (id) do update set public = false;
