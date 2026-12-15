-- Conversas + IA — EXTRATOR: reserva do LOTE antes de qualquer chamada ao modelo.
--
-- Decisões em docs/decisoes/conversas-extrator.md ("Uma chamada por lote"). A proteção fica no Praxis, não na
-- deduplicação do Inngest (que não vale para funções com agrupamento): antes de chamar o modelo, o extrator reserva o
-- lote aqui; só quem consegue a reserva chama.
--
-- LOTE = a conversa + a mensagem mais recente que o validador aceitaria como evidência (calculada no CRM, entre as
-- mensagens enviadas ao modelo). Consequências:
--   * duas execuções simultâneas do mesmo lote: a trava consultiva por conversa as enfileira; a segunda encontra a
--     reserva da primeira e não chama;
--   * reentrega de uma mensagem já absorvida pelo agrupamento: o contexto atual tem o mesmo lote (ou um mais novo já
--     reservado) e não chama;
--   * mensagem NOVA que pode servir de evidência: lote mais recente que todos os reservados, nova análise;
--   * lote igual ou MAIS ANTIGO que um reservado (por exemplo, a mais recente deixou de ser elegível) não chama.
--
-- Estados (só códigos e ids; nenhum texto de mensagem, nenhuma resposta do modelo):
--   claimed   reservado; a chamada está para acontecer ou aconteceu sem registro do fim (queda do processo) —
--             tratado como analisado, sem nova chamada automática;
--   completed o modelo respondeu (answered) ou respondeu fora do formato (invalid_output);
--   uncertain a chamada saiu e falhou sem resposta (call_failed: tempo esgotado, rede) — o provedor pode ter
--             processado; não há nova chamada automática para o mesmo lote;
--   released  falha comprovadamente ANTES de o provedor processar (not_sent): a reserva é liberada e o mesmo lote
--             pode ser reservado de novo.
--
-- Só o processamento interno (service_role) executa as funções; a tabela não tem acesso direto para ninguém.
-- Registro técnico de controle, como `status_track_idempotency_keys`: some em cascata com a conversa e com a
-- mensagem, e nada é gravado para contato anonimizado.

create table public.status_extractor_batches (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  conversation_id uuid not null,
  latest_message_id uuid not null,
  -- Ordem do lote: a mesma do contexto (created_at, id da mensagem).
  latest_message_created_at timestamptz not null,
  candidate_count integer not null check (candidate_count between 1 and 50),
  extractor_ref text not null check (extractor_ref ~ '^[A-Za-z0-9._:-]{1,120}$'),
  state text not null check (state in ('claimed', 'completed', 'uncertain', 'released')),
  outcome text check (outcome in ('answered', 'invalid_output', 'call_failed', 'not_sent')),
  claim_count integer not null default 1 check (claim_count between 1 and 1000),
  claimed_at timestamptz not null default clock_timestamp(),
  finished_at timestamptz,
  constraint status_extractor_batches_lote_key unique (workspace_id, conversation_id, latest_message_id),
  constraint status_extractor_batches_conversation_fkey
    foreign key (workspace_id, conversation_id) references public.conversations (workspace_id, id) on delete cascade,
  constraint status_extractor_batches_message_fkey
    foreign key (workspace_id, latest_message_id) references public.messages (workspace_id, id) on delete cascade,
  constraint status_extractor_batches_state_shape check (
    (state = 'claimed' and outcome is null and finished_at is null)
    or (state = 'completed' and outcome in ('answered', 'invalid_output') and finished_at is not null)
    or (state = 'uncertain' and outcome = 'call_failed' and finished_at is not null)
    or (state = 'released' and outcome = 'not_sent' and finished_at is not null)
  )
);

create index status_extractor_batches_order_idx
  on public.status_extractor_batches (conversation_id, latest_message_created_at desc, latest_message_id desc)
  where state <> 'released';

comment on table public.status_extractor_batches is
  'Conversas + IA (extrator): reserva de cada lote antes da chamada ao modelo — uma chamada por lote (conversa + mensagem mais recente que pode servir de evidência). Só ids, contagem e códigos; nenhum texto. Some com a conversa e com a mensagem.';

alter table public.status_extractor_batches enable row level security;
alter table public.status_extractor_batches force row level security;
revoke all on table public.status_extractor_batches from public, anon, authenticated, service_role;

