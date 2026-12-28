-- pgTAP — WhatsApp em modo de observação (whatsapp_channels.ingest_mode).
--
-- Em observação o canal só LÊ conversas:
--  - a gravação da inbox aceita só eventos de conversa (mensagem recebida
--    fora de grupo, eco e status) que a aplicação marcou como de conversa;
--    o resto é descartado sem guardar nada e só soma um contador;
--  - os efeitos de mensagem recebida e de eco criam conversa e mensagem, e
--    nada comercial: nenhum contato, telefone, identificador, lead,
--    oportunidade ou atividade; conversa nova fica sem vínculo e sem
--    revisão; conversa já vinculada mantém os vínculos;
--  - vale o modo mais restritivo entre o da entrega e o atual do canal;
--  - o envio desliga na troca e não religa em observação: a reserva é
--    recusada e uma reserva feita antes da troca é rejeitada no início.
--
-- Tudo fictício: nenhum telefone, BSUID ou identidade real.

begin;
select plan(84);

\set ana     '20000000-0000-0000-0000-000000000001'
\set bruno   '20000000-0000-0000-0000-000000000002'
\set daniel  '20000000-0000-0000-0000-000000000004'
\set ws_um   '10000000-0000-0000-0000-000000000001'
\set ws_dois '10000000-0000-0000-0000-000000000002'
\set contato  '40000000-0000-0000-0000-000000000001'
\set contato2 '40000000-0000-0000-0000-000000000003'
\set ch_o    '69000000-0000-0000-0000-000000000001'
\set ch_f    '69000000-0000-0000-0000-000000000002'
\set cv_envio '69100000-0000-0000-0000-000000000001'
\set lead_envio '69200000-0000-0000-0000-000000000001'
\set k1 '69300000-0000-0000-0000-000000000001'
\set k2 '69300000-0000-0000-0000-000000000002'
\set inventado '7d1e2f3a-4b5c-4d6e-8f70-819a2b3c4d5e'
\set cifra 'QUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFB'
\set bi9   'CgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgo='
\set ct    'CQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQ=='

insert into public.memberships (workspace_id, user_id, role, status) values
  (:'ws_um'::uuid, :'daniel'::uuid, 'manager', 'active')
on conflict (workspace_id, user_id) do update set role = excluded.role, status = 'active';

insert into public.whatsapp_environment_keys (environment, signing_key) values
  ('production', 'chave-whatsapp-producao-de-teste-0123456789'),
  ('preview', 'chave-whatsapp-preview-de-teste-0123456789ab');

create function pg_temp.hdr(p_env text) returns text language sql as $f$
  select json_build_object(
    'x-praxis-whatsapp-env',
    'v1.' || p_env || '.' || e.x || '.' || private.whatsapp_environment_signature(
      p_env, e.x, (select signing_key from public.whatsapp_environment_keys where environment = p_env::public.whatsapp_environment)
    )
  )::text
  from (select extract(epoch from now())::bigint + 300 as x) e
$f$;

-- Texto de uma consulta, ou 'ERRO:<sqlstate>:<mensagem>'.
create function pg_temp.txt(p_sql text) returns text language plpgsql as $f$
declare
  v text;
begin
  execute p_sql into v;
  return coalesce(v, 'NULL');
exception when others then
  return 'ERRO:' || sqlstate || ':' || sqlerrm;
end
$f$;

select pg_temp.hdr('preview') as h_prev \gset
select set_config('request.headers', :'h_prev', true);

set local role service_role;
select whatsapp_create_simulated_channel(:'ch_o'::uuid, :'ws_um'::uuid, :'ana'::uuid, 'Observado', 'obs-o', '+55 11 0000-0691', :'cifra', '1') is not null as ok \gset
select whatsapp_create_simulated_channel(:'ch_f'::uuid, :'ws_um'::uuid, :'ana'::uuid, 'Completo', 'obs-f', '+55 11 0000-0692', :'cifra', '1') is not null as ok \gset
reset role;

