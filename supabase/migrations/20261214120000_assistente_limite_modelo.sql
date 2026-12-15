-- Assistente com modelo pago (OpenAI): limite diário de chamadas por escritório.
--
-- Cada mensagem enviada ao Assistente, quando o ambiente liga o modelo pago, custa uma chamada à OpenAI.
-- O teto de gasto do painel da OpenAI pode demorar a refletir o consumo, então o Praxis também conta.
-- Antes de chamar o modelo, o servidor do app reserva uma chamada aqui. Se a conta do dia já chegou ao
-- limite, a reserva é recusada e o modelo NÃO é chamado.
--
--   * `public.assistant_model_calls`: uma linha por escritório e dia (UTC), com o número de reservas.
--   * `public.assistant_reserve_model_call(workspace, pessoa, limite)`: reserva atômica. Devolve true se
--     coube e false se o limite do dia já foi atingido. Duas chamadas simultâneas nunca passam juntas do
--     limite.
--
-- EXCLUSIVA DO SERVIDOR (service_role): nenhuma sessão de usuário a executa, então um membro não consegue
-- gastar a cota do escritório fora do Assistente nem escolher o limite. O servidor envia o escritório e a
-- pessoa da sessão já validada e o limite da configuração do ambiente; aqui se confere de novo que a pessoa
-- é membro ativo daquele escritório.
--
-- Só guarda contagem: nenhuma mensagem, nome ou resposta do modelo é gravada. Nada anterior é alterado.

create table public.assistant_model_calls (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  day date not null,
  calls integer not null default 0 check (calls >= 0),
  updated_at timestamptz not null default now(),
  primary key (workspace_id, day)
);

comment on table public.assistant_model_calls is
  'Contagem diária (UTC) de chamadas do Assistente ao modelo pago, por escritório. Sem conteúdo.';

-- Trancada: RLS ligada e nenhuma policy; só a função abaixo (SECURITY DEFINER) lê e grava.
alter table public.assistant_model_calls enable row level security;
revoke all on table public.assistant_model_calls from public, anon, authenticated;

create function public.assistant_reserve_model_call(p_workspace_id uuid, p_user_id uuid, p_daily_limit integer)
returns boolean
language plpgsql
security definer
volatile
set search_path = ''
as $body$
declare
  v_day date := (now() at time zone 'utc')::date;
  v_calls integer;
begin
  if p_workspace_id is null or p_user_id is null then
    raise exception 'invalid_arguments';
  end if;

  -- Mesmos papéis que podem usar o Assistente (consulta), membro ativo do escritório.
  if not exists (
    select 1 from public.memberships m
    where m.workspace_id = p_workspace_id and m.user_id = p_user_id and m.status = 'active'
      and m.role = any (array['owner', 'admin', 'manager', 'lawyer', 'sales', 'viewer']::public.membership_role[])
  ) then
    raise exception 'insufficient_permission';
  end if;

  if p_daily_limit is null or p_daily_limit < 1 then
    return false;
  end if;

  insert into public.assistant_model_calls as m (workspace_id, day, calls)
  values (p_workspace_id, v_day, 1)
  on conflict (workspace_id, day) do update
    set calls = m.calls + 1, updated_at = now()
    where m.calls < p_daily_limit
  returning m.calls into v_calls;

  return v_calls is not null;
end;
$body$;

comment on function public.assistant_reserve_model_call(uuid, uuid, integer) is
  'Reserva uma chamada do Assistente ao modelo pago no dia (UTC). false = limite diário atingido; o modelo não deve ser chamado.';

-- ACL final: somente service_role (e o dono postgres). anon, authenticated e PUBLIC não executam.
revoke all on function public.assistant_reserve_model_call(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.assistant_reserve_model_call(uuid, uuid, integer) to service_role;
