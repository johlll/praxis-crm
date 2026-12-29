-- pgTAP — situação da sincronização do Google Agenda no cartão de /integracoes
-- (migration 20261209120000). Registros criados aqui mesmo; nada existente é tocado.

begin;
select plan(25);

insert into public.calendar_environment_keys (environment, signing_key) values
  ('production', 'chave-de-producao-de-teste-0123456789ab'),
  ('preview', 'chave-de-preview-de-teste-0123456789abcd');

create function pg_temp.hdr(p_env text)
returns text language sql as $f$
  select json_build_object('x-praxis-env', p_env || '.' || e.x || '.' || private.environment_signature(p_env, e.x, k.signing_key))::text
  from (select extract(epoch from now())::bigint + 600 as x) e,
       (select signing_key from public.calendar_environment_keys where environment = p_env::public.calendar_environment) k
$f$;

-- Cabeçalhos assinados calculados antes (a sessão authenticated não lê as chaves).
select pg_temp.hdr('preview') as h_preview \gset
select pg_temp.hdr('production') as h_production \gset

create function pg_temp.as_user(p_user uuid, p_header text)
returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  perform set_config('request.headers', p_header, true);
end $f$;
grant execute on function pg_temp.as_user(uuid, text) to authenticated;

\set dono '20000000-0000-0000-0000-000000000001'
\set adv  '20000000-0000-0000-0000-000000000002'
\set adv2 '20000000-0000-0000-0000-000000000003'
\set fora '20000000-0000-0000-0000-000000000004'

set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'dono', 'role', 'authenticated')::text, true);
select (create_workspace_with_owner('Teste situação agenda', 'teste-situacao-agenda')).id as ws \gset
select (create_contact(:'ws'::uuid, 'pf', 'Cliente fictício', null, null, null)).id as contact \gset
select create_lead(:'ws'::uuid, (:'contact')::uuid, 'Trabalhista', 'Lead fictício', '{}'::text[], 'media', null) as lead \gset
select create_activity(p_lead_id := (:'lead')::uuid, p_type := 'meeting'::activity_type, p_title := 'Reunião 1',
  p_due_date := (current_date + 3), p_due_time := '10:00'::time) as a1 \gset
select create_activity(p_lead_id := (:'lead')::uuid, p_type := 'meeting'::activity_type, p_title := 'Reunião 2',
  p_due_date := (current_date + 3), p_due_time := '11:00'::time) as a2 \gset
select create_activity(p_lead_id := (:'lead')::uuid, p_type := 'meeting'::activity_type, p_title := 'Reunião 3',
  p_due_date := (current_date + 3), p_due_time := '12:00'::time) as a3 \gset
reset role;

insert into public.memberships (workspace_id, user_id, role, status) values
  (:'ws'::uuid, :'adv', 'lawyer', 'active'),
  (:'ws'::uuid, :'adv2', 'lawyer', 'active');

-- 1) Permissões
select is((select count(*)::int from information_schema.routine_privileges
  where routine_schema = 'public' and routine_name = 'get_calendar_sync_overview' and grantee = 'anon'), 0,
  'anon não executa a leitura');
select ok(has_function_privilege('authenticated', 'public.get_calendar_sync_overview(uuid)', 'execute'),
  'authenticated executa a leitura');
select ok((select prosecdef and provolatile = 's' from pg_proc where proname = 'get_calendar_sync_overview'),
  'security definer e somente leitura (stable)');

-- 2) Sem conexão
set local role authenticated;
select pg_temp.as_user(:'adv'::uuid, :'h_preview');
select is(get_calendar_sync_overview(:'ws'::uuid),
  jsonb_build_object('connectionId', null, 'lastSuccessAt', null, 'failing', false, 'failedAt', null,
    'attentionLinks', 0, 'othersFailing', null),
  'sem conexão: tudo vazio, sem contagem da equipe para advogado');
