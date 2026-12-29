-- pgTAP — Conversas + IA: reserva do LOTE do extrator (claim_status_extraction_batch / finish_status_extraction_batch).
--
-- Prova: só o processamento interno (service_role); tabela sem acesso direto e sem coluna de texto; o mesmo lote é
-- reservado uma vez; lote igual ou mais antigo que um reservado não reserva (same_batch / newer_batch); mensagem nova
-- abre nova reserva; estados do fim (answered/invalid_output → completed, call_failed → uncertain, not_sent →
-- released) só a partir de claimed; só o lote liberado pode ser reservado de novo; outro escritório, mensagem de outra
-- conversa e pedidos malformados são recusados; contato anonimizado não grava nada. A disputa ao mesmo tempo está em
-- scripts/extrator-lote-concurrency-check.sh.
--
-- Fixtures do seed: ana=owner no Escritório Um; bruno=owner no Escritório Dois. Dados sintéticos.

begin;
select plan(40);

\set ana    '20000000-0000-0000-0000-000000000001'
\set bruno  '20000000-0000-0000-0000-000000000002'
\set ws_um   '10000000-0000-0000-0000-000000000001'
\set ws_dois '10000000-0000-0000-0000-000000000002'
\set ref     'simulado.modelo:extrator-v4'

create function pg_temp.login(p_user uuid) returns void language sql as $f$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true)
$f$;
create function pg_temp.n(p_sql text) returns bigint language plpgsql security definer as $f$
declare v bigint;
begin
  execute p_sql into v;
  return v;
end;
$f$;

-- Mensagem sintética do cliente, com horário relativo (a ordem do lote é created_at, id).
create function pg_temp.m(p_conv uuid, p_minutes_ago int) returns uuid language plpgsql security definer as $f$
declare c public.conversations; v uuid; v_pm text := 'pm-66-' || gen_random_uuid();
begin
  select * into c from public.conversations where id = p_conv;
  insert into public.messages (workspace_id, conversation_id, channel_id, direction, status, origin, sender_classification,
    content_kind, body_text, provider, provider_message_id, created_at)
  values (c.workspace_id, c.id, c.channel_id, 'inbound', 'delivered', 'inbound', 'external', 'text', 'Mensagem fictícia do cliente',
    'ycloud', v_pm, clock_timestamp() - make_interval(mins => p_minutes_ago))
  returning id into v;
  return v;
end;
$f$;

create function pg_temp.conv(p_ws uuid, p_canal uuid, p_phone text, p_contact uuid) returns uuid language plpgsql security definer as $f$
declare v_ident uuid; v uuid;
begin
  insert into public.whatsapp_identities (workspace_id, channel_id, provider, environment, phone_e164)
    values (p_ws, p_canal, 'ycloud', 'preview', p_phone) returning id into v_ident;
  insert into public.conversations (workspace_id, channel_id, identity_id, contact_id)
    values (p_ws, p_canal, v_ident, p_contact) returning id into v;
  return v;
end;
$f$;

-- Chamadas como o processamento interno: o jsonb ou {"erro": mensagem}.
create function pg_temp.claim(p_ws uuid, p_conv uuid, p_msg uuid, p_count int default 3, p_ref text default 'simulado.modelo:extrator-v4')
returns jsonb language plpgsql as $f$
declare v jsonb;
begin
  execute 'set local role service_role';
  select public.claim_status_extraction_batch(p_ws, p_conv, p_msg, p_count, p_ref) into v;
  execute 'reset role';
  return v;
exception when others then
  execute 'reset role';
  return jsonb_build_object('erro', sqlerrm);
end;
$f$;
create function pg_temp.fin(p_ws uuid, p_batch uuid, p_outcome text) returns jsonb language plpgsql as $f$
declare v jsonb;
begin
  execute 'set local role service_role';
  select public.finish_status_extraction_batch(p_ws, p_batch, p_outcome) into v;
  execute 'reset role';
  return v;
exception when others then
  execute 'reset role';
  return jsonb_build_object('erro', sqlerrm);
end;
$f$;
create function pg_temp.as_role(p_role text, p_sql text) returns text language plpgsql as $f$
declare v text;
begin
  execute format('set local role %I', p_role);
  perform pg_temp.login('20000000-0000-0000-0000-000000000001');
  execute p_sql into v;
  execute 'reset role';
  return coalesce(v, 'ok');
