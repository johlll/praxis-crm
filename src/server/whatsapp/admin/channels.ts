import { randomBytes, randomUUID } from "node:crypto";

import { z } from "zod";

import { uuidSchema } from "@/lib/uuid";
import { createWhatsAppAdminSupabaseClient } from "@/server/whatsapp/admin/supabase";
import {
  decryptWhatsAppCredential,
  encryptWhatsAppCredential,
  type WhatsAppCredentialPurpose,
} from "@/server/whatsapp/credential-crypto";
import { getWhatsAppEnvironment, type WhatsAppEnvironment } from "@/server/whatsapp/environment";
import { resolveWhatsAppProvider, type WhatsAppProviderEnv } from "@/server/whatsapp/provider";
import type { WhatsAppProvider, WhatsAppProviderKind } from "@/server/whatsapp/provider/contract";

/**
 * Operações de canal de WhatsApp (B3.1). Só chamadas DEPOIS de a sessão ter
 * sido verificada e autorizada (`requirePermissionSafe('channel.manage')`):
 * `workspaceId` e `actorUserId` vêm dessa verificação, nunca do
 * formulário. As funções do banco revalidam papel, workspace e ambiente.
 *
 * Nada daqui devolve credencial, texto cifrado ou versão de chave: a
 * projeção segura é montada no banco e filtrada de novo aqui. A única
 * exceção são as leituras internas de credencial (fim do arquivo), que
 * exigem um contexto de canal resolvido aqui dentro.
 */

export type WhatsAppChannelStatus = "active" | "paused" | "disconnected" | "disabled";

/** `observation`: o canal só lê conversas — nada comercial é criado ou
 * vinculado e o envio fica desligado. */
export type WhatsAppIngestMode = "full" | "observation";

export type SafeWhatsAppChannel = {
  id: string;
  label: string;
  provider: WhatsAppProviderKind;
  environment: WhatsAppEnvironment;
  routingKey: string;
  displayPhoneNumber: string;
  isSimulator: boolean;
  status: WhatsAppChannelStatus;
  sendEnabled: boolean;
  ingestMode: WhatsAppIngestMode;
  statusChangedAt: string | null;
  createdAt: string;
  updatedAt: string;
  credentialPurposes: WhatsAppCredentialPurpose[];
};

/** Códigos simbólicos que as funções do banco levantam. Qualquer outra
 * falha vira `unknown` — a mensagem original nunca é repassada. */
export const WHATSAPP_CHANNEL_ERROR_CODES = [
  "whatsapp_environment_required",
  "actor_required",
  "insufficient_permission",
  "channel_not_found",
  "channel_routing_key_taken",
  "invalid_channel_state",
  "invalid_channel_label",
  "invalid_routing_key",
  "invalid_display_phone_number",
  "invalid_channel_data",
  "invalid_credential",
  "credential_purpose_not_allowed",
  "channel_environment_mismatch",
  "channel_context_untrusted",
  "channel_context_mismatch",
  "provider_mismatch",
  "credential_not_found",
  "whatsapp_provider_unavailable",
  "provider_send_not_available",
  "invalid_template",
  "invalid_ingest_mode",
  "observation_mode",
] as const;

export type WhatsAppChannelErrorCode = (typeof WHATSAPP_CHANNEL_ERROR_CODES)[number] | "unknown";

export class WhatsAppChannelStoreError extends Error {
  constructor(public readonly code: WhatsAppChannelErrorCode) {
    super(code);
    this.name = "WhatsAppChannelStoreError";
  }
}

const KNOWN = new Set<string>(WHATSAPP_CHANNEL_ERROR_CODES);

export function toChannelStoreError(error: { message?: string } | null | undefined): WhatsAppChannelStoreError {
  const message = error?.message ?? "";
  return new WhatsAppChannelStoreError(KNOWN.has(message) ? (message as WhatsAppChannelErrorCode) : "unknown");
}

