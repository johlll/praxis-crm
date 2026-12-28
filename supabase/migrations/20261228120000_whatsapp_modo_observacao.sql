-- WhatsApp — modo de OBSERVAÇÃO do canal (docs/decisoes/whatsapp-modo-observacao.md).
--
-- Para ler e analisar as conversas do número oficial sem mexer no comercial nem enviar nada:
--  - `whatsapp_channels.ingest_mode`: 'full' (padrão, comportamento de antes) ou 'observation';
--  - em 'observation', o envio fica DESLIGADO por regra da tabela (habilitar, reservar e iniciar o disparo já
--    exigem `send_enabled`; a troca para observação o desliga na mesma transação, e uma intenção reservada antes
--    é rejeitada no início do disparo, sem rede);
--  - cada entrada da inbox guarda o modo de quando chegou (`whatsapp_webhook_inbox.ingest_mode`); os efeitos usam
--    o mais restritivo entre esse e o atual;
--  - em 'observation', a gravação só aceita evento de CONVERSA (mensagem recebida fora de grupo, eco e status); o
--    resto é descartado sem guardar nada, só com um contador agregado (`whatsapp_webhook_discards`);
--  - em 'observation', mensagem recebida e eco gravam identidade, conversa e mensagem; conversa NOVA fica sem
--    contato, lead e oportunidade e sem revisão de vínculo; nada é procurado, vinculado ou criado (contato,
--    telefone, identificador, lead, oportunidade, atividade). Conversa que já existia mantém o vínculo que tinha.
--  - o evento de OUTRO número nem chega aqui: a aplicação o descarta antes de cifrar e só chama
--    `whatsapp_inbox_record_discard` (contador).
-- Nada é ativado: todo canal continua 'full' até a troca explícita por `whatsapp_set_channel_ingest_mode`.

-- ---------------------------------------------------------------------
-- Colunas e regra do envio
-- ---------------------------------------------------------------------

alter table public.whatsapp_channels
  add column ingest_mode text not null default 'full'
    constraint whatsapp_channels_ingest_mode_check check (ingest_mode in ('full', 'observation')),
  add constraint whatsapp_channels_observation_no_send check (not (ingest_mode = 'observation' and send_enabled));

comment on column public.whatsapp_channels.ingest_mode is
  'Modo de captação: full (padrão) ou observation (só lê conversas: nada comercial é criado ou vinculado e o envio fica desligado). Muda só por whatsapp_set_channel_ingest_mode.';

alter table public.whatsapp_webhook_inbox
  add column ingest_mode text not null default 'full'
    constraint whatsapp_webhook_inbox_ingest_mode_check check (ingest_mode in ('full', 'observation'));

comment on column public.whatsapp_webhook_inbox.ingest_mode is
  'Modo do canal quando a entrega chegou. Os efeitos aplicam o mais restritivo entre este e o modo atual do canal.';

-- ---------------------------------------------------------------------
-- Contador de descartes (sem conteúdo)
-- ---------------------------------------------------------------------

create table public.whatsapp_webhook_discards (
  channel_id uuid not null,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  environment public.whatsapp_environment not null,
  provider public.whatsapp_provider not null,
  discard_day date not null,
  reason text not null check (reason in ('other_number', 'routing_unverified', 'type_not_allowed', 'out_of_scope')),
  discard_count bigint not null default 0 check (discard_count >= 0),
  last_discarded_at timestamptz not null,
  primary key (channel_id, discard_day, reason),
  constraint whatsapp_webhook_discards_channel_identity_fkey
    foreign key (workspace_id, channel_id, environment, provider)
    references public.whatsapp_channels (workspace_id, id, environment, provider) on delete cascade
);

create index whatsapp_webhook_discards_workspace_idx on public.whatsapp_webhook_discards (workspace_id);

alter table public.whatsapp_webhook_discards enable row level security;
alter table public.whatsapp_webhook_discards force row level security;
revoke all on table public.whatsapp_webhook_discards from public, anon, authenticated;

create policy whatsapp_webhook_discards_select_deny on public.whatsapp_webhook_discards for select to authenticated using (false);
create policy whatsapp_webhook_discards_insert_deny on public.whatsapp_webhook_discards for insert to authenticated with check (false);
create policy whatsapp_webhook_discards_update_deny on public.whatsapp_webhook_discards for update to authenticated using (false);
create policy whatsapp_webhook_discards_delete_deny on public.whatsapp_webhook_discards for delete to authenticated using (false);

comment on table public.whatsapp_webhook_discards is
  'Entregas autênticas descartadas ANTES de guardar (outro número; fora do escopo da observação): só contagem por canal, dia e motivo. Sem id de evento, corpo, telefone ou conteúdo. Deny-all; só funções de service_role.';

-- Tipos de evento de conversa aceitos na observação (YCloud e simulador).
create function private.whatsapp_observation_event_type(p_type text)
returns boolean
language sql
immutable
set search_path = ''
as $body$
  select p_type in (
    'whatsapp.inbound_message.received',
    'whatsapp.smb.message.echoes',
    'whatsapp.smb.message.created',
    'whatsapp.message.updated',
    'message.inbound',
    'message.status'
  );
$body$;

revoke all on function private.whatsapp_observation_event_type(text) from public, anon, authenticated;