exception when others then
  execute 'reset role';
  return 'erro: ' || sqlerrm;
end;
$f$;

set local role authenticated;
select pg_temp.login(:'ana'::uuid);
select (create_contact(:'ws_um'::uuid, 'pf', 'Lia Lote', null, null, null)).id as cl \gset
select (create_contact(:'ws_um'::uuid, 'pf', 'Nina Lote', null, null, null)).id as cn \gset
reset role;

insert into public.whatsapp_channels (workspace_id, label, display_phone_number, created_by, provider, is_simulator, environment, routing_key)
  values (:'ws_um'::uuid, 'Canal lote', '+5541900006600', :'ana'::uuid, 'ycloud', false, 'preview', 'rota-66-um') returning id as canal \gset
insert into public.whatsapp_channels (workspace_id, label, display_phone_number, created_by, provider, is_simulator, environment, routing_key)
  values (:'ws_dois'::uuid, 'Canal lote 2', '+5541900006699', :'bruno'::uuid, 'ycloud', false, 'preview', 'rota-66-dois') returning id as canal2 \gset
select pg_temp.conv(:'ws_um'::uuid, :'canal'::uuid, '+5541999996601', :'cl'::uuid) as kl \gset
select pg_temp.conv(:'ws_um'::uuid, :'canal'::uuid, '+5541999996602', null) as ko \gset
select pg_temp.conv(:'ws_um'::uuid, :'canal'::uuid, '+5541999996603', :'cn'::uuid) as kn \gset
select pg_temp.conv(:'ws_dois'::uuid, :'canal2'::uuid, '+5541999996604', null) as kz \gset
select pg_temp.m(:'kl'::uuid, 50) as m1 \gset
select pg_temp.m(:'kl'::uuid, 40) as m2 \gset
select pg_temp.m(:'kl'::uuid, 30) as m3 \gset
select pg_temp.m(:'kl'::uuid, 20) as m4 \gset
select pg_temp.m(:'kl'::uuid, 10) as m5 \gset
select pg_temp.m(:'ko'::uuid, 10) as mo \gset
select pg_temp.m(:'kn'::uuid, 10) as mn \gset
select pg_temp.m(:'kz'::uuid, 10) as mz \gset

-- 1) Acesso: tabela fechada, funções só do processamento interno.
select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid = 'public.status_extractor_batches'::regclass),
  'status_extractor_batches: RLS ligada e forçada');
select is(pg_temp.n($q$select count(*) from information_schema.role_table_grants
  where table_schema = 'public' and table_name = 'status_extractor_batches' and grantee in ('anon', 'authenticated', 'service_role', 'PUBLIC')$q$), 0::bigint,
  'ninguém tem acesso direto à tabela (nem service_role)');
select alike(pg_temp.as_role('authenticated', format('select public.claim_status_extraction_batch(%L, %L, %L, 1, %L)::text', :'ws_um', :'kl', :'m1', :'ref')),
  'erro: permission denied%', 'usuário logado não reserva lote');
select alike(pg_temp.as_role('anon', format('select public.finish_status_extraction_batch(%L, gen_random_uuid(), %L)::text', :'ws_um', 'answered')),
  'erro: permission denied%', 'anônimo não encerra lote');
select alike(pg_temp.as_role('authenticated', 'select count(*)::text from public.status_extractor_batches'),
  'erro: permission denied%', 'usuário logado não lê a tabela');
select is(
  (select array_agg(column_name::text order by column_name) from information_schema.columns
   where table_schema = 'public' and table_name = 'status_extractor_batches'),
  array['candidate_count', 'claim_count', 'claimed_at', 'conversation_id', 'extractor_ref', 'finished_at', 'id',
        'latest_message_created_at', 'latest_message_id', 'outcome', 'state', 'workspace_id'],
  'só ids, contagens, códigos e horários: nenhuma coluna de texto livre');

-- 2) Reserva: o mesmo lote uma vez; igual ou mais antigo não reserva; mensagem nova reserva.
select pg_temp.claim(:'ws_um'::uuid, :'kl'::uuid, :'m2'::uuid) as r1 \gset
select is((:'r1'::jsonb) ->> 'claimed', 'true', 'primeira reserva do lote (m2)');
select is(pg_temp.claim(:'ws_um'::uuid, :'kl'::uuid, :'m2'::uuid) - 'batch_id',
  '{"claimed": false, "reason": "same_batch", "state": "claimed"}'::jsonb, 'o mesmo lote de novo: same_batch, sem nova reserva');