const safeRowSchema = z.object({
  id: uuidSchema,
  label: z.string(),
  provider: z.enum(["simulated", "ycloud", "meta"]),
  environment: z.enum(["production", "preview"]),
  routing_key: z.string(),
  display_phone_number: z.string(),
  is_simulator: z.boolean(),
  status: z.enum(["active", "paused", "disconnected", "disabled"]),
  send_enabled: z.boolean(),
  ingest_mode: z.enum(["full", "observation"]),
  status_changed_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  credential_purposes: z.array(z.enum(["api_key", "webhook_secret"])),
});

/** Monta o canal SÓ com os campos conhecidos: um campo novo que o banco
 * passe a devolver não atravessa para a aplicação sem revisão. */
export function mapSafeChannel(row: unknown): SafeWhatsAppChannel {
  const parsed = safeRowSchema.safeParse(row);
  if (!parsed.success) throw new WhatsAppChannelStoreError("unknown");
  const r = parsed.data;
  if (r.environment !== getWhatsAppEnvironment()) throw new WhatsAppChannelStoreError("channel_environment_mismatch");
  return {
    id: r.id,
    label: r.label,
    provider: r.provider,
    environment: r.environment,
    routingKey: r.routing_key,
    displayPhoneNumber: r.display_phone_number,
    isSimulator: r.is_simulator,
    status: r.status,
    sendEnabled: r.send_enabled,
    ingestMode: r.ingest_mode,
    statusChangedAt: r.status_changed_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    credentialPurposes: r.credential_purposes,
  };
}

type Actor = { workspaceId: string; actorUserId: string };
type ChannelRef = Actor & { channelId: string };

export async function adminListWhatsAppChannels(params: Actor): Promise<SafeWhatsAppChannel[]> {
  const admin = createWhatsAppAdminSupabaseClient();
  const { data, error } = await admin.rpc("whatsapp_list_channels", {
    p_workspace_id: params.workspaceId,
    p_actor_user_id: params.actorUserId,
  });
  if (error) throw toChannelStoreError(error);
  if (!Array.isArray(data)) throw new WhatsAppChannelStoreError("unknown");
  return data.map(mapSafeChannel);
}

export async function adminGetWhatsAppChannelState(params: ChannelRef): Promise<SafeWhatsAppChannel> {
  const admin = createWhatsAppAdminSupabaseClient();
  const { data, error } = await admin.rpc("whatsapp_get_channel_state", {
    p_channel_id: params.channelId,
    p_workspace_id: params.workspaceId,
    p_actor_user_id: params.actorUserId,
  });
  if (error) throw toChannelStoreError(error);
  return mapSafeChannel(data);
}

/**
 * Canal SIMULADO, com um segredo simulado de webhook gerado aqui, cifrado
 * com a AAD do próprio canal e gravado na mesma transação. O segredo em
 * claro só existe nesta função e nunca é devolvido.
 */
export async function adminCreateSimulatedWhatsAppChannel(
  params: Actor & { label: string; routingKey: string; displayPhoneNumber: string },
): Promise<SafeWhatsAppChannel> {
  const channelId = randomUUID();
  const encrypted = encryptWhatsAppCredential(randomBytes(32).toString("base64url"), {
    environment: getWhatsAppEnvironment(),
    workspaceId: params.workspaceId,
    channelId,
    provider: "simulated",
    purpose: "webhook_secret",
  });

  const admin = createWhatsAppAdminSupabaseClient();
  const { data, error } = await admin.rpc("whatsapp_create_simulated_channel", {
    p_channel_id: channelId,
    p_workspace_id: params.workspaceId,
    p_actor_user_id: params.actorUserId,
    p_label: params.label,
    p_routing_key: params.routingKey,
    p_display_phone_number: params.displayPhoneNumber,
    p_webhook_secret_ciphertext: encrypted.ciphertextBase64,
    p_key_version: encrypted.keyVersion,
  });
  if (error) throw toChannelStoreError(error);
  return mapSafeChannel(data);
}

export type CreatedYCloudWhatsAppChannel = SafeWhatsAppChannel & { webhookRouteId: string };

const createdRouteSchema = z.object({ webhook_route_id: uuidSchema });