create function private.whatsapp_count_inbox_discard(p_channel public.whatsapp_channels, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $body$
begin
  insert into public.whatsapp_webhook_discards (
    channel_id, workspace_id, environment, provider, discard_day, reason, discard_count, last_discarded_at
  ) values (
    p_channel.id, p_channel.workspace_id, p_channel.environment, p_channel.provider, (now() at time zone 'utc')::date, p_reason, 1, now()
  )
  on conflict (channel_id, discard_day, reason)
  do update set discard_count = public.whatsapp_webhook_discards.discard_count + 1, last_discarded_at = excluded.last_discarded_at;
end;
$body$;

revoke all on function private.whatsapp_count_inbox_discard(public.whatsapp_channels, text) from public, anon, authenticated;

-- Descarte decidido pela aplicação ANTES de cifrar (evento de outro número). A
-- identidade inteira do canal é conferida como na gravação.
create function public.whatsapp_inbox_record_discard(
  p_channel_id uuid,
  p_workspace_id uuid,
  p_provider public.whatsapp_provider,
  p_routing_key text,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $body$
declare
  v_env public.whatsapp_environment := private.require_whatsapp_environment();
  v_channel public.whatsapp_channels := private.whatsapp_inbox_receiving_channel(p_channel_id, p_workspace_id, p_provider, p_routing_key, v_env);
begin
  if p_reason is null or p_reason not in ('other_number', 'routing_unverified', 'type_not_allowed') then
    raise exception 'invalid_discard_reason';
  end if;
  perform private.whatsapp_count_inbox_discard(v_channel, p_reason);
  return jsonb_build_object('outcome', 'discarded', 'reason', p_reason);
end;
$body$;

revoke all on function public.whatsapp_inbox_record_discard(uuid, uuid, public.whatsapp_provider, text, text) from public, anon, authenticated;
grant execute on function public.whatsapp_inbox_record_discard(uuid, uuid, public.whatsapp_provider, text, text) to service_role;

-- ---------------------------------------------------------------------
-- Troca de modo (owner/admin, auditada)
-- ---------------------------------------------------------------------

create function public.whatsapp_set_channel_ingest_mode(
  p_channel_id uuid,
  p_workspace_id uuid,
  p_actor_user_id uuid,
  p_mode text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $body$
declare
  v_env public.whatsapp_environment := private.require_whatsapp_environment();
  v_channel public.whatsapp_channels := private.whatsapp_lock_managed_channel(p_channel_id, p_workspace_id, p_actor_user_id, v_env);
  v_previous text := v_channel.ingest_mode;
  v_send_was_enabled boolean := v_channel.send_enabled;
begin
  if p_mode is null or p_mode not in ('full', 'observation') then
    raise exception 'invalid_ingest_mode';
  end if;
  if v_previous = p_mode then
    return private.whatsapp_channel_safe_row(v_channel);
  end if;

  -- Para observação o envio desliga na MESMA transação. Voltar a 'full' não
  -- liga o envio: isso continua sendo whatsapp_enable_channel_send.
  update public.whatsapp_channels
  set ingest_mode = p_mode,
      send_enabled = case when p_mode = 'observation' then false else send_enabled end
  where id = v_channel.id
  returning * into v_channel;

  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id, metadata)
  values (
    p_workspace_id, p_actor_user_id, 'whatsapp.channel.ingest_mode_changed', 'whatsapp_channel', v_channel.id,
    jsonb_build_object(
      'environment', v_env, 'provider', v_channel.provider, 'from', v_previous, 'to', p_mode,
      'send_disabled', v_send_was_enabled and not v_channel.send_enabled
    )
  );

  return private.whatsapp_channel_safe_row(v_channel);
end;
$body$;

revoke all on function public.whatsapp_set_channel_ingest_mode(uuid, uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.whatsapp_set_channel_ingest_mode(uuid, uuid, uuid, text) to service_role;

-- A projeção segura do canal passa a dizer o modo.
create or replace function private.whatsapp_channel_safe_row(p_channel public.whatsapp_channels)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $body$
  select jsonb_build_object(
    'id', p_channel.id,
    'label', p_channel.label,
    'provider', p_channel.provider,
    'environment', p_channel.environment,
    'routing_key', p_channel.routing_key,
    'display_phone_number', p_channel.display_phone_number,
    'is_simulator', p_channel.is_simulator,
    'status', p_channel.status,
    'send_enabled', p_channel.send_enabled,
    'ingest_mode', p_channel.ingest_mode,
    'status_changed_at', p_channel.status_changed_at,
    'created_at', p_channel.created_at,
    'updated_at', p_channel.updated_at,
    'credential_purposes', coalesce((
      select jsonb_agg(c.purpose order by c.purpose)
      from public.whatsapp_channel_credentials c
      where c.channel_id = p_channel.id
    ), '[]'::jsonb)
  );
$body$;

revoke all on function private.whatsapp_channel_safe_row(public.whatsapp_channels) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Gravação da inbox: nova assinatura (o último parâmetro diz se é evento de
-- conversa), modo gravado em cada entrada e descarte fora da observação.
-- ---------------------------------------------------------------------

drop function public.whatsapp_inbox_store(uuid, uuid, public.whatsapp_provider, text, text, text, text, text, text, text, text, integer);

create function public.whatsapp_inbox_store(
  p_channel_id uuid,
  p_workspace_id uuid,
  p_provider public.whatsapp_provider,
  p_routing_key text,
  p_provider_event_id text,
  p_provider_event_type text,
  p_body_sha256 text,
  p_key_version text,
  p_nonce text,
  p_ciphertext text,
  p_auth_tag text,
  p_retention_seconds integer,
  p_conversation_event boolean default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $body$
declare
  v_env public.whatsapp_environment := private.require_whatsapp_environment();
  v_channel public.whatsapp_channels := private.whatsapp_inbox_receiving_channel(p_channel_id, p_workspace_id, p_provider, p_routing_key, v_env);
  -- Horário de referência ÚNICO: recebimento e prazo saem dele.
  v_received_at timestamptz := now();
  v_id uuid;
  v_existing public.whatsapp_webhook_inbox;
begin
  if p_provider_event_id is null or p_provider_event_id !~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$'
     or p_provider_event_type is null or char_length(p_provider_event_type) > 128
     or p_provider_event_type !~ '^[a-z][a-z0-9_]*(\.[a-z0-9_]+)*$' then
    raise exception 'invalid_inbox_event';
  end if;
  if p_body_sha256 is null or p_body_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid_inbox_hash';
  end if;
  if p_key_version is null or p_key_version !~ '^[A-Za-z0-9_-]{1,32}$'
     or p_nonce is null or p_nonce !~ '^[A-Za-z0-9+/]{16}$'
     or p_auth_tag is null or p_auth_tag !~ '^[A-Za-z0-9+/]{22}==$'
     or p_ciphertext is null or char_length(p_ciphertext) not between 4 and 349528
     or p_ciphertext !~ '^[A-Za-z0-9+/]+={0,2}$' then
    raise exception 'invalid_inbox_ciphertext';
  end if;
  if p_retention_seconds is null or p_retention_seconds not between 60 and 2592000 then
    raise exception 'invalid_retention';
  end if;

  -- Modo de observação: só eventos de CONVERSA (mensagem recebida fora de
  -- grupo, eco e status), e só quando a aplicação afirma que o evento é de
  -- conversa. Qualquer outro (conta, histórico, grupo, desconhecido, ou sem a
  -- afirmação) é descartado SEM guardar nada: só soma o contador.
  if v_channel.ingest_mode = 'observation'
     and (p_conversation_event is not true or not private.whatsapp_observation_event_type(p_provider_event_type)) then
    perform private.whatsapp_count_inbox_discard(v_channel, 'out_of_scope');
    return jsonb_build_object('outcome', 'discarded', 'reason', 'out_of_scope');
  end if;

  insert into public.whatsapp_webhook_inbox (
    environment, workspace_id, channel_id, provider, provider_event_id, provider_event_type,
    body_sha256, key_version, nonce, ciphertext, auth_tag, received_at, retain_until, ingest_mode
  ) values (
    v_env, v_channel.workspace_id, v_channel.id, v_channel.provider, p_provider_event_id, p_provider_event_type,
    p_body_sha256, p_key_version, p_nonce, p_ciphertext, p_auth_tag,
    v_received_at, v_received_at + make_interval(secs => p_retention_seconds), v_channel.ingest_mode
  )
  on conflict (channel_id, provider_event_id) do nothing
  returning id into v_id;

  if v_id is not null then
    return jsonb_build_object('outcome', 'inserted', 'inbox_id', v_id);
  end if;

  -- Já existe (inclusive tombstone): trava a linha e compara só o hash.
  select i.* into v_existing
  from public.whatsapp_webhook_inbox i
  where i.channel_id = v_channel.id and i.provider_event_id = p_provider_event_id
  for update;

  if v_existing.body_sha256 = p_body_sha256 then
    return jsonb_build_object('outcome', 'duplicate', 'inbox_id', v_existing.id);
  end if;

  -- Conflito: o primeiro payload fica intacto; o novo nem é guardado.
  update public.whatsapp_webhook_inbox
  set conflict_count = conflict_count + 1,
      last_conflict_at = now(),
      last_conflict_sha256 = p_body_sha256
  where id = v_existing.id;

  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id, metadata)
  values (
    v_channel.workspace_id, null, 'whatsapp.inbox.conflict', 'whatsapp_webhook_inbox', v_existing.id,
    jsonb_build_object('environment', v_env, 'provider', v_channel.provider, 'channel_id', v_channel.id)
  );

  return jsonb_build_object('outcome', 'conflict', 'inbox_id', v_existing.id);
end;
$body$;

revoke all on function public.whatsapp_inbox_store(uuid, uuid, public.whatsapp_provider, text, text, text, text, text, text, text, text, integer, boolean)
  from public, anon, authenticated;
grant execute on function public.whatsapp_inbox_store(uuid, uuid, public.whatsapp_provider, text, text, text, text, text, text, text, text, integer, boolean)
  to service_role;

-- ---------------------------------------------------------------------
-- Efeitos de mensagem recebida e de eco: em observação, só conversa e mensagem.
-- Corpo copiado das migrations de origem; os únicos desvios são os marcados
-- com v_observation.
-- ---------------------------------------------------------------------

create or replace function public.whatsapp_effect_inbound_message(
  p_inbox_id uuid,
  p_claim_token uuid,
  p_provider_message_id text,
  p_content_kind text,
  p_body_text text,
  p_occurred_at timestamptz,
  p_phone_e164 text,
  p_bsuid_lookup jsonb,
  p_bsuid_ciphertext text,
  p_bsuid_key_version text,
  p_profile_name text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $body$
declare
  v_env public.whatsapp_environment := private.require_whatsapp_environment();
  v_body text := nullif(btrim(coalesce(p_body_text, '')), '');
  v_profile text := nullif(btrim(coalesce(p_profile_name, '')), '');
  v_blind bytea;
  v_cipher bytea;
  v_lookup_key text;
  v_row public.whatsapp_webhook_inbox;
  v_channel public.whatsapp_channels;
  v_observation boolean;
  v_now timestamptz;
  v_reserve record;
  v_existing_message uuid;
  v_identity public.whatsapp_identities;
  v_class public.whatsapp_sender_classification;
  v_conversation public.conversations;
  v_new_conversation boolean := false;
  v_contact_id uuid;
  v_candidate_contact_ids uuid[];
  v_candidate_count integer;
  v_lead_id uuid;
  v_opportunity_id uuid;
  v_candidate_lead_ids uuid[];
  v_lead_count integer;
  v_open_opp_count integer;
  v_needs_review boolean := false;
  v_contact_created boolean := false;
  v_pipeline_id uuid;
  v_stage_id uuid;
  v_message_id uuid;
  v_activity_id uuid;
  v_locks bigint[];
  v_lock bigint;
begin
  -- Entrada: falha fechada antes de qualquer trava ou escrita.
  if p_provider_message_id is null or p_provider_message_id !~ '^\S{1,255}$'
     or p_content_kind is null or p_content_kind not in (
       'text', 'image', 'video', 'audio', 'document', 'sticker', 'location', 'contacts',
       'interactive', 'button', 'reaction', 'order', 'request_welcome', 'template', 'unsupported', 'other')
     or (p_content_kind = 'text' and v_body is null)
     or char_length(coalesce(v_body, '')) > 4096
     or p_occurred_at is null
     or (p_phone_e164 is not null and p_phone_e164 !~ '^\+[1-9][0-9]{7,14}$')
     or (p_phone_e164 is null and p_bsuid_lookup is null)
     or char_length(coalesce(v_profile, '')) > 160 then
    raise exception 'invalid_inbound_message';
  end if;
  if p_bsuid_lookup is not null or p_bsuid_ciphertext is not null or p_bsuid_key_version is not null then
    if p_bsuid_lookup is null or jsonb_typeof(p_bsuid_lookup) <> 'object'
       or p_bsuid_ciphertext is null or p_bsuid_key_version is null
       or p_bsuid_key_version !~ '^[A-Za-z0-9_-]{1,32}$'
       or not (p_bsuid_lookup ? p_bsuid_key_version)
       or (select count(*) from jsonb_object_keys(p_bsuid_lookup)) > 8 then
      raise exception 'invalid_inbound_message';
    end if;
    for v_lookup_key in select jsonb_object_keys(p_bsuid_lookup) loop
      if v_lookup_key !~ '^[A-Za-z0-9_-]{1,32}$'
         or jsonb_typeof(p_bsuid_lookup -> v_lookup_key) <> 'string'
         or (p_bsuid_lookup ->> v_lookup_key) !~ '^[A-Za-z0-9+/]{43}=$' then
        raise exception 'invalid_inbound_message';
      end if;
    end loop;
    if p_bsuid_ciphertext !~ '^[A-Za-z0-9+/]+={0,2}$' or char_length(p_bsuid_ciphertext) > 700 then
      raise exception 'invalid_inbound_message';
    end if;
    v_blind := decode(p_bsuid_lookup ->> p_bsuid_key_version, 'base64');
    v_cipher := decode(p_bsuid_ciphertext, 'base64');
    if octet_length(v_blind) <> 32 or octet_length(v_cipher) not between 29 and 512 then
      raise exception 'invalid_inbound_message';
    end if;
  end if;

  if p_inbox_id is null then
    return jsonb_build_object('outcome', 'not_found');
  end if;

  -- Trava da entrada: uma execução de cada vez; a outra relê o estado final.
  select i.* into v_row
  from public.whatsapp_webhook_inbox i
  where i.id = p_inbox_id and i.environment = v_env
  for update;
  if not found then
    return jsonb_build_object('outcome', 'not_found');
  end if;
  if v_row.state = 'processed' then
    return jsonb_build_object('outcome', 'already_processed');
  end if;
  if v_row.state = 'failed' then
    return jsonb_build_object('outcome', 'terminal_failed');
  end if;
  if v_row.state <> 'processing' or p_claim_token is null or v_row.claim_token is distinct from p_claim_token then
    return jsonb_build_object('outcome', 'claim_lost');
  end if;
  v_now := clock_timestamp();
  if v_row.lease_until is null or v_row.lease_until <= v_now then
    return jsonb_build_object('outcome', 'claim_lost');
  end if;

  -- O canal da própria linha (a FK da inbox garante que existe), no estado
  -- ATUAL: pausar, desconectar ou desativar depois do claim fecha a porta
  -- antes de qualquer reserva ou efeito. FOR SHARE: uma mudança de estado
  -- concorrente espera este efeito terminar, e o efeito seguinte já a vê.
  select c.* into v_channel from public.whatsapp_channels c
  where c.id = v_row.channel_id and c.workspace_id = v_row.workspace_id
    and c.environment = v_row.environment and c.provider = v_row.provider
  for share;
  if v_channel.status is distinct from 'active' then
    return jsonb_build_object('outcome', case v_channel.status
      when 'paused' then 'channel_paused'
      when 'disconnected' then 'channel_disconnected'
      else 'channel_disabled' end);
  end if;
  -- Observação: vale o modo de quando o evento chegou OU o atual (o mais
  -- restritivo). Nada comercial é procurado, vinculado ou criado.
  v_observation := v_row.ingest_mode = 'observation' or v_channel.ingest_mode = 'observation';

  begin
    select r.outcome, r.ledger_id into v_reserve
    from private.whatsapp_effect_ledger_reserve(v_row.id, 'message.inbound') r;
    if v_reserve.outcome = 'conflict' then
      raise exception 'effect_conflict';
    end if;
    if v_reserve.outcome = 'duplicate' then
      update public.whatsapp_webhook_inbox
      set state = 'processed', processed_at = v_now, claim_token = null, claimed_at = null, lease_until = null
      where id = v_row.id;
      return jsonb_build_object('outcome', 'duplicate');
    end if;

    -- Travas, sempre na mesma ordem: a mensagem do provedor no canal, o
    -- telefone (a mesma chave do simulador da A7) e o BSUID.
    v_locks := array[hashtextextended(v_row.channel_id::text || ':message:' || p_provider_message_id, 0)];
    if p_phone_e164 is not null then
      v_locks := v_locks || hashtextextended(v_row.channel_id::text || ':' || p_phone_e164, 0);
    end if;
    if v_blind is not null then
      v_locks := v_locks || hashtextextended(v_row.channel_id::text || ':bsuid:' || encode(v_blind, 'hex'), 0);
    end if;
    for v_lock in select l from unnest(v_locks) l order by l loop
      perform pg_advisory_xact_lock(v_lock);
    end loop;

    -- A mesma mensagem do provedor por outro evento: nada repetido.
    select m.id into v_existing_message from public.messages m
    where m.channel_id = v_row.channel_id and m.provider_message_id = p_provider_message_id;
    if v_existing_message is not null then
      update public.whatsapp_effect_ledger set message_id = v_existing_message where id = v_reserve.ledger_id;
      update public.whatsapp_webhook_inbox
      set state = 'processed', processed_at = v_now, claim_token = null, claimed_at = null, lease_until = null
      where id = v_row.id;
      return jsonb_build_object('outcome', 'duplicate');
    end if;

    v_identity := private.whatsapp_resolve_inbound_identity(v_row, p_phone_e164, p_bsuid_lookup, v_blind, v_cipher, p_bsuid_key_version);
    v_class := private.whatsapp_classify_inbound_sender(v_row.channel_id, p_phone_e164, p_bsuid_lookup);

    select c.* into v_conversation from public.conversations c where c.identity_id = v_identity.id;

    if v_conversation.id is null then
      v_new_conversation := true;
      -- Contato e lead (a7-conversas.md §5–§7), só para external com
      -- telefone: o contato é casado pelo telefone, como na A7. internal e
      -- unresolved não procuram, não vinculam e não criam nada comercial,
      -- mesmo que um contato do workspace tenha o mesmo telefone.
      if not v_observation and v_class = 'external' and v_identity.phone_e164 is not null then
        select ct.id into v_contact_id
        from public.contacts ct
        where ct.workspace_id = v_row.workspace_id and ct.merged_into_contact_id is null
          and ct.id in (
            select ci.contact_id from public.contact_identifiers ci
            where ci.workspace_id = v_row.workspace_id and ci.provider = 'whatsapp'
              and ci.external_id = substr(v_identity.phone_e164, 2)
          );

        if v_contact_id is null then
          select array_agg(distinct ct.id) into v_candidate_contact_ids
          from public.contacts ct
          join public.contact_phones cp on cp.contact_id = ct.id
          where ct.workspace_id = v_row.workspace_id and ct.merged_into_contact_id is null
            and cp.workspace_id = v_row.workspace_id and cp.value_normalized = v_identity.phone_e164;
          v_candidate_count := coalesce(array_length(v_candidate_contact_ids, 1), 0);

          if v_candidate_count = 1 then
            v_contact_id := v_candidate_contact_ids[1];
            insert into public.contact_identifiers (workspace_id, contact_id, provider, external_id)
            values (v_row.workspace_id, v_contact_id, 'whatsapp', substr(v_identity.phone_e164, 2))
            on conflict (workspace_id, provider, external_id) do nothing;
          elsif v_candidate_count > 1 then
            v_needs_review := true;
          elsif private.whatsapp_may_create_lead('inbound', v_class) then
            -- Só inbound + external cria contato (e, abaixo, lead).
            v_contact_created := true;
            insert into public.contacts (workspace_id, type, name, preferred_channel, created_by)
            values (v_row.workspace_id, 'pf', coalesce(v_profile, 'Contato WhatsApp ' || v_identity.phone_e164), 'whatsapp', v_channel.created_by)
            returning id into v_contact_id;
            insert into public.contact_phones (workspace_id, contact_id, value_normalized, is_primary, source)
            values (v_row.workspace_id, v_contact_id, v_identity.phone_e164, true, 'whatsapp_inbound');
            insert into public.contact_identifiers (workspace_id, contact_id, provider, external_id)
            values (v_row.workspace_id, v_contact_id, 'whatsapp', substr(v_identity.phone_e164, 2))
            on conflict (workspace_id, provider, external_id) do nothing;
            insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id, metadata)
            values (v_row.workspace_id, null, 'contact.created', 'contact', v_contact_id, jsonb_build_object('source', 'whatsapp_inbound'));
          end if;
        end if;

        -- Lead e oportunidade só para contato JÁ conhecido; o novo recebe
        -- os seus abaixo.
        if v_contact_id is not null and not v_contact_created then
          select array_agg(l.id) into v_candidate_lead_ids
          from public.leads l where l.workspace_id = v_row.workspace_id and l.contact_id = v_contact_id and l.status = 'ativo';
          v_lead_count := coalesce(array_length(v_candidate_lead_ids, 1), 0);
          if v_lead_count = 1 then
            v_lead_id := v_candidate_lead_ids[1];
            select count(*) into v_open_opp_count from public.opportunities o where o.lead_id = v_lead_id and o.status = 'open';
            if v_open_opp_count = 1 then
              select o.id into v_opportunity_id from public.opportunities o where o.lead_id = v_lead_id and o.status = 'open';
            elsif v_open_opp_count > 1 then
              v_needs_review := true;
            end if;
          else
            v_needs_review := true;
          end if;
        end if;
      end if;

      -- unresolved sempre vai para revisão humana; external, quando não
      -- achou contato; o próprio escritório, nunca.
      if not v_observation and (v_class = 'unresolved' or (v_class = 'external' and v_contact_id is null)) then
        v_needs_review := true;
      end if;

      insert into public.conversations (
        workspace_id, channel_id, identity_id, wa_id, contact_id, lead_id, opportunity_id,
        needs_link_review, link_candidate_contact_ids, link_candidate_lead_ids, last_message_at
      )
      values (
        v_row.workspace_id, v_row.channel_id, v_identity.id, v_identity.phone_e164, v_contact_id, v_lead_id, v_opportunity_id,
        v_needs_review, coalesce(v_candidate_contact_ids, '{}'::uuid[]), coalesce(v_candidate_lead_ids, '{}'::uuid[]), p_occurred_at
      )
      returning * into v_conversation;
    elsif v_conversation.wa_id is null and v_identity.phone_e164 is not null then
      -- A identidade ganhou o telefone: a conversa passa a mostrá-lo.
      update public.conversations set wa_id = v_identity.phone_e164 where id = v_conversation.id
      returning * into v_conversation;
    end if;

    insert into public.messages (
      workspace_id, conversation_id, channel_id, direction, origin, sender_classification,
      content_kind, body_text, provider, provider_message_id, status
    )
    values (
      v_row.workspace_id, v_conversation.id, v_row.channel_id, 'inbound', 'inbound', v_class,
      p_content_kind, v_body, v_row.provider, p_provider_message_id, 'delivered'
    )
    returning id into v_message_id;

    update public.conversations
    set last_message_at = greatest(coalesce(last_message_at, p_occurred_at), p_occurred_at)
    where id = v_conversation.id;

    -- Contato novo: lead, oportunidade (pipeline padrão, primeira etapa) e
    -- a atividade de primeiro contato, como create_lead/create_opportunity
    -- da A4/A5 e o simulador da A7. Sem usuário no webhook: a autoria é de
    -- quem configurou o canal; a auditoria fica sem ator.
    if v_contact_created then
      insert into public.leads (workspace_id, contact_id, legal_area, summary, created_by)
      values (v_row.workspace_id, v_contact_id, 'A definir', 'Lead criado automaticamente a partir de mensagem de WhatsApp.', v_channel.created_by)
      returning id into v_lead_id;
      insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id, metadata)
      values (v_row.workspace_id, null, 'lead.created', 'lead', v_lead_id, jsonb_build_object('contact_id', v_contact_id, 'source', 'whatsapp_inbound'));

      select p.id into v_pipeline_id from public.pipelines p where p.workspace_id = v_row.workspace_id and p.is_default;
      if v_pipeline_id is null then
        raise exception 'pipeline_not_found';
      end if;
      select s.id into v_stage_id from public.pipeline_stages s where s.pipeline_id = v_pipeline_id order by s.position asc limit 1;
      if v_stage_id is null then
        raise exception 'pipeline_has_no_stages';
      end if;
      insert into public.opportunities (workspace_id, lead_id, pipeline_id, stage_id, created_by)
      values (v_row.workspace_id, v_lead_id, v_pipeline_id, v_stage_id, v_channel.created_by)
      returning id into v_opportunity_id;
      insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id, metadata)
      values (
        v_row.workspace_id, null, 'opportunity.created', 'opportunity', v_opportunity_id,
        jsonb_build_object('lead_id', v_lead_id, 'pipeline_id', v_pipeline_id, 'stage_id', v_stage_id, 'source', 'whatsapp_inbound')
      );

      insert into public.activities (
        workspace_id, lead_id, opportunity_id, type, title, due_at, has_time,
        status, source, source_conversation_message_id, created_by
      )
      values (
        v_row.workspace_id, v_lead_id, v_opportunity_id, 'task',
        'Responder mensagem de WhatsApp (novo contato)', now() + interval '1 hour', true,
        'pending', 'whatsapp_inbound', v_message_id, v_channel.created_by
      )
      on conflict (source_conversation_message_id) where source_conversation_message_id is not null do nothing
      returning id into v_activity_id;
      if v_activity_id is not null then
        insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id, metadata)
        values (
          v_row.workspace_id, null, 'activity.auto_created', 'activity', v_activity_id,
          jsonb_build_object('source', 'whatsapp_inbound', 'message_id', v_message_id)
        );
      end if;

      update public.conversations
      set lead_id = v_lead_id, opportunity_id = v_opportunity_id, needs_link_review = false
      where id = v_conversation.id;
    end if;

    insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id, metadata)
    values (
      v_row.workspace_id, null, 'message.received', 'message', v_message_id,
      jsonb_build_object('conversation_id', v_conversation.id, 'source', 'whatsapp_webhook', 'sender_classification', v_class)
    );

    update public.whatsapp_effect_ledger set message_id = v_message_id where id = v_reserve.ledger_id;

    update public.whatsapp_webhook_inbox
    set state = 'processed', processed_at = v_now, claim_token = null, claimed_at = null, lease_until = null
    where id = v_row.id;

    return jsonb_build_object(
      'outcome', 'applied',
      'message_id', v_message_id,
      'conversation_id', v_conversation.id,
      'sender_classification', v_class,
      'contact_created', v_contact_created,
      'lead_created', v_contact_created
    );
  exception
    when raise_exception then
      -- Os dois conflitos desfazem o bloco (ledger, identidade, conversa,
      -- mensagem) e voltam como resultado; o resto propaga e desfaz tudo.
      if sqlerrm in ('identity_conflict', 'effect_conflict') then
        return jsonb_build_object('outcome', sqlerrm);
      end if;
      raise;
  end;