select is((pg_temp.claim(:'ws_um'::uuid, :'kl'::uuid, :'m2'::uuid) ->> 'batch_id'), (:'r1'::jsonb) ->> 'batch_id', 'aponta a reserva existente');
select is(pg_temp.claim(:'ws_um'::uuid, :'kl'::uuid, :'m1'::uuid) ->> 'reason', 'newer_batch', 'lote mais antigo (reentrega de mensagem absorvida): newer_batch');
select is(pg_temp.n(format('select count(*) from public.status_extractor_batches where conversation_id = %L', :'kl')), 1::bigint, 'uma linha só até aqui');
select is(pg_temp.n(format('select candidate_count * 1000 + claim_count from public.status_extractor_batches where id = %L', (:'r1'::jsonb) ->> 'batch_id')), 3001::bigint,
  'a linha guarda a contagem de candidatas e uma reserva');
select pg_temp.claim(:'ws_um'::uuid, :'kl'::uuid, :'m3'::uuid) as r3 \gset
select is((:'r3'::jsonb) ->> 'claimed', 'true', 'mensagem nova (m3): nova reserva, mesmo com a anterior ainda reservada');

-- 3) Fim: códigos → estados, só a partir de claimed.
select is(pg_temp.fin(:'ws_um'::uuid, ((:'r1'::jsonb) ->> 'batch_id')::uuid, 'answered'), '{"finished": true, "state": "completed"}'::jsonb, 'answered → completed');
select is(pg_temp.fin(:'ws_um'::uuid, ((:'r1'::jsonb) ->> 'batch_id')::uuid, 'not_sent'), '{"finished": false, "state": "completed"}'::jsonb,
  'concluído não volta: not_sent depois de answered não libera');
select is(pg_temp.claim(:'ws_um'::uuid, :'kl'::uuid, :'m2'::uuid) ->> 'reason', 'newer_batch', 'lote concluído e mais antigo que o reservado: sem nova reserva');
select is(pg_temp.fin(:'ws_um'::uuid, ((:'r3'::jsonb) ->> 'batch_id')::uuid, 'call_failed'), '{"finished": true, "state": "uncertain"}'::jsonb,
  'call_failed → uncertain (o provedor pode ter processado)');
select is(pg_temp.claim(:'ws_um'::uuid, :'kl'::uuid, :'m3'::uuid) - 'batch_id', '{"claimed": false, "reason": "same_batch", "state": "uncertain"}'::jsonb,
  'resultado incerto: o mesmo lote não é chamado de novo');
select pg_temp.claim(:'ws_um'::uuid, :'kl'::uuid, :'m4'::uuid) as r4 \gset
select is(pg_temp.fin(:'ws_um'::uuid, ((:'r4'::jsonb) ->> 'batch_id')::uuid, 'invalid_output'), '{"finished": true, "state": "completed"}'::jsonb,
  'invalid_output → completed (a chamada aconteceu)');
select pg_temp.claim(:'ws_um'::uuid, :'kl'::uuid, :'m5'::uuid) as r5 \gset
select is(pg_temp.fin(:'ws_um'::uuid, ((:'r5'::jsonb) ->> 'batch_id')::uuid, 'not_sent'), '{"finished": true, "state": "released"}'::jsonb,
  'not_sent → released (falha antes de o provedor processar)');
select is(pg_temp.claim(:'ws_um'::uuid, :'kl'::uuid, :'m4'::uuid) ->> 'reason', 'same_batch',
  'o lote liberado (m5) não conta como analisado, mas m4 já foi concluído: sem nova reserva para m4');
select is(pg_temp.claim(:'ws_um'::uuid, :'kl'::uuid, :'m5'::uuid) - 'batch_id', '{"claimed": true}'::jsonb, 'o lote liberado pode ser reservado de novo');
select is(pg_temp.n(format('select claim_count from public.status_extractor_batches where id = %L', (:'r5'::jsonb) ->> 'batch_id')), 2::bigint,
  'a mesma linha, agora com duas reservas');