/**
 * Canal YCLOUD (docs/decisoes/b3-whatsapp-real.md §28.17), sem interface e sem
 * nenhuma chamada à YCloud. Provedor fixo; ambiente SÓ o do servidor (o banco
 * confere com o cabeçalho assinado); `workspaceId` e `actorUserId` vêm da
 * verificação de `channel.manage`, e o banco revalida owner/admin.
 *
 * A chave de API entra aqui em texto puro e sai cifrada: o banco só recebe o
 * texto cifrado, com a AAD do próprio canal. O segredo do webhook nasce
 * PROVISÓRIO (aleatório, nunca exibido): o segredo real só existe depois que o
 * endpoint é criado na YCloud, que precisa da URL, que leva o
 * `webhookRouteId` devolvido aqui — e o segredo real entra depois por
 * `adminStoreWhatsAppChannelCredential`. O canal nasce pausado e sem envio.
 *
 * O `webhookRouteId` é devolvido UMA vez, aqui; nenhuma listagem o traz.
 */
export async function adminCreateYCloudWhatsAppChannel(
  params: Actor & { label: string; routingKey: string; displayPhoneNumber: string; apiKey: string },
): Promise<CreatedYCloudWhatsAppChannel> {
  // Falha fechada também para a chamada controlada, sem sessão: só com a YCloud
  // habilitada neste ambiente (`WHATSAPP_PROVIDER=ycloud`).
  if (resolveWhatsAppProvider({ channelProvider: "ycloud" }).status !== "enabled") {
    throw new WhatsAppChannelStoreError("whatsapp_provider_unavailable");
  }
  const channelId = randomUUID();
  const context = { environment: getWhatsAppEnvironment(), workspaceId: params.workspaceId, channelId, provider: "ycloud" as const };
  const webhookSecret = encryptWhatsAppCredential(randomBytes(32).toString("base64url"), { ...context, purpose: "webhook_secret" });
  const apiKey = encryptWhatsAppCredential(params.apiKey, { ...context, purpose: "api_key" });

  const admin = createWhatsAppAdminSupabaseClient();
  const { data, error } = await admin.rpc("whatsapp_create_ycloud_channel", {
    p_channel_id: channelId,
    p_workspace_id: params.workspaceId,
    p_actor_user_id: params.actorUserId,
    p_label: params.label,
    p_routing_key: params.routingKey,
    p_display_phone_number: params.displayPhoneNumber,
    p_webhook_secret_ciphertext: webhookSecret.ciphertextBase64,
    p_webhook_secret_key_version: webhookSecret.keyVersion,
    p_api_key_ciphertext: apiKey.ciphertextBase64,
    p_api_key_key_version: apiKey.keyVersion,
  });
  if (error) throw toChannelStoreError(error);
  const route = createdRouteSchema.safeParse(data);
  if (!route.success) throw new WhatsAppChannelStoreError("unknown");
  return { ...mapSafeChannel(data), webhookRouteId: route.data.webhook_route_id };
}

export async function adminUpdateWhatsAppChannelSettings(
  params: ChannelRef & { label: string; displayPhoneNumber: string },
): Promise<SafeWhatsAppChannel> {
  const admin = createWhatsAppAdminSupabaseClient();
  const { data, error } = await admin.rpc("whatsapp_update_channel_settings", {
    p_channel_id: params.channelId,
    p_workspace_id: params.workspaceId,
    p_actor_user_id: params.actorUserId,
    p_label: params.label,
    p_display_phone_number: params.displayPhoneNumber,
  });
  if (error) throw toChannelStoreError(error);
  return mapSafeChannel(data);
}

type StateRpc =
  | "whatsapp_pause_channel"
  | "whatsapp_reactivate_channel"
  | "whatsapp_disable_channel_send"
  | "whatsapp_enable_channel_send";

async function changeState(rpc: StateRpc, params: ChannelRef): Promise<SafeWhatsAppChannel> {
  const admin = createWhatsAppAdminSupabaseClient();
  const { data, error } = await admin.rpc(rpc, {
    p_channel_id: params.channelId,
    p_workspace_id: params.workspaceId,
    p_actor_user_id: params.actorUserId,
  });
  if (error) throw toChannelStoreError(error);
  return mapSafeChannel(data);
}