end;
$body$;

revoke all on function public.whatsapp_effect_inbound_message(uuid, uuid, text, text, text, timestamptz, text, jsonb, text, text, text)
  from public, anon, authenticated;
grant execute on function public.whatsapp_effect_inbound_message(uuid, uuid, text, text, text, timestamptz, text, jsonb, text, text, text)
  to service_role;

create or replace function public.whatsapp_effect_outbound_observed(
  p_inbox_id uuid,
  p_claim_token uuid,
  p_provider_message_id text,
  p_wa_message_id text,
  p_content_kind text,
  p_body_text text,
  p_occurred_at timestamptz,
  p_phone_e164 text,
  p_bsuid_lookup jsonb,
  p_bsuid_ciphertext text,
  p_bsuid_key_version text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $body$
declare
  v_env public.whatsapp_environment := private.require_whatsapp_environment();
  v_body text := nullif(btrim(coalesce(p_body_text, '')), '');
  v_blind bytea;
  v_cipher bytea;
  v_lookup_key text;
  v_row public.whatsapp_webhook_inbox;
  v_channel public.whatsapp_channels;
  v_observation boolean;
  v_now timestamptz;
  v_reserve record;
  v_by_provider public.messages;
  v_by_wamid public.messages;
  v_existing public.messages;
  v_identity public.whatsapp_identities;
  v_conversation public.conversations;
  v_contact_id uuid;
  v_candidate_contact_ids uuid[];
  v_candidate_count integer;
  v_lead_id uuid;
  v_opportunity_id uuid;
  v_candidate_lead_ids uuid[];
  v_lead_count integer;
  v_open_opp_count integer;
  v_needs_review boolean := false;
  v_message_id uuid;
  v_locks bigint[];
  v_lock bigint;
begin
  -- Entrada: falha fechada antes de qualquer trava ou escrita. O wamid tem
  -- o formato e o limite do normalizador da YCloud (`wamid.` + até 512):
  -- no Postgres a repetição {m,n} vai só até 255, então formato e tamanho
  -- são duas regras.
  if p_provider_message_id is null or p_provider_message_id !~ '^\S{1,255}$'
     or (p_wa_message_id is not null and (p_wa_message_id !~ '^wamid\.[A-Za-z0-9._:=+/-]+$' or char_length(p_wa_message_id) > 518))
     or p_content_kind is null or p_content_kind not in (
       'text', 'image', 'video', 'audio', 'document', 'sticker', 'location', 'contacts',
       'interactive', 'button', 'reaction', 'order', 'request_welcome', 'template', 'unsupported', 'other')
     or (p_content_kind = 'text' and v_body is null)
     or char_length(coalesce(v_body, '')) > 4096
     or p_occurred_at is null
     or (p_phone_e164 is not null and p_phone_e164 !~ '^\+[1-9][0-9]{7,14}$')
     or (p_phone_e164 is null and p_bsuid_lookup is null) then
    raise exception 'invalid_outbound_message';
  end if;
  if p_bsuid_lookup is not null or p_bsuid_ciphertext is not null or p_bsuid_key_version is not null then
    if p_bsuid_lookup is null or jsonb_typeof(p_bsuid_lookup) <> 'object'
       or p_bsuid_ciphertext is null or p_bsuid_key_version is null
       or p_bsuid_key_version !~ '^[A-Za-z0-9_-]{1,32}$'
       or not (p_bsuid_lookup ? p_bsuid_key_version)
       or (select count(*) from jsonb_object_keys(p_bsuid_lookup)) > 8 then
      raise exception 'invalid_outbound_message';
    end if;
    for v_lookup_key in select jsonb_object_keys(p_bsuid_lookup) loop
      if v_lookup_key !~ '^[A-Za-z0-9_-]{1,32}$'
         or jsonb_typeof(p_bsuid_lookup -> v_lookup_key) <> 'string'
         or (p_bsuid_lookup ->> v_lookup_key) !~ '^[A-Za-z0-9+/]{43}=$' then
        raise exception 'invalid_outbound_message';
      end if;
    end loop;
    if p_bsuid_ciphertext !~ '^[A-Za-z0-9+/]+={0,2}$' or char_length(p_bsuid_ciphertext) > 700 then
      raise exception 'invalid_outbound_message';
    end if;
    v_blind := decode(p_bsuid_lookup ->> p_bsuid_key_version, 'base64');
    v_cipher := decode(p_bsuid_ciphertext, 'base64');
    if octet_length(v_blind) <> 32 or octet_length(v_cipher) not between 29 and 512 then
      raise exception 'invalid_outbound_message';
    end if;
  end if;

  if p_inbox_id is null then
    return jsonb_build_object('outcome', 'not_found');
  end if;

  -- Trava da entrada: uma execução de cada vez; a outra relê o estado final.
  select i.* into v_row
  from public.whatsapp_webhook_inbox i
  where i.id = p_inbox_id and i.environment = v_env
  for update;
  if not found then
    return jsonb_build_object('outcome', 'not_found');
  end if;
  if v_row.state = 'processed' then
    return jsonb_build_object('outcome', 'already_processed');
  end if;
  if v_row.state = 'failed' then
    return jsonb_build_object('outcome', 'terminal_failed');
  end if;
  if v_row.state <> 'processing' or p_claim_token is null or v_row.claim_token is distinct from p_claim_token then
    return jsonb_build_object('outcome', 'claim_lost');
  end if;
  v_now := clock_timestamp();
  if v_row.lease_until is null or v_row.lease_until <= v_now then
    return jsonb_build_object('outcome', 'claim_lost');
  end if;

  -- O canal da própria linha, no estado ATUAL (a mesma proteção da 2b2a):
  -- FOR SHARE faz uma mudança de estado concorrente esperar este efeito.
  select c.* into v_channel from public.whatsapp_channels c
  where c.id = v_row.channel_id and c.workspace_id = v_row.workspace_id
    and c.environment = v_row.environment and c.provider = v_row.provider
  for share;
  if v_channel.status is distinct from 'active' then
    return jsonb_build_object('outcome', case v_channel.status
      when 'paused' then 'channel_paused'
      when 'disconnected' then 'channel_disconnected'
      else 'channel_disabled' end);
  end if;
  -- Observação: modo de quando chegou OU o atual; nada é vinculado.
  v_observation := v_row.ingest_mode = 'observation' or v_channel.ingest_mode = 'observation';

  begin
    select r.outcome, r.ledger_id into v_reserve
    from private.whatsapp_effect_ledger_reserve(v_row.id, 'message.outbound_observed') r;
    if v_reserve.outcome = 'conflict' then
      raise exception 'effect_conflict';
    end if;
    if v_reserve.outcome = 'duplicate' then
      update public.whatsapp_webhook_inbox
      set state = 'processed', processed_at = v_now, claim_token = null, claimed_at = null, lease_until = null
      where id = v_row.id;
      return jsonb_build_object('outcome', 'duplicate');
    end if;

    -- Travas, sempre na mesma ordem: o id do provedor (a mesma chave da
    -- 2b2a), o wamid, o telefone (a mesma chave do simulador da A7) e o
    -- BSUID. Dois ecos da mesma mensagem esperam um pelo outro.
    v_locks := array[hashtextextended(v_row.channel_id::text || ':message:' || p_provider_message_id, 0)];
    if p_wa_message_id is not null then
      v_locks := v_locks || hashtextextended(v_row.channel_id::text || ':wamid:' || p_wa_message_id, 0);
    end if;
    if p_phone_e164 is not null then
      v_locks := v_locks || hashtextextended(v_row.channel_id::text || ':' || p_phone_e164, 0);
    end if;
    if v_blind is not null then
      v_locks := v_locks || hashtextextended(v_row.channel_id::text || ':bsuid:' || encode(v_blind, 'hex'), 0);
    end if;
    for v_lock in select l from unnest(v_locks) l order by l loop
      perform pg_advisory_xact_lock(v_lock);
    end loop;

    -- A mesma mensagem por outro evento (reentrega, ou echoes + created):
    -- converge para a mensagem existente, se for do mesmo destinatário.
    select m.* into v_by_provider from public.messages m
    where m.channel_id = v_row.channel_id and m.provider_message_id = p_provider_message_id;
    if p_wa_message_id is not null then
      select m.* into v_by_wamid from public.messages m
      where m.channel_id = v_row.channel_id and m.wa_message_id = p_wa_message_id;
    end if;
    if v_by_provider.id is not null and v_by_wamid.id is not null and v_by_provider.id <> v_by_wamid.id then
      raise exception 'message_conflict';
    end if;
    if v_by_provider.id is not null then
      v_existing := v_by_provider;
    else
      v_existing := v_by_wamid;
    end if;
    if v_existing.id is not null
       and (v_existing.direction <> 'outbound'
         or (v_existing.provider_message_id is not null and v_existing.provider_message_id <> p_provider_message_id)
         or (p_wa_message_id is not null and v_existing.wa_message_id is not null and v_existing.wa_message_id <> p_wa_message_id)) then
      raise exception 'message_conflict';
    end if;

    v_identity := private.whatsapp_resolve_inbound_identity(v_row, p_phone_e164, p_bsuid_lookup, v_blind, v_cipher, p_bsuid_key_version);

    if v_existing.id is not null then
      -- O destinatário tem de ser a identidade da conversa da mensagem
      -- existente (telefone e BSUID complementares dela convergem). Outro
      -- destinatário: conflito, e o bloco desfaz a identidade que a
      -- resolução acima tenha criado ou enriquecido.
      if v_identity.id is distinct from (select c.identity_id from public.conversations c where c.id = v_existing.conversation_id) then
        raise exception 'message_conflict';
      end if;
      update public.messages
      set provider_message_id = coalesce(provider_message_id, p_provider_message_id),
          provider = coalesce(provider, v_row.provider),
          wa_message_id = coalesce(wa_message_id, p_wa_message_id)
      where id = v_existing.id
        and (provider_message_id is null or (wa_message_id is null and p_wa_message_id is not null));
      update public.whatsapp_effect_ledger set message_id = v_existing.id where id = v_reserve.ledger_id;
      update public.whatsapp_webhook_inbox
      set state = 'processed', processed_at = v_now, claim_token = null, claimed_at = null, lease_until = null
      where id = v_row.id;
      return jsonb_build_object('outcome', 'duplicate');
    end if;

    select c.* into v_conversation from public.conversations c where c.identity_id = v_identity.id;

    if v_conversation.id is null then
      -- Vínculo só exato e único (a7-conversas.md §5–§7), pelo telefone;
      -- nunca cria nada e não acrescenta identificador ao contato.
      if not v_observation and v_identity.phone_e164 is not null then
        select ct.id into v_contact_id
        from public.contacts ct
        where ct.workspace_id = v_row.workspace_id and ct.merged_into_contact_id is null
          and ct.id in (
            select ci.contact_id from public.contact_identifiers ci
            where ci.workspace_id = v_row.workspace_id and ci.provider = 'whatsapp'
              and ci.external_id = substr(v_identity.phone_e164, 2)
          );

        if v_contact_id is null then
          select array_agg(distinct ct.id) into v_candidate_contact_ids
          from public.contacts ct
          join public.contact_phones cp on cp.contact_id = ct.id
          where ct.workspace_id = v_row.workspace_id and ct.merged_into_contact_id is null
            and cp.workspace_id = v_row.workspace_id and cp.value_normalized = v_identity.phone_e164;
          v_candidate_count := coalesce(array_length(v_candidate_contact_ids, 1), 0);
          if v_candidate_count = 1 then
            v_contact_id := v_candidate_contact_ids[1];
          elsif v_candidate_count > 1 then
            v_needs_review := true;
          end if;
        end if;

        if v_contact_id is not null then
          select array_agg(l.id) into v_candidate_lead_ids
          from public.leads l where l.workspace_id = v_row.workspace_id and l.contact_id = v_contact_id and l.status = 'ativo';
          v_lead_count := coalesce(array_length(v_candidate_lead_ids, 1), 0);
          if v_lead_count = 1 then
            v_lead_id := v_candidate_lead_ids[1];
            select count(*) into v_open_opp_count from public.opportunities o where o.lead_id = v_lead_id and o.status = 'open';
            if v_open_opp_count = 1 then
              select o.id into v_opportunity_id from public.opportunities o where o.lead_id = v_lead_id and o.status = 'open';
            elsif v_open_opp_count > 1 then
              v_needs_review := true;
            end if;
          elsif v_lead_count > 1 then
            v_needs_review := true;
          end if;
        end if;
      end if;

      -- Destinatário desconhecido (ou só BSUID): revisão humana.
      if not v_observation and v_contact_id is null then
        v_needs_review := true;
      end if;

      insert into public.conversations (
        workspace_id, channel_id, identity_id, wa_id, contact_id, lead_id, opportunity_id,
        needs_link_review, link_candidate_contact_ids, link_candidate_lead_ids, last_message_at
      )
      values (
        v_row.workspace_id, v_row.channel_id, v_identity.id, v_identity.phone_e164, v_contact_id, v_lead_id, v_opportunity_id,
        v_needs_review, coalesce(v_candidate_contact_ids, '{}'::uuid[]), coalesce(v_candidate_lead_ids, '{}'::uuid[]), p_occurred_at
      )
      returning * into v_conversation;
    elsif v_conversation.wa_id is null and v_identity.phone_e164 is not null then
      update public.conversations set wa_id = v_identity.phone_e164 where id = v_conversation.id
      returning * into v_conversation;
    end if;

    -- Saída do aplicativo: interna por definição da origem; o CRM não sabe
    -- quem operou o aparelho (sent_by nulo). Nunca chatbot sem correlação.
    insert into public.messages (
      workspace_id, conversation_id, channel_id, direction, origin, sender_classification,
      content_kind, body_text, provider, provider_message_id, wa_message_id, status, status_updated_at
    )
    values (
      v_row.workspace_id, v_conversation.id, v_row.channel_id, 'outbound', 'business_app', 'internal',
      p_content_kind, v_body, v_row.provider, p_provider_message_id, p_wa_message_id, 'sent', p_occurred_at
    )
    returning id into v_message_id;

    update public.conversations
    set last_message_at = greatest(coalesce(last_message_at, p_occurred_at), p_occurred_at)
    where id = v_conversation.id;

    insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id, metadata)
    values (
      v_row.workspace_id, null, 'message.observed', 'message', v_message_id,
      jsonb_build_object('conversation_id', v_conversation.id, 'source', 'whatsapp_webhook', 'origin', 'business_app')
    );

    update public.whatsapp_effect_ledger set message_id = v_message_id where id = v_reserve.ledger_id;

    update public.whatsapp_webhook_inbox
    set state = 'processed', processed_at = v_now, claim_token = null, claimed_at = null, lease_until = null
    where id = v_row.id;

    return jsonb_build_object(
      'outcome', 'applied',
      'message_id', v_message_id,
      'conversation_id', v_conversation.id
    );
  exception
    when raise_exception then
      -- Os conflitos desfazem o bloco (ledger, identidade, conversa,
      -- mensagem) e voltam como resultado; o resto propaga e desfaz tudo.
      if sqlerrm in ('identity_conflict', 'message_conflict', 'effect_conflict') then
        return jsonb_build_object('outcome', sqlerrm);
      end if;
      raise;
  end;