select is(pg_temp.claim(:'ws_um'::uuid, :'kl'::uuid, :'m5'::uuid) ->> 'reason', 'same_batch', 'reservado de novo: a terceira tentativa não reserva');
select is(pg_temp.n(format($q$select count(*) from public.status_extractor_batches where conversation_id = %L$q$, :'kl')), 4::bigint,
  'quatro lotes (m2, m3, m4, m5); m1 nunca foi gravado');

-- 4) Recusas: outro escritório, mensagem de outra conversa, pedidos malformados.
select is(pg_temp.claim(:'ws_dois'::uuid, :'kl'::uuid, :'m5'::uuid), '{"erro": "target_not_found"}'::jsonb, 'conversa de outro escritório: inexistente');
select is(pg_temp.claim(:'ws_um'::uuid, :'kl'::uuid, :'mo'::uuid), '{"erro": "target_not_found"}'::jsonb, 'mensagem de outra conversa: recusada');
select is(pg_temp.claim(:'ws_um'::uuid, :'kl'::uuid, :'mz'::uuid), '{"erro": "target_not_found"}'::jsonb, 'mensagem de outro escritório: recusada');
select is(pg_temp.claim(:'ws_um'::uuid, :'kl'::uuid, :'m5'::uuid, 0), '{"erro": "invalid_request"}'::jsonb, 'lote sem candidata: pedido malformado');
select is(pg_temp.claim(:'ws_um'::uuid, :'kl'::uuid, :'m5'::uuid, 3, 'texto livre com espaço'), '{"erro": "invalid_request"}'::jsonb,
  'referência do extrator fora do formato (nada de texto livre)');
select is(pg_temp.fin(:'ws_um'::uuid, ((:'r5'::jsonb) ->> 'batch_id')::uuid, 'aplicado'), '{"erro": "invalid_request"}'::jsonb, 'código de fim desconhecido: recusado');
select is(pg_temp.fin(:'ws_dois'::uuid, ((:'r5'::jsonb) ->> 'batch_id')::uuid, 'answered'), '{"erro": "target_not_found"}'::jsonb, 'reserva de outro escritório: inexistente');
select throws_ok(
  format($q$insert into public.status_extractor_batches (workspace_id, conversation_id, latest_message_id, latest_message_created_at, candidate_count, extractor_ref, state, outcome)
    values (%L, %L, %L, now(), 1, 'x', 'completed', null)$q$, :'ws_um', :'ko', :'mo'),
  '23514', null, 'forma do estado: concluído sem código e sem horário de fim é recusado');
select throws_ok(
  format($q$insert into public.status_extractor_batches (workspace_id, conversation_id, latest_message_id, latest_message_created_at, candidate_count, extractor_ref, state)
    values (%L, %L, %L, now(), 1, 'x', 'claimed')$q$, :'ws_um', :'kl', :'m3'),
  '23505', null, 'o mesmo lote não tem duas linhas (restrição única, além da trava)');

-- 5) Outra conversa do mesmo escritório é independente.
select is(pg_temp.claim(:'ws_um'::uuid, :'ko'::uuid, :'mo'::uuid) ->> 'claimed', 'true', 'outra conversa: reserva própria, independente');

-- 6) Contato anonimizado: nada novo é gravado; as reservas somem com as mensagens/conversa quando apagadas.
select pg_temp.claim(:'ws_um'::uuid, :'kn'::uuid, :'mn'::uuid) as rn \gset
select is((:'rn'::jsonb) ->> 'claimed', 'true', 'reserva antes da anonimização');
select lives_ok(format('select private.privacy_anonymize_contact(%L, %L)', :'ws_um', :'cn'), 'anonimização roda com reserva de lote');
select ok(pg_temp.claim(:'ws_um'::uuid, :'kn'::uuid, :'mn'::uuid) ->> 'erro' in ('contact_anonymized', 'target_not_found'),
  'depois da anonimização, nenhuma reserva nova');
select is(pg_temp.n(format($q$select count(*) from public.status_extractor_batches b
  where b.conversation_id = %L and not exists (select 1 from public.messages m where m.id = b.latest_message_id)$q$, :'kn')), 0::bigint,
  'nenhuma reserva sobra apontando para mensagem apagada');
delete from public.messages where id = :'m2'::uuid;
select is(pg_temp.n(format('select count(*) from public.status_extractor_batches where latest_message_id = %L', :'m2')), 0::bigint,
  'a reserva some em cascata com a mensagem');

select * from finish();
rollback;