export const adminPauseWhatsAppChannel = (params: ChannelRef) => changeState("whatsapp_pause_channel", params);
export const adminReactivateWhatsAppChannel = (params: ChannelRef) => changeState("whatsapp_reactivate_channel", params);
export const adminDisableWhatsAppChannelSend = (params: ChannelRef) => changeState("whatsapp_disable_channel_send", params);
/** B3.3 (§28.20): liga o envio de canal ATIVO, simulado ou YCloud de Preview com `api_key`; o banco recusa o resto (YCloud em Production, Meta, outros papéis, sem chave). */
export const adminEnableWhatsAppChannelSend = (params: ChannelRef) => changeState("whatsapp_enable_channel_send", params);

/** Modo de observação (owner/admin, auditado): ir para `observation` desliga
 * o envio na mesma transação; voltar para `full` NÃO religa o envio. */
export async function adminSetWhatsAppChannelIngestMode(
  params: ChannelRef & { mode: WhatsAppIngestMode },
): Promise<SafeWhatsAppChannel> {
  const admin = createWhatsAppAdminSupabaseClient();
  const { data, error } = await admin.rpc("whatsapp_set_channel_ingest_mode", {
    p_channel_id: params.channelId,
    p_workspace_id: params.workspaceId,
    p_actor_user_id: params.actorUserId,
    p_mode: params.mode,
  });
  if (error) throw toChannelStoreError(error);
  return mapSafeChannel(data);
}

const templateRowSchema = z.object({
  id: uuidSchema,
  channel_id: uuidSchema,
  name: z.string(),
  language: z.string(),
  category: z.enum(["utility", "marketing", "authentication"]),
  status: z.enum(["approved", "pending", "rejected", "paused", "disabled"]),
  param_count: z.number().int(),
});

export type SafeWhatsAppTemplate = {
  id: string;
  channelId: string;
  name: string;
  language: string;
  category: "utility" | "marketing" | "authentication";
  status: "approved" | "pending" | "rejected" | "paused" | "disabled";
  paramCount: number;
};

/**
 * Cadastra ou atualiza o espelho de um template do canal (B3.3). Sem interface:
 * é a operação que o futuro espelho de revisões do provedor vai usar. Aceita a
 * categoria FINAL, nunca a pretendida; só `utility` aprovado sai (§28.18).
 */
export async function adminUpsertWhatsAppTemplate(
  params: ChannelRef & {
    name: string;
    language: string;
    category: SafeWhatsAppTemplate["category"];
    status: SafeWhatsAppTemplate["status"];
    bodyText: string;
    paramCount: number;
  },
): Promise<SafeWhatsAppTemplate> {
  const admin = createWhatsAppAdminSupabaseClient();
  const { data, error } = await admin.rpc("whatsapp_upsert_template", {
    p_channel_id: params.channelId,
    p_workspace_id: params.workspaceId,
    p_actor_user_id: params.actorUserId,
    p_name: params.name,
    p_language: params.language,
    p_category: params.category,
    p_status: params.status,
    p_body_text: params.bodyText,
    p_param_count: params.paramCount,
  });
  if (error) throw toChannelStoreError(error);
  const parsed = templateRowSchema.safeParse(data);
  if (!parsed.success) throw new WhatsAppChannelStoreError("unknown");
  const r = parsed.data;
  return { id: r.id, channelId: r.channel_id, name: r.name, language: r.language, category: r.category, status: r.status, paramCount: r.param_count };
}

/**
 * Substitui uma credencial de um canal já cadastrado (por exemplo, o segredo
 * real do webhook, que a YCloud só entrega depois de criar o endpoint). Provedor
 * e ambiente vêm do estado do canal confirmado pelo banco para este ator, nunca
 * do chamador. O valor só existe aqui, em memória: cifrado antes do banco e
 * jamais devolvido. A RPC é a mesma da B3.1.
 */
