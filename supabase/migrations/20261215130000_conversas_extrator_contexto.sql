-- Conversas + IA — EXTRATOR: contexto autorizado para produzir propostas ao aplicador.
--
-- Decisões em docs/decisoes/conversas-extrator.md. Uma única função de LEITURA, só do processamento interno
-- (service_role) e só para escritório com autorização de LEITURA vigente (status_extractor_read_grants: uma linha
-- por escritório, com validade): sem ela, ou vencida, a função recusa com extractor_disabled. A leitura é SEPARADA
-- do portão do aplicador (status_track_automation_gate): o extrator pode ler e propor com o aplicador fechado
-- (nenhuma mudança de status). Nada aqui grava, envia mensagem ou muda status.
--
-- O que entrega (da conversa pedida, DESTE escritório):
--   * situação do atendimento: estado, versão e pausa;
--   * o caso SÓ quando inequívoco (vínculo persistido ou caso único do contato, a mesma regra do aplicador) e
--     ganho, com estado, versão, pausa e roteiro (etapas, posição e se estão concluídas); senão, o motivo;
--   * as últimas mensagens (no máximo 50), em ordem, com: id, autor calculado pelo banco (cliente, escritório,
--     outro — a mesma classificação do aplicador), tipo de conteúdo, texto (cortado em 1.500 caracteres, com
--     `text_truncated` verdadeiro quando houve corte) e se a mensagem é elegível no tempo para cada trilha
--     (veredito da #358 contra a decisão humana da trilha).
-- O que NÃO entrega: horários, telefones, nomes, identidade do remetente, papel, permissão, chave ou qualquer
-- dado de outra conversa ou escritório. O extrator não recebe nada que possa repassar como "fato" de tempo,
-- identidade ou autoridade.

-- Autorização de LEITURA do extrator, POR ESCRITÓRIO e COM VALIDADE. Nasce vazia (nenhum escritório lê); autorizar
-- é inserir uma linha por comando direto no banco (como o portão do aplicador: não há função de API). Validade de no
-- máximo 30 dias; antes do início (enabled_at no futuro) ou vencida, vale como fechada. Revogar = apagar a linha (ou deixar vencer).
create table public.status_extractor_read_grants (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  activation_ref text not null,
  enabled_at timestamptz not null default now(),
  expires_at timestamptz not null,
  constraint status_extractor_read_grants_activation_ref check (activation_ref ~ '^\S{3,200}$'),
  constraint status_extractor_read_grants_validity check (
    expires_at > enabled_at and expires_at <= enabled_at + interval '30 days'
  )
);

comment on table public.status_extractor_read_grants is
  'Conversas + IA (extrator): autorização de LEITURA do extrator, uma linha por escritório, com validade (máx. 30 dias). Nasce vazia; autorizar exige activation_ref e só se faz por comando direto no banco (não há função de API). Sem linha vigente para o escritório, get_status_automation_context recusa com extractor_disabled. Independente do portão do aplicador: autorizado aqui e fechado lá, o extrator lê e propõe, e nada é aplicado.';

alter table public.status_extractor_read_grants enable row level security;
alter table public.status_extractor_read_grants force row level security;
revoke all on table public.status_extractor_read_grants from public, anon, authenticated, service_role;

create function public.get_status_automation_context(
  p_workspace_id uuid,
  p_conversation_id uuid,
  p_limit integer default 30
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $body$
declare
  v_conv public.conversations;
  v_att public.status_tracks;
  v_cp public.status_tracks;
  v_opp public.opportunities;
  v_plan public.case_service_plans;
  v_resolution jsonb;
  v_case jsonb;
  v_reason text;
  v_messages jsonb;
begin
  -- Autorização de leitura VIGENTE para este escritório (a hora é a do banco): já começou e ainda não venceu.
  -- Início no futuro = ainda fechada; vencida = fechada.
  if not exists (
    select 1 from public.status_extractor_read_grants g
    where g.workspace_id = p_workspace_id and g.enabled_at <= now() and g.expires_at > now()
  ) then
    raise exception 'extractor_disabled';
  end if;
  if p_workspace_id is null or p_conversation_id is null or p_limit is null or p_limit < 1 or p_limit > 50 then
    raise exception 'invalid_request';
  end if;

  select * into v_conv from public.conversations where id = p_conversation_id and workspace_id = p_workspace_id;
  if v_conv.id is null then
    raise exception 'target_not_found';
  end if;
  if v_conv.contact_id is not null and private.privacy_contact_anonymized(v_conv.contact_id) then
    raise exception 'contact_anonymized';
  end if;

  select * into v_att from public.status_tracks where conversation_id = v_conv.id and track = 'attendance';

  -- Caso: a mesma regra do aplicador (vínculo persistido ou caso único do contato; ganho).
  if v_conv.contact_id is null or v_conv.needs_link_review then
    v_reason := 'conversation_link_unresolved';
  else
    v_resolution := private.conversation_case_resolution(v_conv.id, 'owner', null);
    if coalesce((v_resolution ->> 'case_count')::int, 0) = 0 then
      v_reason := 'no_case';
    elsif (v_resolution ->> 'default_opportunity_id') is null
          or not ((v_resolution ->> 'default_source') = 'linked' or (v_resolution ->> 'case_count')::int = 1) then
      v_reason := 'ambiguous_case';
    else
      select * into v_opp from public.opportunities
      where id = (v_resolution ->> 'default_opportunity_id')::uuid and workspace_id = p_workspace_id;
      if v_opp.status <> 'won' then
        v_reason := 'opportunity_not_won';
      elsif private.privacy_opportunity_anonymized(v_opp.id) then
        v_reason := 'contact_anonymized';
      end if;
    end if;
  end if;

  if v_reason is null then
    select * into v_cp from public.status_tracks where opportunity_id = v_opp.id and track = 'case_progress';
    select * into v_plan from public.case_service_plans where opportunity_id = v_opp.id and status = 'active';
    v_case := jsonb_build_object(
      'opportunity_id', v_opp.id,
      'status', coalesce(v_cp.case_progress_status::text, 'nao_informado'),
      'version', coalesce(v_cp.version, 0),
      'paused', coalesce(v_cp.automation_paused, false),
      'plan', case when v_plan.id is null then null else jsonb_build_object(
        'current_step_id', v_plan.current_step_id,
        'steps', coalesce((
          select jsonb_agg(jsonb_build_object('step_id', s.id, 'position', s.position, 'name', s.name,
                                              'completed', s.completed_at is not null) order by s.position)
          from public.case_service_plan_steps s where s.plan_id = v_plan.id), '[]'::jsonb)) end
    );
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'message_id', m.id,
           'author', case private.status_track_automation_message_kind(m)
                       when 'client_message' then 'client' when 'client_file' then 'client'
                       when 'office_message' then 'office' else 'other' end,
           'content_kind', m.content_kind,
           'text', left(m.body_text, 1500),
           -- Corte explícito: o final omitido pode negar ou ressalvar o que aparece. Exatamente 1.500 caracteres
           -- é texto completo (não cortado); sem texto, nada foi cortado.
           'text_truncated', coalesce(char_length(m.body_text) > 1500, false),
           'eligible_attendance', private.message_origin_time_evidence_verdict(m.id, v_att.manual_decided_at) = 'eligible',
           'eligible_case', v_reason is null
                            and private.message_origin_time_evidence_verdict(m.id, v_cp.manual_decided_at) = 'eligible'
         ) order by m.created_at, m.id), '[]'::jsonb)
  into v_messages
  from (
    select * from public.messages x
    where x.workspace_id = p_workspace_id and x.conversation_id = v_conv.id
    order by x.created_at desc, x.id desc
    limit p_limit
  ) m;

  return jsonb_build_object(
    'workspace_id', p_workspace_id,
    'conversation_id', v_conv.id,
    'attendance', jsonb_build_object(
      'status', coalesce(v_att.attendance_status::text, 'nao_informado'),
      'version', coalesce(v_att.version, 0),
      'paused', coalesce(v_att.automation_paused, false)),
    'case', v_case,
    'case_unavailable_reason', v_reason,
    'messages', v_messages
  );
end;
$body$;

comment on function public.get_status_automation_context(uuid, uuid, integer) is
  'Conversas + IA (extrator): contexto de LEITURA para propor mudanças ao aplicador — situação do atendimento, caso só quando inequívoco e ganho (com roteiro), últimas mensagens com autor calculado pelo banco, texto cortado com sinal explícito de corte e elegibilidade temporal por trilha. Sem horários, telefones, nomes, papel ou permissão. Só service_role e só para escritório com autorização de leitura vigente em status_extractor_read_grants (independente do portão do aplicador).';

revoke all on function public.get_status_automation_context(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.get_status_automation_context(uuid, uuid, integer) to service_role;