-- Identidade interna ativa nos dois canais: todo remetente é comparável e
-- quem não casa é external (o caso que, no modo completo, vincula e cria).
insert into public.whatsapp_internal_identities (workspace_id, channel_id, environment, provider, label, phone_e164, bsuid_blind_index, bsuid_ciphertext, bsuid_key_version, is_active, created_by) values
  (:'ws_um'::uuid, :'ch_o'::uuid, 'preview', 'simulated', 'Recepção (fictícia)', '+5511900069999', decode(:'bi9', 'base64'), decode(:'ct', 'base64'), '1', true, :'ana'::uuid),
  (:'ws_um'::uuid, :'ch_f'::uuid, 'preview', 'simulated', 'Recepção (fictícia)', '+5511900069999', decode(:'bi9', 'base64'), decode(:'ct', 'base64'), '1', true, :'ana'::uuid);

-- Telefones fictícios de contatos existentes: no modo completo, casariam.
insert into public.contact_phones (workspace_id, contact_id, value_normalized, is_primary) values
  (:'ws_um'::uuid, :'contato'::uuid, '+5511900069002', false),
  (:'ws_um'::uuid, :'contato2'::uuid, '+5511900069004', false);

-- Conversa vinculada, com consentimento, lead e janela aberta (para o envio).
insert into public.contact_consents (workspace_id, contact_id, channel, legal_basis, purpose, purpose_code, granted_at, created_by)
values (:'ws_um'::uuid, :'contato'::uuid, 'whatsapp', 'consentimento', 'Atendimento por WhatsApp', 'whatsapp_atendimento', now() - interval '1 day', :'ana'::uuid);
insert into public.leads (id, workspace_id, contact_id, legal_area, summary, priority, created_by)
values (:'lead_envio'::uuid, :'ws_um'::uuid, :'contato'::uuid, 'Civil', 'Caso de teste do modo observação.', 'media', :'ana'::uuid);
insert into public.conversations (id, workspace_id, channel_id, wa_id, contact_id, lead_id)
values (:'cv_envio'::uuid, :'ws_um'::uuid, :'ch_o'::uuid, '+5511900069010', :'contato'::uuid, :'lead_envio'::uuid);
insert into public.messages (workspace_id, conversation_id, channel_id, direction, origin, sender_classification, content_kind, body_text, provider, provider_message_id, status, created_at)
values (:'ws_um'::uuid, :'cv_envio'::uuid, :'ch_o'::uuid, 'inbound', 'inbound', 'external', 'text', 'Olá', 'simulated', 'obs-in-envio', 'delivered', now() - interval '10 minutes');

-- Gravação na inbox como service_role (cifra fictícia): o jsonb devolvido,
-- ou {"erro": <mensagem>}. p_conv null usa a assinatura antiga (12 args).
create function pg_temp.guarda(p_ch text, p_routing text, p_evt text, p_type text, p_conv boolean,
  p_hash text default 'a', p_omite boolean default false) returns jsonb language plpgsql as $f$
declare
  v jsonb;
begin
  execute 'set local role service_role';
  if p_omite then
    v := public.whatsapp_inbox_store(p_ch::uuid, '10000000-0000-0000-0000-000000000001'::uuid, 'simulated', p_routing, p_evt, p_type,
      repeat(p_hash, 64), '1', 'AAAAAAAAAAAAAAAA', 'Q29ycG8gZmljdGljaW8=', 'AAAAAAAAAAAAAAAAAAAAAA==', 3600);
  else
    v := public.whatsapp_inbox_store(p_ch::uuid, '10000000-0000-0000-0000-000000000001'::uuid, 'simulated', p_routing, p_evt, p_type,
      repeat(p_hash, 64), '1', 'AAAAAAAAAAAAAAAA', 'Q29ycG8gZmljdGljaW8=', 'AAAAAAAAAAAAAAAAAAAAAA==', 3600, p_conv);
  end if;
  execute 'reset role';
  return v;
exception when others then
  return jsonb_build_object('erro', sqlerrm);
end
$f$;

-- Claim de uma entrada: 'id|token'.
create function pg_temp.claim(p_id text) returns text language plpgsql as $f$
declare
  v_token text;
begin
  execute 'set local role service_role';
  v_token := public.whatsapp_inbox_claim(p_id::uuid, 300) ->> 'claim_token';
  execute 'reset role';
  return p_id || '|' || coalesce(v_token, '-');
end
$f$;

-- Efeito de mensagem recebida (sem BSUID).
create function pg_temp.ap(p_entry text, p_pmid text, p_phone text) returns jsonb language plpgsql as $f$
declare
  v jsonb;
