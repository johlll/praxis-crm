-- Central de Integrações — situação da sincronização do Google Agenda
-- (docs/decisoes/central-integracoes.md, "Google Agenda").
--
-- Leitura SOMENTE de datas e contagens para o cartão de /integracoes:
--   * a última sincronização Google → CRM concluída com sucesso da PRÓPRIA
--     conexão (`calendar_sync_state.last_run_at`, gravado só no fim de uma
--     execução completa, por finish_calendar_sync);
--   * se a última execução falhou depois disso (`last_error_at`, apagado a
--     cada sucesso) — sem o texto do erro;
--   * quantos compromissos da própria conexão precisam de atenção ou estão
--     com envio ao Google falho/incerto;
--   * para owner/admin (`calendar.manage`), quantas OUTRAS conexões do
--     escritório estão com falha (leitura OU envio, mesmo critério do
--     cartão pessoal) — só a contagem, sem nome nem e-mail.
--
-- Mesmo recorte de list_calendar_connections: ambiente autenticado do
-- chamador (cabeçalho assinado), conexões não desconectadas, membro ativo.
-- Nada é escrito; nenhuma tabela ganha GRANT.

create function public.get_calendar_sync_overview(p_workspace_id uuid)
returns jsonb
language plpgsql
security definer
stable
set search_path = ''
as $body$
declare
  v_actor uuid := auth.uid();
  v_env public.calendar_environment := private.require_request_environment();
  v_role public.membership_role;
  v_conn public.calendar_connections;
  v_state public.calendar_sync_state;
  v_attention integer := 0;
  v_others_failing integer := null;
begin
  if v_actor is null then
    raise exception 'authentication_required';
  end if;

  select role into v_role from public.memberships m
  where m.workspace_id = p_workspace_id and m.user_id = v_actor and m.status = 'active';
  if v_role is null then
    raise exception 'workspace_not_found';
  end if;

  select * into v_conn from public.calendar_connections c
  where c.workspace_id = p_workspace_id and c.user_id = v_actor
    and c.environment = v_env and c.status <> 'disconnected';

  if v_conn.id is not null and v_conn.calendar_id is not null then
    -- Só o estado da agenda ESCOLHIDA hoje: o de uma agenda anterior não vale.
    select * into v_state from public.calendar_sync_state s
    where s.connection_id = v_conn.id and s.calendar_id = v_conn.calendar_id and s.environment = v_env;

    select count(*)::int into v_attention from public.calendar_event_links l
    where l.connection_id = v_conn.id and l.environment = v_env and l.activity_id is not null
      and (l.status = 'needs_attention' or (l.status = 'linked' and l.sync_state in ('failed', 'uncertain')));
  end if;

  if v_role in ('owner', 'admin') then
    -- Mesmo critério do cartão pessoal: falha na leitura do Google (última
    -- execução) OU algum compromisso com envio ao Google falho/incerto ou
    -- precisando de atenção.
    select count(*)::int into v_others_failing
    from public.calendar_connections c
    where c.workspace_id = p_workspace_id and c.environment = v_env and c.status = 'active'
      and c.user_id <> v_actor
      and (
        exists (select 1 from public.calendar_sync_state s
                where s.connection_id = c.id and s.calendar_id = c.calendar_id
                  and s.environment = v_env and s.last_error_at is not null)
        or exists (select 1 from public.calendar_event_links l
                   where l.connection_id = c.id and l.environment = v_env and l.activity_id is not null
                     and (l.status = 'needs_attention' or (l.status = 'linked' and l.sync_state in ('failed', 'uncertain'))))
      );
  end if;

  return jsonb_build_object(
    'connectionId', v_conn.id,
    'lastSuccessAt', v_state.last_run_at,
    'failing', v_state.last_error_at is not null,
    'failedAt', v_state.last_error_at,
    'attentionLinks', v_attention,
    'othersFailing', v_others_failing
  );
end;
$body$;

comment on function public.get_calendar_sync_overview(uuid) is
  'Cartão do Google Agenda em /integracoes: datas e contagens da sincronização da própria conexão (e falhas das outras, em contagem, para owner/admin). Sem tokens, e-mails, títulos ou texto de erro.';

revoke all on function public.get_calendar_sync_overview(uuid) from public;
grant execute on function public.get_calendar_sync_overview(uuid) to authenticated;
revoke execute on function public.get_calendar_sync_overview(uuid) from anon;
