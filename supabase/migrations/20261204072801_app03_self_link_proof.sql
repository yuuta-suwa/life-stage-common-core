-- Active APP03 users can prove their own identity, never another user's identity.
-- The hash of the machine token is a signing key, not a value returned to clients.
create or replace function public.issue_app03_link_proof(p_state text, p_token_hint text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_active_user();
  v_key bytea;
  v_client uuid;
  v_count integer;
  v_payload text;
begin
  if not private.has_app_access('APP03', v_uid) then perform private.fail('APP_ACCESS_DENIED'); end if;
  if p_state is null or length(p_state) not between 40 and 512 or p_state !~ '^[A-Za-z0-9_.-]+$'
     or p_token_hint is null or p_token_hint !~ '^[A-Za-z0-9_-]{4}$' then
    perform private.fail('INVALID_REQUEST');
  end if;
  select count(*) into v_count from public.integration_clients
    where client_code = 'APP03' and revoked_at is null and token_hint = p_token_hint
      and scopes @> array['app01_life_blueprint','app02_growth_plan']::text[];
  if v_count <> 1 then perform private.fail('INVALID_TOKEN'); end if;
  select id, token_hash into v_client, v_key from public.integration_clients
    where client_code = 'APP03' and revoked_at is null and token_hint = p_token_hint
      and scopes @> array['app01_life_blueprint','app02_growth_plan']::text[];
  select count(*) into v_count from public.audit_logs
    where actor_id = v_uid and action = 'integration.link_proof' and occurred_at > now() - interval '5 minutes';
  if v_count >= 30 then perform private.fail('RATE_LIMITED'); end if;
  v_payload := jsonb_build_object('sub', v_uid::text, 'state', p_state,
    'exp', floor(extract(epoch from now()))::bigint + 300,
    'aud', 'https://app03-make-it-real-work.suwayuuta.chatgpt.site')::text;
  perform private.audit('integration.link_proof', 'integration_client', v_client::text, v_uid, 'APP03');
  return jsonb_build_object('payload', v_payload, 'signature',
    encode(extensions.hmac(convert_to(v_payload, 'UTF8'), v_key, 'sha256'), 'hex'));
end $$;
revoke all on function public.issue_app03_link_proof(text, text) from public, anon, authenticated;
grant execute on function public.issue_app03_link_proof(text, text) to authenticated;