begin
  execute 'set local role service_role';
  v := public.whatsapp_effect_inbound_message(split_part(p_entry, '|', 1)::uuid, split_part(p_entry, '|', 2)::uuid,
    p_pmid, 'text', 'Mensagem fictícia', now(), p_phone, null, null, null, 'Nome fictício');
  execute 'reset role';
  return coalesce(v, 'null'::jsonb);
exception when others then
  return jsonb_build_object('erro', sqlerrm);
end
$f$;

-- Efeito do eco (mensagem enviada pelo aparelho do escritório).
create function pg_temp.eco(p_entry text, p_pmid text, p_phone text) returns jsonb language plpgsql as $f$
declare
  v jsonb;
begin
  execute 'set local role service_role';
  v := public.whatsapp_effect_outbound_observed(split_part(p_entry, '|', 1)::uuid, split_part(p_entry, '|', 2)::uuid,
    p_pmid, null, 'text', 'Resposta fictícia', now(), p_phone, null, null, null);
  execute 'reset role';
  return coalesce(v, 'null'::jsonb);
exception when others then
  return jsonb_build_object('erro', sqlerrm);
end
$f$;

-- Efeito de mudança de número (troca de telefone de uma identidade).
create function pg_temp.idc(p_entry text, p_prev text, p_next text) returns jsonb language plpgsql as $f$
declare
  v jsonb;
begin
  execute 'set local role service_role';
  v := public.whatsapp_effect_identity_change(split_part(p_entry, '|', 1)::uuid, split_part(p_entry, '|', 2)::uuid,
    'phone_number', now(), p_prev, null, null, p_next, null, null, null);
  execute 'reset role';
  return coalesce(v, 'null'::jsonb);
exception when others then
  return jsonb_build_object('erro', sqlerrm);
end
$f$;

-- Contagens comerciais (para provar "nada comercial mudou").
create function pg_temp.com() returns text language sql as $f$
  select concat_ws('|',
    (select count(*) from public.contacts), (select count(*) from public.contact_phones),
    (select count(*) from public.contact_identifiers), (select count(*) from public.leads),
    (select count(*) from public.opportunities), (select count(*) from public.activities))
$f$;

create function pg_temp.descartes(p_reason text) returns text language sql as $f$
  select coalesce(sum(discard_count), 0)::text from public.whatsapp_webhook_discards
  where channel_id = '69000000-0000-0000-0000-000000000001'::uuid and reason = p_reason
$f$;

-- Vínculos da conversa de uma resposta do efeito.
create function pg_temp.vinc(p_res jsonb) returns text language sql as $f$
  select concat_ws('|', coalesce(contact_id::text, '-'), coalesce(lead_id::text, '-'), coalesce(opportunity_id::text, '-'), needs_link_review::text)
  from public.conversations where id = (p_res ->> 'conversation_id')::uuid
$f$;

-- ---------------------------------------------------------------------
-- 1) Estrutura e permissões
-- ---------------------------------------------------------------------

select is((select column_default from information_schema.columns where table_schema = 'public' and table_name = 'whatsapp_channels' and column_name = 'ingest_mode'), '''full''::text', 'canal nasce no modo completo');
select is((select column_default from information_schema.columns where table_schema = 'public' and table_name = 'whatsapp_webhook_inbox' and column_name = 'ingest_mode'), '''full''::text', 'entrada da inbox: modo completo por padrão');
select throws_ok(
  format($i$ update public.whatsapp_channels set ingest_mode = 'observation', send_enabled = true where id = %L::uuid $i$, :'ch_f'),
  '23514', null, 'regra da tabela: canal em observação nunca fica com envio ligado'
);
select throws_ok(
  format($i$ update public.whatsapp_channels set ingest_mode = 'leitura' where id = %L::uuid $i$, :'ch_f'),
  '23514', null, 'regra da tabela: só full ou observation'
);
select is(
  (select string_agg(column_name::text, ',' order by column_name) from information_schema.columns
   where table_schema = 'public' and table_name = 'whatsapp_webhook_discards'),
  'channel_id,discard_count,discard_day,environment,last_discarded_at,provider,reason,workspace_id',
  'descartes: só contador, sem nenhum conteúdo do evento'
);
select ok(
  (select relrowsecurity and relforcerowsecurity from pg_class where oid = 'public.whatsapp_webhook_discards'::regclass),
  'descartes: RLS habilitada e forçada'
);
select table_privs_are('public', 'whatsapp_webhook_discards', 'authenticated', array[]::text[], 'descartes: authenticated sem privilégio');
select table_privs_are('public', 'whatsapp_webhook_discards', 'anon', array[]::text[], 'descartes: anon sem privilégio');
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname in ('whatsapp_set_channel_ingest_mode', 'whatsapp_inbox_record_discard')
     and has_function_privilege('service_role', p.oid, 'execute')
     and not has_function_privilege('authenticated', p.oid, 'execute')
     and not has_function_privilege('anon', p.oid, 'execute')
     and not exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0)
     and p.prosecdef and p.proconfig @> array['search_path=""']),
  2,
  'troca de modo e registro de descarte: SECURITY DEFINER, search_path travado, só service_role'
);
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private' and p.proname in ('whatsapp_observation_event_type', 'whatsapp_count_inbox_discard')
     and not has_function_privilege('service_role', p.oid, 'execute')
     and not has_function_privilege('authenticated', p.oid, 'execute')),
  2,
  'auxiliares internos: sem EXECUTE para ninguém'
);
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'whatsapp_inbox_store'),
  1,
  'gravação da inbox: uma assinatura só (a antiga saiu)'
);
select is(
  pg_temp.txt($$select private.whatsapp_channel_safe_row(c) ->> 'ingest_mode' from public.whatsapp_channels c where c.id = '69000000-0000-0000-0000-000000000001'$$),
  'full', 'a projeção segura do canal informa o modo'
);