select throws_ok(format('select get_calendar_sync_overview(%L::uuid)', :'ws'), 'environment_required',
  'sem cabeçalho assinado: recusa') from (select set_config('request.headers', '', true)) s;
select pg_temp.as_user(:'fora'::uuid, :'h_preview');
select throws_ok(format('select get_calendar_sync_overview(%L::uuid)', :'ws'), 'workspace_not_found',
  'quem não é membro: recusa');
reset role;

-- Conexões: adv (preview, agenda escolhida), adv2 (preview), dono (production)
insert into public.calendar_connections (workspace_id, user_id, environment, google_account_email, scopes,
  calendar_id, refresh_token_ciphertext, key_version, status) values
  (:'ws'::uuid, :'adv', 'preview', 'adv@teste.invalid', array['s'], 'agenda-adv', 'x', '1', 'active'),
  (:'ws'::uuid, :'adv2', 'preview', 'adv2@teste.invalid', array['s'], 'agenda-adv2', 'x', '1', 'active'),
  (:'ws'::uuid, :'dono', 'production', 'dono@teste.invalid', array['s'], 'agenda-dono', 'x', '1', 'active');
select id as c_adv from public.calendar_connections where user_id = :'adv'::uuid \gset
select id as c_adv2 from public.calendar_connections where user_id = :'adv2'::uuid \gset
select id as c_dono from public.calendar_connections where user_id = :'dono'::uuid \gset

-- 3) Conectado, nunca sincronizado
set local role authenticated;
select pg_temp.as_user(:'adv'::uuid, :'h_preview');
select is(get_calendar_sync_overview(:'ws'::uuid)->>'connectionId', :'c_adv', 'devolve a própria conexão');
select is(get_calendar_sync_overview(:'ws'::uuid)->'lastSuccessAt', 'null'::jsonb, 'nunca sincronizou: sem data');
select is((get_calendar_sync_overview(:'ws'::uuid)->>'failing')::boolean, false, 'sem estado: não está em falha');
reset role;

-- 4) Sucesso registrado; estado de agenda ANTERIOR com erro não conta
insert into public.calendar_sync_state (workspace_id, connection_id, environment, calendar_id, last_run_at) values
  (:'ws'::uuid, :'c_adv', 'preview', 'agenda-adv', '2026-12-01 10:00+00');
insert into public.calendar_sync_state (workspace_id, connection_id, environment, calendar_id, last_error, last_error_at) values
  (:'ws'::uuid, :'c_adv', 'preview', 'agenda-antiga', 'falhou', now());
set local role authenticated;
select pg_temp.as_user(:'adv'::uuid, :'h_preview');
select is((get_calendar_sync_overview(:'ws'::uuid)->>'lastSuccessAt')::timestamptz, '2026-12-01 10:00+00'::timestamptz,
  'última sincronização = last_run_at da agenda escolhida');
select is((get_calendar_sync_overview(:'ws'::uuid)->>'failing')::boolean, false,
  'erro de uma agenda que não é a escolhida não aparece');
reset role;

-- 5) Falha depois do sucesso
update public.calendar_sync_state set last_error = 'provider_unavailable', last_error_at = '2026-12-02 09:00+00'
where connection_id = :'c_adv'::uuid and calendar_id = 'agenda-adv';
set local role authenticated;
select pg_temp.as_user(:'adv'::uuid, :'h_preview');
select is((get_calendar_sync_overview(:'ws'::uuid)->>'failing')::boolean, true, 'falha registrada: failing');
select is((get_calendar_sync_overview(:'ws'::uuid)->>'failedAt')::timestamptz, '2026-12-02 09:00+00'::timestamptz, 'data da falha');
select ok(get_calendar_sync_overview(:'ws'::uuid)::text not like '%provider_unavailable%', 'o texto do erro não sai');
select ok(get_calendar_sync_overview(:'ws'::uuid)::text not like '%adv@teste%', 'o e-mail não sai');
reset role;