export async function adminStoreWhatsAppChannelCredential(
  params: ChannelRef & { purpose: WhatsAppCredentialPurpose; secret: string },
): Promise<SafeWhatsAppChannel> {
  const channel = await adminGetWhatsAppChannelState(params);
  if (channel.id !== params.channelId) throw new WhatsAppChannelStoreError("channel_context_mismatch");
  const encrypted = encryptWhatsAppCredential(params.secret, {
    environment: channel.environment,
    workspaceId: params.workspaceId,
    channelId: channel.id,
    provider: channel.provider,
    purpose: params.purpose,
  });
  const admin = createWhatsAppAdminSupabaseClient();
  const { data, error } = await admin.rpc("whatsapp_store_channel_credential", {
    p_channel_id: channel.id,
    p_workspace_id: params.workspaceId,
    p_actor_user_id: params.actorUserId,
    p_purpose: params.purpose,
    p_ciphertext: encrypted.ciphertextBase64,
    p_key_version: encrypted.keyVersion,
  });
  if (error) throw toChannelStoreError(error);
  return mapSafeChannel(data);
}

// ---------------------------------------------------------------------
// Contexto confiável do canal e leitura interna de credenciais
// ---------------------------------------------------------------------

declare const resolvedChannelBrand: unique symbol;

/**
 * Identidade completa de um canal, obtida SÓ por resolução interna:
 *  - `adminResolveManagedWhatsAppChannel` (sessão já autorizada: o banco
 *    confere papel, workspace e ambiente);
 *  - `adminResolveWhatsAppWebhookChannel` (webhook: pela routing key, no
 *    ambiente autenticado).
 * Um objeto montado à mão — com valores do formulário, por exemplo — não é
 * aceito: o tipo tem marca, e a execução confere o registro abaixo.
 */
export type ResolvedWhatsAppChannelContext = Readonly<{
  channelId: string;
  workspaceId: string;
  environment: WhatsAppEnvironment;
  provider: WhatsAppProviderKind;
  routingKey: string;
}> & { readonly [resolvedChannelBrand]: true };

const resolvedContexts = new WeakSet<object>();

function resolvedContext(fields: {
  channelId: string;
  workspaceId: string;
  environment: WhatsAppEnvironment;
  provider: WhatsAppProviderKind;
  routingKey: string;
}): ResolvedWhatsAppChannelContext {
  const context = Object.freeze({ ...fields }) as ResolvedWhatsAppChannelContext;
  resolvedContexts.add(context);
  return context;
}

function isResolvedContext(value: unknown): value is ResolvedWhatsAppChannelContext {
  return typeof value === "object" && value !== null && resolvedContexts.has(value);
}

/** Para outros módulos do servidor (a caixa de entrada, B3.2b): só o objeto
 * criado pela resolução interna passa — nunca uma cópia ou um objeto
 * montado à mão. */
export function isTrustedWhatsAppChannelContext(value: unknown): value is ResolvedWhatsAppChannelContext {
  return isResolvedContext(value);
}

/** Canal administrado pela sessão: `workspaceId` e `actorUserId` vêm da
 * verificação da sessão; o banco confere papel, workspace e ambiente. */
export async function adminResolveManagedWhatsAppChannel(
  params: ChannelRef,
): Promise<{ channel: SafeWhatsAppChannel; context: ResolvedWhatsAppChannelContext }> {
  const channel = await adminGetWhatsAppChannelState(params);
  if (channel.id !== params.channelId) throw new WhatsAppChannelStoreError("channel_context_mismatch");
  return {
    channel,
    context: resolvedContext({
      channelId: channel.id,
      workspaceId: params.workspaceId,
      environment: channel.environment,
      provider: channel.provider,
      routingKey: channel.routingKey,
    }),
  };
}

const credentialRowSchema = z.object({
  channel_id: uuidSchema,
  workspace_id: uuidSchema,
  environment: z.enum(["production", "preview"]),
  provider: z.enum(["simulated", "ycloud", "meta"]),
  routing_key: z.string(),
  purpose: z.enum(["api_key", "webhook_secret"]),
  ciphertext: z.string(),
  key_version: z.string(),
});