-- ---------------------------------------------------------------------
-- 2) Antes da troca: envio ligado, reserva feita, evento pendente e uma
--    conversa vinculada pelo modo completo
-- ---------------------------------------------------------------------

set local role service_role;
select whatsapp_enable_channel_send(:'ch_o'::uuid, :'ws_um'::uuid, :'ana'::uuid) ->> 'send_enabled' as en \gset
select whatsapp_reserve_send(:'cv_envio'::uuid, :'ws_um'::uuid, :'ana'::uuid, :'k1'::uuid, 'text', 'Olá', null, null) as r1 \gset
reset role;
select is(:'en'::text, 'true', 'antes da troca: envio ligado no canal');
select is((:'r1'::jsonb) ->> 'outbox_id' is not null, true, 'antes da troca: envio reservado');

-- Evento guardado no modo completo e ainda não processado.
select pg_temp.guarda(:'ch_o', 'obs-o', 'evt-pend-1', 'whatsapp.inbound_message.received', true) ->> 'inbox_id' as pend1 \gset

-- Conversa vinculada pelo modo completo (contato, lead e oportunidade novos).
select pg_temp.ap(pg_temp.claim(pg_temp.guarda(:'ch_o', 'obs-o', 'evt-link-1', 'whatsapp.inbound_message.received', true) ->> 'inbox_id'),
  'pm-link-1', '+5511900069003') as rl1 \gset
select is((:'rl1'::jsonb) ->> 'contact_created', 'true', 'modo completo: remetente novo vira contato, lead e oportunidade');
select pg_temp.vinc(:'rl1'::jsonb) as vinc_antes \gset

-- Troca de número guardada no modo completo, processada depois da troca.
select pg_temp.guarda(:'ch_o', 'obs-o', 'evt-idc-1', 'whatsapp.inbound_message.received', true) ->> 'inbox_id' as idc1 \gset

-- ---------------------------------------------------------------------
-- 3) Troca de modo
-- ---------------------------------------------------------------------

