-- pgTAP — Assistente: limite diário de chamadas ao modelo pago (20261214120000).
--
--   A) Só o servidor: anon, authenticated e PUBLIC não executam a reserva; um MEMBRO do escritório, com
--      sessão, chamando direto é recusado e não gasta a cota; a tabela de contagem é fechada para a API.
--   B) Reserva (como service_role): conta por escritório e dia; no limite, recusa sem passar dele; limite
--      inválido recusa; outro escritório tem a própria conta; o dia seguinte recomeça.
--   C) Pessoa conferida no banco: todo papel que usa o Assistente reserva; quem não é membro ativo daquele
--      escritório é recusado sem deixar rastro.
--
-- As reservas simultâneas no limite são provadas fora do pgTAP, com conexões reais.

begin;
select plan(22);

\set ana    '20000000-0000-0000-0000-000000000001'
\set vitor  '20000000-0000-0000-0000-000000000013'
\set otavio '20000000-0000-0000-0000-000000000014'

create function pg_temp.as_user(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.as_user(uuid) to authenticated;

set local role authenticated;
select pg_temp.as_user(:'otavio');
select (create_workspace_with_owner('Limite A', 'limite-a')).id as ws \gset
select pg_temp.as_user(:'ana');
select (create_workspace_with_owner('Limite B', 'limite-b')).id as ws_b \gset
reset role;

insert into public.memberships (workspace_id, user_id, role, status) values (:'ws'::uuid, :'vitor', 'viewer', 'active');

-- A) Só o servidor
select ok(not has_function_privilege('anon', 'public.assistant_reserve_model_call(uuid, uuid, integer)', 'execute'), 'anon não executa');
select ok(not has_function_privilege('authenticated', 'public.assistant_reserve_model_call(uuid, uuid, integer)', 'execute'), 'authenticated não executa');
select ok(not has_function_privilege('public', 'public.assistant_reserve_model_call(uuid, uuid, integer)', 'execute'), 'PUBLIC não executa');
select ok(has_function_privilege('service_role', 'public.assistant_reserve_model_call(uuid, uuid, integer)', 'execute'), 'service_role executa');
select ok(not has_table_privilege('authenticated', 'public.assistant_model_calls', 'select'), 'tabela de contagem fechada para a API');
select ok(not has_table_privilege('anon', 'public.assistant_model_calls', 'select'), 'tabela de contagem fechada para anon');

set local role authenticated;
select pg_temp.as_user(:'otavio');
select throws_ok(
  format('select public.assistant_reserve_model_call(%L::uuid, %L::uuid, 1000)', :'ws', :'otavio'),
  '42501', null, 'membro (dono) chamando direto, com limite escolhido por ele: recusado'
);
reset role;
select is((select count(*)::int from public.assistant_model_calls where workspace_id = :'ws'::uuid), 0, 'a chamada direta não gastou a cota');

-- B) Reserva até o limite, como o servidor
set local role service_role;
select is(public.assistant_reserve_model_call(:'ws'::uuid, :'otavio'::uuid, 2), true, '1ª reserva cabe');
select is(public.assistant_reserve_model_call(:'ws'::uuid, :'otavio'::uuid, 2), true, '2ª reserva cabe');
select is(public.assistant_reserve_model_call(:'ws'::uuid, :'otavio'::uuid, 2), false, '3ª passa do limite: recusada');
select is(public.assistant_reserve_model_call(:'ws'::uuid, :'otavio'::uuid, 0), false, 'limite zero recusa');
select is(public.assistant_reserve_model_call(:'ws'::uuid, :'otavio'::uuid, null), false, 'limite nulo recusa');
reset role;
select is((select calls from public.assistant_model_calls where workspace_id = :'ws'::uuid), 2, 'a conta não passou do limite');

-- C) Pessoa conferida no banco
set local role service_role;
select is(public.assistant_reserve_model_call(:'ws'::uuid, :'vitor'::uuid, 3), true, 'visualizador (pode consultar) reserva');
select is(public.assistant_reserve_model_call(:'ws_b'::uuid, :'ana'::uuid, 1), true, 'outro escritório: conta própria');
select throws_ok(
  format('select public.assistant_reserve_model_call(%L::uuid, %L::uuid, 10)', :'ws', :'ana'),
  'insufficient_permission', 'quem não é membro daquele escritório é recusado'
);
select throws_ok(
  format('select public.assistant_reserve_model_call(%L::uuid, null, 10)', :'ws'),
  'invalid_arguments', 'sem pessoa: recusado'
);
reset role;

update public.memberships set status = 'suspended' where workspace_id = :'ws'::uuid and user_id = :'vitor'::uuid;
set local role service_role;
select throws_ok(
  format('select public.assistant_reserve_model_call(%L::uuid, %L::uuid, 10)', :'ws', :'vitor'),
  'insufficient_permission', 'membro suspenso é recusado'
);
reset role;

select is((select calls from public.assistant_model_calls where workspace_id = :'ws'::uuid), 3, 'recusas não deixaram rastro na conta');

-- Dia seguinte recomeça (a linha de ontem não conta)
update public.assistant_model_calls set day = day - 1 where workspace_id = :'ws'::uuid;
set local role service_role;
select is(public.assistant_reserve_model_call(:'ws'::uuid, :'otavio'::uuid, 1), true, 'novo dia: reserva de novo');
reset role;
select is((select count(*)::int from public.assistant_model_calls where workspace_id = :'ws'::uuid), 2, 'uma linha por dia');

select * from finish();
rollback;