/**
 * Lê e decifra uma credencial, para uso INTERNO do servidor. Nunca expor o
 * retorno em resposta de ação, log ou erro.
 *
 * Antes do banco: contexto resolvido internamente, ambiente atual e
 * `adapter.kind === canal.provider`. O banco recebe a identidade inteira do
 * canal e recusa qualquer divergência. Antes de decifrar: a linha devolvida
 * tem de ser exatamente a do contexto (canal, workspace, ambiente, provedor,
 * routing key e propósito). A AAD é montada do CONTEXTO, nunca da linha.
 */
export async function adminReadWhatsAppChannelCredential(params: {
  channel: ResolvedWhatsAppChannelContext;
  adapter: WhatsAppProvider;
  purpose: WhatsAppCredentialPurpose;
}): Promise<string | null> {
  const { channel, adapter, purpose } = params;
  if (!isResolvedContext(channel)) throw new WhatsAppChannelStoreError("channel_context_untrusted");
  if (channel.environment !== getWhatsAppEnvironment()) throw new WhatsAppChannelStoreError("channel_environment_mismatch");
  if (!adapter || adapter.kind !== channel.provider) throw new WhatsAppChannelStoreError("provider_mismatch");

  const admin = createWhatsAppAdminSupabaseClient();
  const { data, error } = await admin.rpc("whatsapp_get_channel_credential", {
    p_channel_id: channel.channelId,
    p_workspace_id: channel.workspaceId,
    p_provider: channel.provider,
    p_routing_key: channel.routingKey,
    p_purpose: purpose,
  });
  if (error) throw toChannelStoreError(error);
  if (!Array.isArray(data)) throw new WhatsAppChannelStoreError("unknown");
  if (data.length === 0) return null;
  if (data.length > 1) throw new WhatsAppChannelStoreError("channel_context_mismatch");

  const parsed = credentialRowSchema.safeParse(data[0]);
  if (!parsed.success) throw new WhatsAppChannelStoreError("unknown");
  const row = parsed.data;
  if (row.provider !== channel.provider || row.provider !== adapter.kind) {
    throw new WhatsAppChannelStoreError("provider_mismatch");
  }
  if (
    row.channel_id !== channel.channelId ||
    row.workspace_id !== channel.workspaceId ||
    row.environment !== channel.environment ||
    row.routing_key !== channel.routingKey ||
    row.purpose !== purpose
  ) {
    throw new WhatsAppChannelStoreError("channel_context_mismatch");
  }

  return decryptWhatsAppCredential(row.ciphertext, row.key_version, {
    environment: channel.environment,
    workspaceId: channel.workspaceId,
    channelId: channel.channelId,
    provider: channel.provider,
    purpose,
  });
}

/**
 * Prepara uma chamada ao provedor do canal: escolhe o adaptador pelo
 * provedor GRAVADO no canal (a variável de ambiente só habilita) e só então
 * lê a credencial. Vale, antes de qualquer banco adicional ou rede:
 * `adapter.kind === canal.provider === credencial.provider`.
 */
export async function adminPrepareWhatsAppChannelCall(params: {
  channel: ResolvedWhatsAppChannelContext;
  purpose: WhatsAppCredentialPurpose;
  env?: WhatsAppProviderEnv | undefined;
}): Promise<{ adapter: WhatsAppProvider; credential: string }> {
  if (!isResolvedContext(params.channel)) throw new WhatsAppChannelStoreError("channel_context_untrusted");
  const resolution = resolveWhatsAppProvider({ channelProvider: params.channel.provider, env: params.env });
  if (resolution.status !== "enabled") throw new WhatsAppChannelStoreError("whatsapp_provider_unavailable");

  const credential = await adminReadWhatsAppChannelCredential({
    channel: params.channel,
    adapter: resolution.provider,
    purpose: params.purpose,
  });
  if (credential === null) throw new WhatsAppChannelStoreError("credential_not_found");
  return { adapter: resolution.provider, credential };
}