set local role service_role;
select throws_ok(
  format($i$ select whatsapp_set_channel_ingest_mode(%L::uuid, %L::uuid, %L::uuid, 'observation') $i$, :'ch_o', :'ws_um', :'daniel'),
  'P0001', 'insufficient_permission', 'manager não troca o modo'
);
select throws_ok(
  format($i$ select whatsapp_set_channel_ingest_mode(%L::uuid, %L::uuid, %L::uuid, 'observation') $i$, :'ch_o', :'ws_um', :'bruno'),
  'P0001', 'insufficient_permission', 'dono de outro workspace não troca o modo'
);
select throws_ok(
  format($i$ select whatsapp_set_channel_ingest_mode(%L::uuid, %L::uuid, %L::uuid, 'observation') $i$, :'ch_o', :'ws_dois', :'ana'),
  null, null, 'canal de outro workspace: recusado'
);
select throws_ok(
  format($i$ select whatsapp_set_channel_ingest_mode(%L::uuid, %L::uuid, %L::uuid, 'leitura') $i$, :'ch_o', :'ws_um', :'ana'),
  'P0001', 'invalid_ingest_mode', 'modo desconhecido: recusado'
);
select throws_ok(
  format($i$ select whatsapp_set_channel_ingest_mode(%L::uuid, %L::uuid, %L::uuid, null) $i$, :'ch_o', :'ws_um', :'ana'),
  'P0001', 'invalid_ingest_mode', 'modo nulo: recusado'
);
select set_config('request.headers', '{}', true);
select throws_ok(
  format($i$ select whatsapp_set_channel_ingest_mode(%L::uuid, %L::uuid, %L::uuid, 'observation') $i$, :'ch_o', :'ws_um', :'ana'),
  'P0001', 'whatsapp_environment_required', 'sem ambiente assinado: recusado'
);
select set_config('request.headers', :'h_prev', true);
select whatsapp_set_channel_ingest_mode(:'ch_o'::uuid, :'ws_um'::uuid, :'ana'::uuid, 'observation') as troca1 \gset
reset role;

select is((:'troca1'::jsonb) ->> 'ingest_mode', 'observation', 'owner troca para observação');
select is((:'troca1'::jsonb) ->> 'send_enabled', 'false', 'na mesma troca o envio desliga');
select is(
  (select count(*)::int from public.audit_logs
   where action = 'whatsapp.channel.ingest_mode_changed' and resource_id = :'ch_o'::uuid
     and actor_user_id = :'ana'::uuid
     and metadata = jsonb_build_object('environment', 'preview', 'provider', 'simulated', 'from', 'full', 'to', 'observation', 'send_disabled', true)),
  1, 'troca auditada: de, para e envio desligado, sem conteúdo'
);

set local role service_role;
select whatsapp_set_channel_ingest_mode(:'ch_o'::uuid, :'ws_um'::uuid, :'ana'::uuid, 'observation') ->> 'ingest_mode' as troca2 \gset
reset role;
select is(:'troca2'::text, 'observation', 'repetir o mesmo modo não muda nada');
select is(
  (select count(*)::int from public.audit_logs where action = 'whatsapp.channel.ingest_mode_changed' and resource_id = :'ch_o'::uuid),
  1, 'repetir o mesmo modo não gera auditoria'
);

-- ---------------------------------------------------------------------
-- 4) Envio em observação
-- ---------------------------------------------------------------------

set local role service_role;
select throws_ok(
  format($i$ select whatsapp_enable_channel_send(%L::uuid, %L::uuid, %L::uuid) $i$, :'ch_o', :'ws_um', :'ana'),
  'P0001', 'observation_mode', 'em observação o envio não liga'
);
select throws_ok(
  format($i$ select whatsapp_reserve_send(%L::uuid, %L::uuid, %L::uuid, %L::uuid, 'text', 'Olá', null, null) $i$, :'cv_envio', :'ws_um', :'ana', :'k2'),
  'P0001', 'send_disabled', 'em observação nenhuma reserva nova'
);
select whatsapp_outbox_begin(((:'r1'::jsonb) ->> 'outbox_id')::uuid, 60) as b1 \gset
reset role;
select is((:'b1'::jsonb) ->> 'outcome', 'done', 'reserva feita antes da troca: o início não envia');
select is(
  (select state || '|' || coalesce(error_code, '-') from public.whatsapp_outbox where id = ((:'r1'::jsonb) ->> 'outbox_id')::uuid),
  'rejected|send_disabled', 'reserva feita antes da troca: rejeitada por envio desligado'
);
select is(
  (select m.status || '|' || coalesce(m.error_reason, '-') from public.messages m
   join public.whatsapp_outbox o on o.message_id = m.id where o.id = ((:'r1'::jsonb) ->> 'outbox_id')::uuid),
  'failed|send_disabled', 'a mensagem da reserva fica falha, sem chegar ao provedor'
);

-- ---------------------------------------------------------------------
-- 5) Gravação em observação: só eventos de conversa
-- ---------------------------------------------------------------------

select (select count(*) from public.whatsapp_webhook_inbox where channel_id = :'ch_o'::uuid) as inbox_antes \gset