end;
$body$;

revoke all on function public.whatsapp_effect_outbound_observed(uuid, uuid, text, text, text, text, timestamptz, text, jsonb, text, text)
  from public, anon, authenticated;
grant execute on function public.whatsapp_effect_outbound_observed(uuid, uuid, text, text, text, text, timestamptz, text, jsonb, text, text)
  to service_role;

-- ---------------------------------------------------------------------
-- Ligar o envio: recusa explícita em observação. Corpo copiado da
-- 20261109130000; o único desvio é o bloco observation_mode.
-- ---------------------------------------------------------------------

create or replace function public.whatsapp_enable_channel_send(p_channel_id uuid, p_workspace_id uuid, p_actor_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $body$
declare
  v_env public.whatsapp_environment := private.require_whatsapp_environment();
  v_channel public.whatsapp_channels := private.whatsapp_lock_managed_channel(p_channel_id, p_workspace_id, p_actor_user_id, v_env);
begin
  -- Portão do provedor. O simulado segue como antes. O YCloud só no Preview;
  -- qualquer outro provedor (Meta, ou um futuro) fica recusado.
  if v_channel.provider = 'ycloud' then
    if v_env is distinct from 'preview'::public.whatsapp_environment
       or v_channel.environment is distinct from 'preview'::public.whatsapp_environment then
      raise exception 'provider_send_not_available';
    end if;
  elsif v_channel.provider <> 'simulated' then
    raise exception 'provider_send_not_available';
  end if;
  if v_channel.status <> 'active' then
    raise exception 'invalid_channel_state';
  end if;
  -- Canal em observação nunca envia: volta a 'full' antes (a regra da tabela
  -- também recusa, mas com um erro genérico).
  if v_channel.ingest_mode = 'observation' then
    raise exception 'observation_mode';
  end if;

  -- YCloud: a chave de API do MESMO canal, workspace, ambiente e provedor tem
  -- de existir. O segredo do webhook não habilita o envio.
  if v_channel.provider = 'ycloud' and not exists (
    select 1 from public.whatsapp_channel_credentials c
    where c.channel_id = v_channel.id
      and c.workspace_id = v_channel.workspace_id
      and c.environment = v_channel.environment
      and c.provider = v_channel.provider
      and c.purpose = 'api_key'
  ) then
    raise exception 'credential_not_found';
  end if;

  begin
    update public.whatsapp_channels set send_enabled = true where id = v_channel.id
    returning * into v_channel;
  exception when check_violation then
    raise exception 'invalid_channel_state';
  end;

  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id, metadata)
  values (
    p_workspace_id, p_actor_user_id, 'whatsapp.channel.send_enabled', 'whatsapp_channel', v_channel.id,
    jsonb_build_object('environment', v_env, 'provider', v_channel.provider)
  );

  return private.whatsapp_channel_safe_row(v_channel);