create function public.claim_status_extraction_batch(
  p_workspace_id uuid,
  p_conversation_id uuid,
  p_latest_message_id uuid,
  p_candidate_count integer,
  p_extractor_ref text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $body$
declare
  v_conv public.conversations;
  v_msg public.messages;
  v_prev public.status_extractor_batches;
  v_id uuid;
begin
  if p_workspace_id is null or p_conversation_id is null or p_latest_message_id is null
     or p_candidate_count is null or p_candidate_count < 1 or p_candidate_count > 50
     or p_extractor_ref is null or p_extractor_ref !~ '^[A-Za-z0-9._:-]{1,120}$' then
    raise exception 'invalid_request';
  end if;

  select * into v_conv from public.conversations where id = p_conversation_id and workspace_id = p_workspace_id;
  if v_conv.id is null then
    raise exception 'target_not_found';
  end if;
  if v_conv.contact_id is not null and private.privacy_contact_anonymized(v_conv.contact_id) then
    raise exception 'contact_anonymized';
  end if;
  select * into v_msg from public.messages
  where id = p_latest_message_id and workspace_id = p_workspace_id and conversation_id = v_conv.id;
  if v_msg.id is null then
    raise exception 'target_not_found';
  end if;

  -- Uma reserva por vez em cada conversa: execuções simultâneas esperam aqui, e a seguinte já enxerga a reserva
  -- gravada pela anterior (cada comando lê o estado confirmado mais recente).
  perform pg_advisory_xact_lock(hashtextextended('praxis.status_extractor_batch:' || v_conv.id::text, 0));

  -- Lote igual ou mais antigo que um já reservado (qualquer estado, menos liberado): sem nova chamada.
  select * into v_prev from public.status_extractor_batches b
  where b.workspace_id = p_workspace_id and b.conversation_id = v_conv.id and b.state <> 'released'
    and (b.latest_message_created_at, b.latest_message_id) >= (v_msg.created_at, v_msg.id)
  order by b.latest_message_created_at desc, b.latest_message_id desc
  limit 1;
  if v_prev.id is not null then
    return jsonb_build_object(
      'claimed', false,
      'reason', case when v_prev.latest_message_id = v_msg.id then 'same_batch' else 'newer_batch' end,
      'batch_id', v_prev.id,
      'state', v_prev.state);
  end if;

  insert into public.status_extractor_batches as b
    (workspace_id, conversation_id, latest_message_id, latest_message_created_at, candidate_count, extractor_ref, state)
  values (p_workspace_id, v_conv.id, v_msg.id, v_msg.created_at, p_candidate_count, p_extractor_ref, 'claimed')
  on conflict (workspace_id, conversation_id, latest_message_id) do update
    set state = 'claimed', outcome = null, finished_at = null, claimed_at = clock_timestamp(),
        candidate_count = excluded.candidate_count, extractor_ref = excluded.extractor_ref,
        claim_count = b.claim_count + 1
    where b.state = 'released'
  returning b.id into v_id;
  if v_id is null then
    raise exception 'batch_conflict';
  end if;
  return jsonb_build_object('claimed', true, 'batch_id', v_id);
end;
$body$;

comment on function public.claim_status_extraction_batch(uuid, uuid, uuid, integer, text) is
  'Conversas + IA (extrator): reserva o lote (conversa + mensagem mais recente que pode servir de evidência) antes da chamada ao modelo. Devolve claimed=true só para quem deve chamar; lote igual ou mais antigo que um reservado devolve claimed=false (same_batch/newer_batch). Só service_role.';

revoke all on function public.claim_status_extraction_batch(uuid, uuid, uuid, integer, text) from public, anon, authenticated;
grant execute on function public.claim_status_extraction_batch(uuid, uuid, uuid, integer, text) to service_role;

-- Fim da reserva. O estado vem do resultado (código), só a partir de `claimed`:
--   answered | invalid_output → completed; call_failed → uncertain; not_sent → released.
create function public.finish_status_extraction_batch(
  p_workspace_id uuid,
  p_batch_id uuid,
  p_outcome text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $body$
declare
  v_state text;
  v_b public.status_extractor_batches;
begin
  if p_workspace_id is null or p_batch_id is null
     or p_outcome is null or p_outcome not in ('answered', 'invalid_output', 'call_failed', 'not_sent') then
    raise exception 'invalid_request';
  end if;
  v_state := case p_outcome when 'call_failed' then 'uncertain' when 'not_sent' then 'released' else 'completed' end;

  update public.status_extractor_batches
  set state = v_state, outcome = p_outcome, finished_at = clock_timestamp()
  where id = p_batch_id and workspace_id = p_workspace_id and state = 'claimed'
  returning * into v_b;
  if v_b.id is null then
    select * into v_b from public.status_extractor_batches where id = p_batch_id and workspace_id = p_workspace_id;
    if v_b.id is null then
      raise exception 'target_not_found';
    end if;
    return jsonb_build_object('finished', false, 'state', v_b.state);
  end if;
  return jsonb_build_object('finished', true, 'state', v_b.state);
end;
$body$;

comment on function public.finish_status_extraction_batch(uuid, uuid, text) is
  'Conversas + IA (extrator): registra o fim de uma reserva de lote com um código (answered, invalid_output, call_failed, not_sent). Só a partir de claimed; not_sent libera o lote. Só service_role.';

revoke all on function public.finish_status_extraction_batch(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.finish_status_extraction_batch(uuid, uuid, text) to service_role;