select pg_temp.guarda(:'ch_o', 'obs-o', 'evt-in-1', 'whatsapp.inbound_message.received', true) as g1 \gset
select is((:'g1'::jsonb) ->> 'outcome', 'inserted', 'mensagem recebida marcada como conversa: guardada');
select is(
  (select ingest_mode from public.whatsapp_webhook_inbox where id = ((:'g1'::jsonb) ->> 'inbox_id')::uuid),
  'observation', 'a entrada guarda o modo de quando chegou'
);
select is(
  pg_temp.guarda(:'ch_o', 'obs-o', 'evt-st-1', 'message.status', true) ->> 'outcome',
  'inserted', 'status (simulado) marcado como conversa: guardado'
);
select is(
  pg_temp.guarda(:'ch_o', 'obs-o', 'evt-eco-0', 'whatsapp.smb.message.echoes', true) ->> 'outcome',
  'inserted', 'eco marcado como conversa: guardado'
);
select is(
  pg_temp.guarda(:'ch_o', 'obs-o', 'evt-grp-1', 'whatsapp.inbound_message.received', false)::text,
  '{"reason": "out_of_scope", "outcome": "discarded"}', 'mensagem marcada como NÃO conversa (grupo): descartada'
);
select is(
  pg_temp.guarda(:'ch_o', 'obs-o', 'evt-sem-1', 'whatsapp.inbound_message.received', null, 'a', true) ->> 'outcome',
  'discarded', 'sem a marcação (chamada antiga): descartada'
);
select is(
  pg_temp.guarda(:'ch_o', 'obs-o', 'evt-conta-1', 'whatsapp.business_account.updated', true) ->> 'outcome',
  'discarded', 'evento de conta, mesmo marcado como conversa: descartado'
);
select is(
  pg_temp.guarda(:'ch_o', 'obs-o', 'evt-hist-1', 'whatsapp.smb.history', true) ->> 'outcome',
  'discarded', 'histórico: descartado'
);
select is(
  (select count(*) - :'inbox_antes'::bigint from public.whatsapp_webhook_inbox where channel_id = :'ch_o'::uuid)::int,
  3, 'descartados não deixam nenhuma linha na inbox'
);
select is(pg_temp.descartes('out_of_scope'), '4', 'cada descarte soma no contador do dia');
select is(
  pg_temp.guarda(:'ch_o', 'obs-o', 'evt-grp-1', 'whatsapp.inbound_message.received', false) ->> 'outcome',
  'discarded', 'reentrega de um descartado: descartada de novo, sem guardar'
);
select is(
  pg_temp.guarda(:'ch_o', 'obs-o', 'evt-in-1', 'whatsapp.inbound_message.received', true) ->> 'outcome',
  'duplicate', 'reentrega igual de um evento de conversa: duplicate'
);
select is(
  pg_temp.guarda(:'ch_o', 'obs-o', 'evt-in-1', 'whatsapp.inbound_message.received', true, 'b') ->> 'outcome',
  'conflict', 'reentrega com corpo diferente: conflict, o primeiro fica intacto'
);
select is(
  pg_temp.guarda(:'ch_f', 'obs-f', 'evt-f-1', 'whatsapp.inbound_message.received', false) ->> 'outcome',
  'inserted', 'modo completo não filtra: o canal completo guarda como antes'
);

