import { createServerSupabaseClient } from "@/server/supabase/server";
import { DataLoadError } from "@/server/data/load-error";
import { getCalendarProvider, isOwnCalendar, type ProviderCalendar } from "@/server/calendar/provider";
import { loadFreshTokens } from "@/server/calendar/connection-context";

export type CalendarConnectionListItem = {
  id: string;
  userId: string;
  isMine: boolean;
  googleAccountEmail: string;
  calendarId: string | null;
  calendarSummary: string | null;
  status: "active" | "needs_reauth" | "disconnected";
  createdAt: string;
};

/** Conexões do ambiente atual: as próprias e, para owner/admin, as do
 * workspace. Nunca traz token (a RPC não os projeta). */
export async function listCalendarConnections(workspaceId: string): Promise<CalendarConnectionListItem[]> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("list_calendar_connections", { p_workspace_id: workspaceId });
  if (error) throw new DataLoadError("as conexões de agenda", error);
  return (data as unknown as CalendarConnectionListItem[] | null) ?? [];
}

/** Situação da sincronização para o cartão de /integracoes: só datas e
 * contagens (sem e-mail, título ou texto de erro). `lastSuccessAt` é a última
 * leitura completa Google → CRM concluída; `failing` diz que a última
 * execução depois dela falhou; `othersFailing` só vem para owner/admin. */
export type CalendarSyncOverview = {
  connectionId: string | null;
  lastSuccessAt: string | null;
  failing: boolean;
  failedAt: string | null;
  attentionLinks: number;
  othersFailing: number | null;
};

export async function getCalendarSyncOverview(workspaceId: string): Promise<CalendarSyncOverview> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("get_calendar_sync_overview", { p_workspace_id: workspaceId });
  if (error) throw new DataLoadError("a situação da sincronização da agenda", error);
  return data as unknown as CalendarSyncOverview;
}

/** E-mail da conta Google da PRÓPRIA conexão (lido no banco pela sessão,
 * nunca do formulário); `null` se a conexão não é do usuário. */
export async function ownConnectionAccountEmail(params: { workspaceId: string; connectionId: string }): Promise<string | null> {
  const connections = await listCalendarConnections(params.workspaceId);
  const own = connections.find((c) => c.isMine && c.id === params.connectionId);
  return own ? own.googleAccountEmail : null;
}

/** Agendas que o usuário pode escolher, lidas no provedor com o token da
 * PRÓPRIA conexão: só as que pertencem à conta conectada (`isOwnCalendar`).
 * Vazio quando o provedor não está configurado. */
export async function listChoosableCalendars(params: {
  connectionId: string;
  workspaceId: string;
  actorUserId: string;
  accountEmail: string;
}): Promise<ProviderCalendar[]> {
  const provider = await getCalendarProvider();
  if (!provider) return [];
  const { accountEmail, ...context } = params;
  const tokens = await loadFreshTokens({ provider, ...context });
  const calendars = await provider.listCalendars(tokens.accessToken);
  return calendars.filter((c) => isOwnCalendar(c, accountEmail));
}