-- 6) Compromissos com atenção (só os da própria conexão e ambiente, com atividade)
insert into public.calendar_event_links (workspace_id, activity_id, connection_id, environment, calendar_id, event_id, status, sync_state) values
  (:'ws'::uuid, :'a1', :'c_adv', 'preview', 'agenda-adv', 'ev1', 'needs_attention', 'pending'),
  (:'ws'::uuid, :'a2', :'c_adv', 'preview', 'agenda-adv', 'ev2', 'linked', 'uncertain'),
  (:'ws'::uuid, :'a3', :'c_adv', 'preview', 'agenda-adv', 'ev3', 'linked', 'in_sync'),
  (:'ws'::uuid, null, :'c_adv', 'preview', 'agenda-adv', 'ev4', 'linked', 'failed'),
  (:'ws'::uuid, null, :'c_adv2', 'preview', 'agenda-adv2', 'ev5', 'needs_attention', 'pending');
set local role authenticated;
select pg_temp.as_user(:'adv'::uuid, :'h_preview');
select is((get_calendar_sync_overview(:'ws'::uuid)->>'attentionLinks')::int, 2,
  'conta needs_attention e envio incerto; ignora em dia, sem atividade e de outra conexão');
select is(get_calendar_sync_overview(:'ws'::uuid)->'othersFailing', 'null'::jsonb, 'advogado não recebe contagem da equipe');
reset role;

-- 7) Owner: contagem das outras conexões com falha, só no próprio ambiente
insert into public.calendar_sync_state (workspace_id, connection_id, environment, calendar_id, last_error, last_error_at) values
  (:'ws'::uuid, :'c_adv2', 'preview', 'agenda-adv2', 'x', now()),
  (:'ws'::uuid, :'c_dono', 'production', 'agenda-dono', 'x', now());
set local role authenticated;
select pg_temp.as_user(:'dono'::uuid, :'h_preview');
select is((get_calendar_sync_overview(:'ws'::uuid)->>'othersFailing')::int, 2, 'owner no preview: 2 outras conexões em falha');
select is(get_calendar_sync_overview(:'ws'::uuid)->'connectionId', 'null'::jsonb,
  'a conexão do owner é de production: não aparece no preview');
select pg_temp.as_user(:'dono'::uuid, :'h_production');
select is((get_calendar_sync_overview(:'ws'::uuid)->>'connectionId'), :'c_dono', 'no production: a própria conexão');
select is((get_calendar_sync_overview(:'ws'::uuid)->>'othersFailing')::int, 0, 'no production: nenhuma outra em falha');
select is((get_calendar_sync_overview(:'ws'::uuid)->>'attentionLinks')::int, 0, 'vínculos do preview não contam no production');
reset role;

-- 8) Sucesso depois apaga a falha (comportamento de finish_calendar_sync refletido)
update public.calendar_sync_state set last_run_at = now(), last_error = null, last_error_at = null
where connection_id = :'c_adv'::uuid and calendar_id = 'agenda-adv';
set local role authenticated;
select pg_temp.as_user(:'adv'::uuid, :'h_preview');
select is((get_calendar_sync_overview(:'ws'::uuid)->>'failing')::boolean, false, 'novo sucesso: sai da falha');
reset role;
set local role authenticated;
select pg_temp.as_user(:'dono'::uuid, :'h_preview');
select is((get_calendar_sync_overview(:'ws'::uuid)->>'othersFailing')::int, 2,
  'equipe: leitura em dia mas envio ao Google falho ainda conta (mesmo critério do cartão pessoal)');
reset role;

-- 9) Conexão desconectada não aparece
update public.calendar_connections set status = 'disconnected', refresh_token_ciphertext = null, access_token_ciphertext = null,
  disconnected_at = now() where id = :'c_adv'::uuid;
set local role authenticated;
select pg_temp.as_user(:'adv'::uuid, :'h_preview');
select is(get_calendar_sync_overview(:'ws'::uuid)->'connectionId', 'null'::jsonb, 'desconectada: sem conexão');
reset role;

select * from finish();
rollback;