-- Descarte por outro número (decidido pela aplicação antes de cifrar).
set local role service_role;
select whatsapp_inbox_record_discard(:'ch_o'::uuid, :'ws_um'::uuid, 'simulated', 'obs-o', 'other_number') ->> 'outcome' as d1 \gset
select whatsapp_inbox_record_discard(:'ch_o'::uuid, :'ws_um'::uuid, 'simulated', 'obs-o', 'routing_unverified') ->> 'reason' as d2 \gset
select whatsapp_inbox_record_discard(:'ch_o'::uuid, :'ws_um'::uuid, 'simulated', 'obs-o', 'type_not_allowed') ->> 'reason' as d3 \gset
select throws_ok(
  format($i$ select whatsapp_inbox_record_discard(%L::uuid, %L::uuid, 'simulated', 'obs-o', null) $i$, :'ch_o', :'ws_um'),
  'P0001', 'invalid_discard_reason', 'motivo nulo: recusado'
);
select throws_ok(
  format($i$ select whatsapp_inbox_record_discard(%L::uuid, %L::uuid, 'simulated', 'obs-o', 'out_of_scope') $i$, :'ch_o', :'ws_um'),
  'P0001', 'invalid_discard_reason', 'a aplicação só registra outro número'
);
select throws_ok(
  format($i$ select whatsapp_inbox_record_discard(%L::uuid, %L::uuid, 'simulated', 'obs-errado', 'other_number') $i$, :'ch_o', :'ws_um'),
  'P0001', 'channel_not_found', 'roteamento que não bate com o canal: recusado'
);
reset role;
select is(:'d1'::text, 'discarded', 'outro número: registrado como descarte');
select is(pg_temp.descartes('other_number'), '1', 'outro número: contador próprio');
select is(:'d2'::text, 'routing_unverified', 'roteamento não comprovado: registrado como descarte');
select is(pg_temp.descartes('routing_unverified'), '1', 'roteamento não comprovado: contador próprio');
select is(:'d3'::text, 'type_not_allowed', 'tipo fora da lista fechada: registrado como descarte');
select is(pg_temp.descartes('type_not_allowed'), '1', 'tipo fora da lista fechada: contador próprio');
set local role authenticated;
select is(
  pg_temp.txt(format($$select public.whatsapp_inbox_record_discard(%L::uuid, %L::uuid, 'simulated', 'obs-o', 'other_number')::text$$, :'ch_o', :'ws_um')) like 'ERRO:42501%',
  true, 'authenticated não registra descarte'
);
select is(
  pg_temp.txt(format($$select public.whatsapp_set_channel_ingest_mode(%L::uuid, %L::uuid, %L::uuid, 'full')::text$$, :'ch_o', :'ws_um', :'ana')) like 'ERRO:42501%',
  true, 'authenticated não troca o modo'
);
reset role;

-- ---------------------------------------------------------------------
-- 6) Efeitos em observação: só conversa e mensagem
-- ---------------------------------------------------------------------

select pg_temp.com() as com0 \gset

select pg_temp.ap(pg_temp.claim(:'g1'::jsonb ->> 'inbox_id'), 'pm-obs-1', '+5511900069001') as e1 \gset
select is((:'e1'::jsonb) ->> 'outcome', 'applied', 'remetente novo: mensagem aplicada');
select is((:'e1'::jsonb) ->> 'contact_created', 'false', 'remetente novo: nenhum contato criado');
select is(pg_temp.vinc(:'e1'::jsonb), '-|-|-|false', 'conversa nova: sem vínculo e sem revisão');
select is(pg_temp.com(), :'com0', 'nada comercial mudou');

select pg_temp.ap(pg_temp.claim(pg_temp.guarda(:'ch_o', 'obs-o', 'evt-in-2', 'whatsapp.inbound_message.received', true) ->> 'inbox_id'),
  'pm-obs-2', '+5511900069002') as e2 \gset
select is(pg_temp.vinc(:'e2'::jsonb), '-|-|-|false', 'telefone igual ao de um contato: não vincula');
select is(pg_temp.com(), :'com0', 'telefone igual ao de um contato: nenhum identificador criado');

-- Conversa vinculada antes da troca: continua com os mesmos vínculos.
select pg_temp.ap(pg_temp.claim(pg_temp.guarda(:'ch_o', 'obs-o', 'evt-link-2', 'whatsapp.inbound_message.received', true) ->> 'inbox_id'),
  'pm-link-2', '+5511900069003') as rl2 \gset
select is((:'rl2'::jsonb) ->> 'conversation_id', (:'rl1'::jsonb) ->> 'conversation_id', 'conversa já existente: a mesma conversa');
select is(pg_temp.vinc(:'rl2'::jsonb), :'vinc_antes', 'conversa já vinculada: vínculos preservados');
select is(pg_temp.com(), :'com0', 'conversa já vinculada: nada comercial criado');

-- Eco para o telefone de um contato: não vincula.
select pg_temp.eco(pg_temp.claim(pg_temp.guarda(:'ch_o', 'obs-o', 'evt-eco-1', 'whatsapp.smb.message.echoes', true) ->> 'inbox_id'),
  'pm-eco-1', '+5511900069004') as o1 \gset
select is((:'o1'::jsonb) ->> 'outcome', 'applied', 'eco: mensagem aplicada');
select is(pg_temp.vinc(:'o1'::jsonb), '-|-|-|false', 'eco para telefone de contato: sem vínculo e sem revisão');
select is(pg_temp.com(), :'com0', 'eco: nada comercial mudou');