end;
$body$;

-- ---------------------------------------------------------------------
-- Mudança de identidade: em observação, concluída sem efeito. Corpo copiado
-- da 20261030160000; o único desvio é o bloco observation_skipped.
-- ---------------------------------------------------------------------

create or replace function public.whatsapp_effect_identity_change(
  p_inbox_id uuid,
  p_claim_token uuid,
  p_change text,
  p_occurred_at timestamptz,
  p_previous_phone_e164 text,
  p_previous_bsuid_lookup jsonb,
  p_previous_bsuid_key_version text,
  p_next_phone_e164 text,
  p_next_bsuid_lookup jsonb,
  p_next_bsuid_ciphertext text,
  p_next_bsuid_key_version text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $body$
declare
  v_env public.whatsapp_environment := private.require_whatsapp_environment();
  v_prev_blind bytea;
  v_next_blind bytea;
  v_next_cipher bytea;
  v_row public.whatsapp_webhook_inbox;
  v_channel public.whatsapp_channels;
  v_now timestamptz;
  v_reserve record;
  v_by_phone public.whatsapp_identities;
  v_by_bsuid public.whatsapp_identities;
  v_prev public.whatsapp_identities;
  v_next_by_phone public.whatsapp_identities;
  v_next_by_bsuid public.whatsapp_identities;
  v_conversation public.conversations;
  v_linked boolean := false;
  v_phone_changes boolean := false;
  v_bsuid_added boolean := false;
  v_review_marked boolean := false;
  v_locks bigint[] := '{}';
  v_lock bigint;
begin
  -- Entrada: falha fechada antes de qualquer trava ou escrita.
  if p_change is null or p_change not in ('phone_number', 'identity')
     or p_occurred_at is null or not isfinite(p_occurred_at)
     or (p_previous_phone_e164 is null and p_previous_bsuid_lookup is null)
     or (p_previous_phone_e164 is not null and p_previous_phone_e164 !~ '^\+[1-9][0-9]{7,14}$')
     or (p_next_phone_e164 is not null and p_next_phone_e164 !~ '^\+[1-9][0-9]{7,14}$')
     or (p_change = 'phone_number' and p_next_phone_e164 is null)
     or (p_change = 'identity' and (p_next_phone_e164 is not null or p_next_bsuid_lookup is not null
         or p_next_bsuid_ciphertext is not null or p_next_bsuid_key_version is not null)) then
    raise exception 'invalid_identity_change';
  end if;
  if p_previous_bsuid_lookup is not null or p_previous_bsuid_key_version is not null then
    v_prev_blind := private.whatsapp_identity_change_blind(p_previous_bsuid_lookup, p_previous_bsuid_key_version);
  end if;
  if p_next_bsuid_lookup is not null or p_next_bsuid_ciphertext is not null or p_next_bsuid_key_version is not null then
    v_next_blind := private.whatsapp_identity_change_blind(p_next_bsuid_lookup, p_next_bsuid_key_version);
    if p_next_bsuid_ciphertext is null or p_next_bsuid_ciphertext !~ '^[A-Za-z0-9+/]+={0,2}$' or char_length(p_next_bsuid_ciphertext) > 700 then
      raise exception 'invalid_identity_change';
    end if;
    begin
      v_next_cipher := decode(p_next_bsuid_ciphertext, 'base64');
    exception when others then
      raise exception 'invalid_identity_change';
    end;
    if octet_length(v_next_cipher) not between 29 and 512 then
      raise exception 'invalid_identity_change';
    end if;
  end if;

  if p_inbox_id is null then
    return jsonb_build_object('outcome', 'not_found');
  end if;

  -- Trava da entrada: uma execução de cada vez; a outra relê o estado final.
  select i.* into v_row
  from public.whatsapp_webhook_inbox i
  where i.id = p_inbox_id and i.environment = v_env
  for update;
  if not found then
    return jsonb_build_object('outcome', 'not_found');
  end if;
  if v_row.state = 'processed' then
    return jsonb_build_object('outcome', 'already_processed');
  end if;
  if v_row.state = 'failed' then
    return jsonb_build_object('outcome', 'terminal_failed');
  end if;
  if v_row.state <> 'processing' or p_claim_token is null or v_row.claim_token is distinct from p_claim_token then
    return jsonb_build_object('outcome', 'claim_lost');
  end if;
  v_now := clock_timestamp();
  if v_row.lease_until is null or v_row.lease_until <= v_now then
    return jsonb_build_object('outcome', 'claim_lost');
  end if;

  -- O canal da própria linha, no estado ATUAL (a mesma proteção dos efeitos
  -- anteriores): FOR SHARE faz uma mudança de estado concorrente esperar
  -- este efeito.
  select c.* into v_channel from public.whatsapp_channels c
  where c.id = v_row.channel_id and c.workspace_id = v_row.workspace_id
    and c.environment = v_row.environment and c.provider = v_row.provider
  for share;
  if v_channel.status is distinct from 'active' then
    return jsonb_build_object('outcome', case v_channel.status
      when 'paused' then 'channel_paused'
      when 'disconnected' then 'channel_disconnected'
      else 'channel_disabled' end);
  end if;

  -- Observação (modo da entrada OU o atual): a troca de número ou de
  -- identidade não muda telefone, vínculo nem revisão. A entrada é concluída
  -- sem efeito; o resultado diz por quê.
  if v_row.ingest_mode = 'observation' or v_channel.ingest_mode = 'observation' then
    update public.whatsapp_webhook_inbox
    set state = 'processed', processed_at = v_now, claim_token = null, claimed_at = null, lease_until = null
    where id = v_row.id;
    return jsonb_build_object('outcome', 'observation_skipped');
  end if;

  begin
    select r.outcome, r.ledger_id into v_reserve
    from private.whatsapp_effect_ledger_reserve(v_row.id, 'contact.identity_changed') r;
    if v_reserve.outcome = 'conflict' then
      raise exception 'effect_conflict';
    end if;
    if v_reserve.outcome = 'duplicate' then
      update public.whatsapp_webhook_inbox
      set state = 'processed', processed_at = v_now, claim_token = null, claimed_at = null, lease_until = null
      where id = v_row.id;
      return jsonb_build_object('outcome', 'duplicate');
    end if;

    -- Travas, sempre na mesma ordem e com as mesmas chaves dos outros
    -- efeitos: telefone e BSUID anteriores e novos. Duas trocas que
    -- disputam um número ou um BSUID esperam uma pela outra.
    if p_previous_phone_e164 is not null then
      v_locks := v_locks || hashtextextended(v_row.channel_id::text || ':' || p_previous_phone_e164, 0);
    end if;
    if v_prev_blind is not null then
      v_locks := v_locks || hashtextextended(v_row.channel_id::text || ':bsuid:' || encode(v_prev_blind, 'hex'), 0);
    end if;
    if p_next_phone_e164 is not null then
      v_locks := v_locks || hashtextextended(v_row.channel_id::text || ':' || p_next_phone_e164, 0);
    end if;
    if v_next_blind is not null then
      v_locks := v_locks || hashtextextended(v_row.channel_id::text || ':bsuid:' || encode(v_next_blind, 'hex'), 0);
    end if;
    for v_lock in select distinct l from unnest(v_locks) l order by l loop
      perform pg_advisory_xact_lock(v_lock);
    end loop;
    -- A espera pode ter passado da lease: quem segura a trava da inbox não
    -- perde o token, mas o prazo combinado com o consumidor tem de valer.
    if v_row.lease_until <= clock_timestamp() then
      raise exception 'claim_lost';
    end if;

    -- Identidade anterior: só leitura, pelas mesmas regras da resolução
    -- dos outros efeitos, mas nunca criada nem enriquecida.
    if p_previous_phone_e164 is not null then
      select i.* into v_by_phone from public.whatsapp_identities i
      where i.channel_id = v_row.channel_id and i.phone_e164 = p_previous_phone_e164;
    end if;
    if v_prev_blind is not null then
      select i.* into v_by_bsuid from public.whatsapp_identities i
      where i.channel_id = v_row.channel_id
        and i.bsuid_blind_index is not null
        and p_previous_bsuid_lookup ? i.bsuid_key_version
        and i.bsuid_blind_index = decode(p_previous_bsuid_lookup ->> i.bsuid_key_version, 'base64');
    end if;
    if v_by_phone.id is not null and v_by_bsuid.id is not null and v_by_phone.id <> v_by_bsuid.id then
      raise exception 'identity_conflict';
    end if;
    if v_by_phone.id is not null then
      v_prev := v_by_phone;
    else
      v_prev := v_by_bsuid;
    end if;
    if v_prev.id is null then
      raise exception 'identity_not_found';
    end if;
    -- O telefone da anterior, quando veio, é o da identidade — ou já é o
    -- novo (a mesma troca, aplicada por outro evento). O BSUID da anterior,
    -- quando veio, é o da identidade.
    if p_previous_phone_e164 is not null and v_prev.phone_e164 is not null
       and v_prev.phone_e164 <> p_previous_phone_e164
       and not (p_change = 'phone_number' and v_prev.phone_e164 = p_next_phone_e164) then
      raise exception 'identity_conflict';
    end if;
    if v_prev_blind is not null and v_by_bsuid.id is null and v_prev.bsuid_blind_index is not null then
      raise exception 'identity_conflict';
    end if;

    select i.* into v_prev from public.whatsapp_identities i where i.id = v_prev.id for update;
    select c.* into v_conversation from public.conversations c where c.identity_id = v_prev.id for update;
    -- A auditoria referencia o workspace: a trava da chave vem aqui, para
    -- que nenhuma escrita abaixo espere depois da conferência seguinte.
    perform 1 from public.workspaces w where w.id = v_row.workspace_id for key share;
    -- As travas de linha podem esperar transações que não passam pelas
    -- travas consultivas, e a lease pode vencer nessa espera. Conferida de
    -- novo, com o relógio de agora, antes da primeira escrita, nos dois
    -- caminhos; o processed_at das execuções válidas usa este horário.
    v_now := clock_timestamp();
    if v_row.lease_until is null or v_row.lease_until <= v_now then
      raise exception 'claim_lost';
    end if;
    v_linked := v_conversation.contact_id is not null or v_conversation.lead_id is not null or v_conversation.opportunity_id is not null;

    if p_change = 'identity' then
      -- O provedor confirma a mudança, mas não diz qual é a identidade
      -- nova: nada é inventado nem apagado; a conversa vai para revisão.
      if v_conversation.id is not null and not v_conversation.needs_link_review then
        update public.conversations set needs_link_review = true where id = v_conversation.id;
        v_review_marked := true;
      end if;
      if v_review_marked then
        insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id, metadata)
        values (
          v_row.workspace_id, null, 'whatsapp.identity.review_required', 'whatsapp_identity', v_prev.id,
          jsonb_build_object('source', 'whatsapp_webhook', 'change', p_change, 'outcome', 'review_required',
                             'channel_id', v_row.channel_id, 'conversation_id', v_conversation.id, 'review_marked', true)
        );
      end if;
      update public.whatsapp_webhook_inbox
      set state = 'processed', processed_at = v_now, claim_token = null, claimed_at = null, lease_until = null
      where id = v_row.id;
      return jsonb_build_object('outcome', 'review_required', 'identity_id', v_prev.id);
    end if;

    -- phone_number: telefone e BSUID novos nunca podem ser de outra
    -- identidade, e um BSUID existente nunca é substituído.
    select i.* into v_next_by_phone from public.whatsapp_identities i
    where i.channel_id = v_row.channel_id and i.phone_e164 = p_next_phone_e164;
    if v_next_by_phone.id is not null and v_next_by_phone.id <> v_prev.id then
      raise exception 'identity_conflict';
    end if;
    if v_next_blind is not null then
      select i.* into v_next_by_bsuid from public.whatsapp_identities i
      where i.channel_id = v_row.channel_id
        and i.bsuid_blind_index is not null
        and p_next_bsuid_lookup ? i.bsuid_key_version
        and i.bsuid_blind_index = decode(p_next_bsuid_lookup ->> i.bsuid_key_version, 'base64');
      if v_next_by_bsuid.id is not null and v_next_by_bsuid.id <> v_prev.id then
        raise exception 'identity_conflict';
      end if;
      if v_next_by_bsuid.id is null then
        if v_prev.bsuid_blind_index is not null then
          raise exception 'identity_conflict';
        end if;
        v_bsuid_added := true;
      end if;
    end if;
    v_phone_changes := v_prev.phone_e164 is distinct from p_next_phone_e164;

    if v_phone_changes or v_bsuid_added then
      perform set_config('praxis.whatsapp_identity_phone_change', v_prev.id::text, true);
      update public.whatsapp_identities
      set phone_e164 = p_next_phone_e164,
          bsuid_blind_index = case when v_bsuid_added then v_next_blind else bsuid_blind_index end,
          bsuid_ciphertext = case when v_bsuid_added then v_next_cipher else bsuid_ciphertext end,
          bsuid_key_version = case when v_bsuid_added then p_next_bsuid_key_version else bsuid_key_version end
      where id = v_prev.id;
      perform set_config('praxis.whatsapp_identity_phone_change', '', true);

      -- A conversa continua a mesma e acompanha o número. Vinculada a
      -- cadastro comercial, vai para revisão: o contato pode continuar com
      -- o telefone antigo, e ele não é trocado aqui.
      if v_phone_changes and v_conversation.id is not null then
        update public.conversations
        set wa_id = p_next_phone_e164,
            needs_link_review = needs_link_review or v_linked
        where id = v_conversation.id;
        v_review_marked := v_linked and not v_conversation.needs_link_review;
      end if;

      insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id, metadata)
      values (
        v_row.workspace_id, null, 'whatsapp.identity.changed', 'whatsapp_identity', v_prev.id,
        jsonb_build_object('source', 'whatsapp_webhook', 'change', p_change, 'outcome', 'applied',
                           'channel_id', v_row.channel_id, 'conversation_id', v_conversation.id,
                           'phone_changed', v_phone_changes, 'bsuid_added', v_bsuid_added, 'review_marked', v_review_marked)
      );
      update public.whatsapp_webhook_inbox
      set state = 'processed', processed_at = v_now, claim_token = null, claimed_at = null, lease_until = null
      where id = v_row.id;
      return jsonb_build_object('outcome', 'applied', 'identity_id', v_prev.id);
    end if;

    update public.whatsapp_webhook_inbox
    set state = 'processed', processed_at = v_now, claim_token = null, claimed_at = null, lease_until = null
    where id = v_row.id;
    return jsonb_build_object('outcome', 'duplicate');
  exception
    when raise_exception then
      -- Conflitos, identidade ausente e lease vencida na espera desfazem o
      -- bloco (ledger, identidade, conversa, auditoria) e voltam como
      -- resultado; o resto propaga e desfaz tudo.
      if sqlerrm in ('identity_not_found', 'identity_conflict', 'effect_conflict', 'claim_lost') then
        return jsonb_build_object('outcome', sqlerrm);
      end if;
      raise;
  end;
end;
$body$;

-- Fim. Nenhum canal muda de modo nesta migration.
