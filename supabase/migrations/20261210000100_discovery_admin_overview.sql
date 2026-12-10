-- APP02 EXPANSION（DISCOVERY）｜管理者の詳細進捗・メンター週次報告（Ver.5.3 §14）
--  * 管理者（MFA 済み・担当範囲内の利用者のみ）に、工程・能力別の「状態」だけを返す。
--    回答本文・願望・BOOK の中身は返さない（CLAUDE.md 規則 4：管理者に個人データ本文を見せない）。
--  * 前週比は完了記録の日時（discovery_quest_clears.cleared_at）から算出する（スナップショット不要）。期間は日本時間。
--  * 読み取りのみ。既存の表・関数は変更しない（追加のみ）。

create or replace function public.admin_discovery_overview(p_week_start date) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_admin();
  v_from timestamptz;
  v_to timestamptz;
begin
  if p_week_start is null or p_week_start < date '2020-01-01' or p_week_start > (now() at time zone 'Asia/Tokyo')::date + 7 then
    perform private.fail('INVALID_REQUEST');
  end if;
  v_from := (p_week_start::timestamp) at time zone 'Asia/Tokyo';
  v_to := v_from + interval '7 days';
  perform private.audit('discovery.admin_overview', 'app', 'APP02_DISCOVERY', null, 'APP02_DISCOVERY', null,
    jsonb_build_object('week_start', p_week_start));
  return jsonb_build_object(
    'week_start', p_week_start,
    'timezone', 'Asia/Tokyo',
    'users', coalesce((
      select jsonb_agg(jsonb_build_object(
        'user_id', p.id,
        'email', p.email,
        'display_name', p.display_name,
        'granted_at', e.granted_at,
        'mentors', coalesce((
          select jsonb_agg(coalesce(nullif(mp.display_name, ''), mp.email) order by mp.email)
          from public.mentor_assignments m join public.profiles mp on mp.id = m.mentor_id
          where m.user_id = p.id and m.active_to is null), '[]'::jsonb),
        'quests', coalesce((
          select jsonb_agg(jsonb_build_object('quest_no', c.quest_no, 'cleared_at', c.cleared_at) order by c.quest_no)
          from public.discovery_quest_clears c where c.user_id = p.id), '[]'::jsonb),
        'completed_count', (select count(*) from public.discovery_quest_clears c where c.user_id = p.id),
        'cleared_this_week', (select count(*) from public.discovery_quest_clears c where c.user_id = p.id and c.cleared_at >= v_from and c.cleared_at < v_to),
        'cleared_before_week', (select count(*) from public.discovery_quest_clears c where c.user_id = p.id and c.cleared_at < v_from),
        'completed_at', s.completed_at,
        'last_activity', greatest(
          (select max(a.updated_at) from public.discovery_answers a where a.user_id = p.id),
          (select max(c.cleared_at) from public.discovery_quest_clears c where c.user_id = p.id)),
        'answered', (select count(*) from public.discovery_answers a where a.user_id = p.id and a.status = 'answered'),
        'hold', (select count(*) from public.discovery_answers a where a.user_id = p.id and a.status = 'hold'),
        -- 7 能力別：教材の確認（工程 02）と未来比較の確認（工程 03）は別のフラグ。本文は返さない
        'abilities', (
          select jsonb_agg(jsonb_build_object(
            'no', n,
            'lesson', exists (select 1 from public.discovery_answers a where a.user_id = p.id and a.item_key = 'a' || n || '.lesson'),
            'future', exists (select 1 from public.discovery_answers a where a.user_id = p.id and a.item_key = 'a' || n || '.future')) order by n)
          from generate_series(1, 7) n),
        'book', (
          select jsonb_build_object('versions', count(*), 'confirmed', count(*) filter (where b.confirmed_at is not null), 'last_generated_at', max(b.generated_at))
          from public.discovery_books b where b.user_id = p.id)
      ) order by p.email)
      from public.profiles p
      join public.app_entitlements e on e.user_id = p.id and e.app_code = 'APP02_DISCOVERY' and e.status = 'active'
      left join public.discovery_progress_state s on s.user_id = p.id
      where p.status = 'active' and private.can_manage_user(p.id, v_uid)
    ), '[]'::jsonb)
  );
end $$;

revoke execute on function public.admin_discovery_overview(date) from public, anon;
grant execute on function public.admin_discovery_overview(date) to authenticated;