const webhookRowSchema = z.object({
  channel_id: uuidSchema,
  workspace_id: uuidSchema,
  environment: z.enum(["production", "preview"]),
  provider: z.enum(["simulated", "ycloud", "meta"]),
  routing_key: z.string(),
  status: z.enum(["active", "paused", "disconnected"]),
  ciphertext: z.string(),
  key_version: z.string(),
});

export type ResolvedWhatsAppWebhookChannel = {
  adapter: WhatsAppProvider;
  channel: ResolvedWhatsAppChannelContext;
  status: "active" | "paused" | "disconnected";
  webhookSecret: string;
};

/**
 * Resolução do canal para o WEBHOOK (a rota real é da B3.2): pelo
 * identificador de roteamento que o provedor manda, no ambiente
 * autenticado, numa única consulta que devolve canal + segredo do webhook
 * (nunca a chave de API). Sem ator: o workspace vem da linha do canal, e a
 * AAD da cifra amarra o segredo a essa mesma identidade. O segredo
 * devolvido serve só para conferir a assinatura; o contexto resolvido é o
 * que as etapas seguintes usam.
 *
 * Provedor não habilitado → recusado antes do banco.
 */
export async function adminResolveWhatsAppWebhookChannel(params: {
  provider: WhatsAppProviderKind;
  routingKey: string;
  env?: WhatsAppProviderEnv | undefined;
}): Promise<ResolvedWhatsAppWebhookChannel | null> {
  const resolution = resolveWhatsAppProvider({ channelProvider: params.provider, env: params.env });
  if (resolution.status !== "enabled") throw new WhatsAppChannelStoreError("whatsapp_provider_unavailable");
  const adapter = resolution.provider;
  if (adapter.kind !== params.provider) throw new WhatsAppChannelStoreError("provider_mismatch");
  if (typeof params.routingKey !== "string" || params.routingKey.length === 0 || params.routingKey.length > 128) {
    return null;
  }

  const admin = createWhatsAppAdminSupabaseClient();
  const { data, error } = await admin.rpc("whatsapp_resolve_webhook_channel", {
    p_provider: params.provider,
    p_routing_key: params.routingKey,
  });
  if (error) throw toChannelStoreError(error);
  if (!Array.isArray(data)) throw new WhatsAppChannelStoreError("unknown");
  if (data.length === 0) return null;
  if (data.length > 1) throw new WhatsAppChannelStoreError("channel_context_mismatch");

  const parsed = webhookRowSchema.safeParse(data[0]);
  if (!parsed.success) throw new WhatsAppChannelStoreError("unknown");
  const row = parsed.data;
  if (row.environment !== getWhatsAppEnvironment()) throw new WhatsAppChannelStoreError("channel_environment_mismatch");
  if (row.provider !== params.provider || row.provider !== adapter.kind) {
    throw new WhatsAppChannelStoreError("provider_mismatch");
  }
  if (row.routing_key !== params.routingKey) throw new WhatsAppChannelStoreError("channel_context_mismatch");

  const channel = resolvedContext({
    channelId: row.channel_id,
    workspaceId: row.workspace_id,
    environment: row.environment,
    provider: row.provider,
    routingKey: row.routing_key,
  });
  const webhookSecret = decryptWhatsAppCredential(row.ciphertext, row.key_version, {
    environment: channel.environment,
    workspaceId: channel.workspaceId,
    channelId: channel.channelId,
    provider: channel.provider,
    purpose: "webhook_secret",
  });
  return { adapter, channel, status: row.status, webhookSecret };
}

/**
 * Chave de API para UM envio humano (B3.3, §28.19). Pede e decifra
 * EXCLUSIVAMENTE `api_key`: o segredo do webhook não é solicitado, lido nem
 * decifrado aqui, e nenhum resolvedor do webhook participa.
 *
 * `channelId`, `provider` e `routingKey` vêm do `begin` da outbox (o banco os
 * leu da própria intenção); o chamador não os fornece. O contexto confiável é
 * montado aqui com o ambiente autenticado, e `whatsapp_get_channel_credential`
 * confere no banco canal + workspace + ambiente + provedor + routing key: qualquer
 * divergência é recusada e canal sem envio habilitado e ativo devolve vazio.
 * Sem `channelId` (banco anterior à migration), falha fechada, sem outro
 * resolvedor. Nunca há chave global, do formulário ou do cliente. O retorno
 * nunca pode ir para log, erro ou resposta.
 */
