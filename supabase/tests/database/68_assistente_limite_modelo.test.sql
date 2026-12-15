-- pgTAP — Assistente: limite diário de chamadas ao modelo pago (20261214120000).
--
--   A) Assinatura: sem execução anônima; a tabela de contagem não é acessível pela API.
--   B) Reserva: conta por escritório e dia; no limite, recusa sem passar dele; limite inválido recusa;
--      outro escritório tem a própria conta; o dia seguinte recomeça.
--   C) Permissões: todo papel que usa o Assistente reserva; quem não é membro é recusado sem deixar rastro.
--
-- As reservas simultâneas no limite são provadas fora do pgTAP, com duas conexões.

begin;
select plan(17);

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

-- A) Assinatura e tabela trancada
select ok(not has_function_privilege('anon', 'public.assistant_reserve_model_call(uuid, integer)', 'execute'), 'anon não executa');
select ok(has_function_privilege('authenticated', 'public.assistant_reserve_model_call(uuid, integer)', 'execute'), 'authenticated executa');
select ok(not has_table_privilege('authenticated', 'public.assistant_model_calls', 'select'), 'tabela de contagem fechada para a API');
select ok(not has_table_privilege('anon', 'public.assistant_model_calls', 'select'), 'tabela de contagem fechada para anon');

-- B) Reserva até o limite
set local role authenticated;
select pg_temp.as_user(:'otavio');
select is(assistant_reserve_model_call(:'ws'::uuid, 2), true, '1ª reserva cabe');
select is(assistant_reserve_model_call(:'ws'::uuid, 2), true, '2ª reserva cabe');
select is(assistant_reserve_model_call(:'ws'::uuid, 2), false, '3ª passa do limite: recusada');
select is(assistant_reserve_model_call(:'ws'::uuid, 0), false, 'limite zero recusa');
select is(assistant_reserve_model_call(:'ws'::uuid, null), false, 'limite nulo recusa');
reset role;

select is((select calls from public.assistant_model_calls where workspace_id = :'ws'::uuid), 2, 'a conta não passou do limite');

-- C) Visualizador (pode consultar) reserva; outro escritório tem conta própria; não membro é recusado
set local role authenticated;
select pg_temp.as_user(:'vitor');
select is(assistant_reserve_model_call(:'ws'::uuid, 3), true, 'visualizador reserva (limite maior libera mais uma)');
select pg_temp.as_user(:'ana');
select is(assistant_reserve_model_call(:'ws_b'::uuid, 1), true, 'outro escritório: conta própria');
select throws_ok(format('select assistant_reserve_model_call(%L::uuid, 10)', :'ws'), 'insufficient_permission', 'não membro recusado');
select pg_temp.as_user(null);
reset role;

select is((select calls from public.assistant_model_calls where workspace_id = :'ws'::uuid), 3, 'recusa não deixou rastro na conta');
select is((select calls from public.assistant_model_calls where workspace_id = :'ws_b'::uuid), 1, 'conta do outro escritório separada');

-- Dia seguinte recomeça (a linha de ontem não conta)
update public.assistant_model_calls set day = day - 1 where workspace_id = :'ws'::uuid;
set local role authenticated;
select pg_temp.as_user(:'otavio');
select is(assistant_reserve_model_call(:'ws'::uuid, 1), true, 'novo dia: reserva de novo');
reset role;
select is((select count(*)::int from public.assistant_model_calls where workspace_id = :'ws'::uuid), 2, 'uma linha por dia');

select * from finish();
rollback;