-- Troca de número em observação: nada muda na conversa vinculada.
select pg_temp.idc(pg_temp.claim(:'idc1'), '+5511900069003', '+5511900069030') as ic1 \gset
select is((:'ic1'::jsonb) ->> 'outcome', 'observation_skipped', 'troca de número guardada no completo e processada em observação: sem efeito');
select is(
  (select state from public.whatsapp_webhook_inbox where id = :'idc1'::uuid),
  'processed', 'troca de número sem efeito: a entrada é concluída'
);
select pg_temp.idc(pg_temp.claim(pg_temp.guarda(:'ch_o', 'obs-o', 'evt-idc-2', 'whatsapp.inbound_message.received', true) ->> 'inbox_id'),
  '+5511900069003', '+5511900069031') as ic2 \gset
select is((:'ic2'::jsonb) ->> 'outcome', 'observation_skipped', 'troca de número guardada em observação: sem efeito');
select is(
  (select wa_id from public.conversations where id = ((:'rl1'::jsonb) ->> 'conversation_id')::uuid),
  '+5511900069003', 'conversa vinculada: o telefone continua o mesmo'
);
select is(pg_temp.vinc(:'rl1'::jsonb), :'vinc_antes', 'conversa vinculada: vínculos e revisão iguais depois da troca de número');
select is(
  (select count(*)::int from public.whatsapp_identities where channel_id = :'ch_o'::uuid and phone_e164 in ('+5511900069030', '+5511900069031')),
  0, 'troca de número em observação: nenhuma identidade com o número novo'
);

-- ---------------------------------------------------------------------
-- 7) Troca de modo com evento pendente: vale o mais restritivo
-- ---------------------------------------------------------------------

-- Guardado no modo completo, processado depois da troca para observação.
select pg_temp.ap(pg_temp.claim(:'pend1'), 'pm-pend-1', '+5511900069020') as p1 \gset
select is((:'p1'::jsonb) ->> 'contact_created', 'false', 'guardado no completo, processado em observação: nenhum contato');
select is(pg_temp.vinc(:'p1'::jsonb), '-|-|-|false', 'guardado no completo, processado em observação: sem vínculo');

-- Guardado em observação, processado depois da volta ao completo.
select pg_temp.guarda(:'ch_o', 'obs-o', 'evt-pend-2', 'whatsapp.inbound_message.received', true) ->> 'inbox_id' as pend2 \gset
set local role service_role;
select whatsapp_set_channel_ingest_mode(:'ch_o'::uuid, :'ws_um'::uuid, :'ana'::uuid, 'full') as troca3 \gset
reset role;
select is((:'troca3'::jsonb) ->> 'ingest_mode', 'full', 'volta ao modo completo');
select is((:'troca3'::jsonb) ->> 'send_enabled', 'false', 'voltar ao completo não religa o envio');
select is(
  (select count(*)::int from public.audit_logs
   where action = 'whatsapp.channel.ingest_mode_changed' and resource_id = :'ch_o'::uuid
     and metadata @> '{"from": "observation", "to": "full", "send_disabled": false}'::jsonb),
  1, 'volta auditada, sem religar o envio'
);
select pg_temp.ap(pg_temp.claim(:'pend2'), 'pm-pend-2', '+5511900069021') as p2 \gset
select is((:'p2'::jsonb) ->> 'contact_created', 'false', 'guardado em observação, processado no completo: nenhum contato');
select is(pg_temp.vinc(:'p2'::jsonb), '-|-|-|false', 'guardado em observação, processado no completo: sem vínculo');
select is(pg_temp.com(), :'com0', 'eventos pendentes: nada comercial mudou');

-- Evento novo no modo completo: o comportamento de sempre volta.
select pg_temp.ap(pg_temp.claim(pg_temp.guarda(:'ch_o', 'obs-o', 'evt-full-3', 'whatsapp.inbound_message.received', true) ->> 'inbox_id'),
  'pm-full-3', '+5511900069022') as p3 \gset
select is((:'p3'::jsonb) ->> 'contact_created', 'true', 'de volta ao completo: remetente novo vira contato de novo');

-- Envio volta só pelo caminho de sempre.
set local role service_role;
select whatsapp_enable_channel_send(:'ch_o'::uuid, :'ws_um'::uuid, :'ana'::uuid) ->> 'send_enabled' as en2 \gset
reset role;
select is(:'en2'::text, 'true', 'no completo o envio religa só pelo whatsapp_enable_channel_send');

select * from finish();
rollback;