export async function adminReadWhatsAppSendCredential(params: {
  workspaceId: string;
  channelId: string | null;
  provider: WhatsAppProviderKind;
  routingKey: string;
  env?: WhatsAppProviderEnv | undefined;
}): Promise<string> {
  const channelId = uuidSchema.safeParse(params.channelId);
  if (!channelId.success) throw new WhatsAppChannelStoreError("channel_not_found");
  const channel = resolvedContext({
    channelId: channelId.data,
    workspaceId: params.workspaceId,
    environment: getWhatsAppEnvironment(),
    provider: params.provider,
    routingKey: params.routingKey,
  });
  const { credential } = await adminPrepareWhatsAppChannelCall({ channel, purpose: "api_key", env: params.env });
  return credential;
}

const routeRowSchema = z.object({
  channel_id: uuidSchema,
  workspace_id: uuidSchema,
  environment: z.enum(["production", "preview"]),
  provider: z.enum(["simulated", "ycloud", "meta"]),
  routing_key: z.string().min(1).max(128),
  status: z.enum(["active", "paused", "disconnected"]),
});

/**
 * Resolução do canal para a ROTA do webhook (B3.2c): pelo localizador
 * público e opaco (`webhook_route_id`, UUID aleatório do canal), no ambiente
 * autenticado. A routing key real sai do banco e só é usada aqui dentro: ela
 * nunca vem da URL. Em seguida, a resolução da B3.1 devolve o segredo do
 * webhook por essa routing key, e as duas linhas têm de ser o mesmo canal.
 *
 * Localizador que não é UUID → `null` sem banco. Provedor não habilitado →
 * recusado antes do banco.
 */
export async function adminResolveWhatsAppWebhookRoute(params: {
  provider: WhatsAppProviderKind;
  webhookRouteId: string;
  env?: WhatsAppProviderEnv | undefined;
}): Promise<ResolvedWhatsAppWebhookChannel | null> {
  const resolution = resolveWhatsAppProvider({ channelProvider: params.provider, env: params.env });
  if (resolution.status !== "enabled") throw new WhatsAppChannelStoreError("whatsapp_provider_unavailable");
  const parsedId = uuidSchema.safeParse(params.webhookRouteId);
  if (!parsedId.success) return null;
  const webhookRouteId = parsedId.data.toLowerCase();

  const admin = createWhatsAppAdminSupabaseClient();
  const { data, error } = await admin.rpc("whatsapp_resolve_webhook_route", {
    p_provider: params.provider,
    p_webhook_route_id: webhookRouteId,
  });
  if (error) throw toChannelStoreError(error);
  if (!Array.isArray(data)) throw new WhatsAppChannelStoreError("unknown");
  if (data.length === 0) return null;
  if (data.length > 1) throw new WhatsAppChannelStoreError("channel_context_mismatch");

  const parsed = routeRowSchema.safeParse(data[0]);
  if (!parsed.success) throw new WhatsAppChannelStoreError("channel_context_mismatch");
  const row = parsed.data;
  if (row.environment !== getWhatsAppEnvironment()) throw new WhatsAppChannelStoreError("channel_environment_mismatch");
  if (row.provider !== params.provider) throw new WhatsAppChannelStoreError("provider_mismatch");

  const resolved = await adminResolveWhatsAppWebhookChannel({ provider: row.provider, routingKey: row.routing_key, env: params.env });
  if (!resolved) return null;
  if (resolved.channel.channelId !== row.channel_id || resolved.channel.workspaceId !== row.workspace_id) {
    throw new WhatsAppChannelStoreError("channel_context_mismatch");
  }
  return resolved;
}
