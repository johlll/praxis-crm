/**
 * @vitest-environment node
 *
 * WhatsApp em modo de observação (docs/decisoes/whatsapp-modo-observacao.md),
 * parte da aplicação:
 *  1. `inspectRouting` lê SÓ a conta e o número do escritório, no lugar fixo
 *     de cada tipo, e diz se o evento é de conversa (mensagem recebida fora de
 *     grupo, eco, status). Tipo que exige número e não o traz: recusado;
 *  2. antes de cifrar, a gravação confere o roteamento com o do canal. Evento
 *     de OUTRO número (ou, sendo da conta, de outra WABA) não é guardado: só
 *     soma um contador sem conteúdo e volta `discarded`;
 *  3. o banco recebe a marcação de conversa e pode descartar (fora do escopo
 *     da observação); `discarded` volta sem entrada na inbox.
 *
 * O banco é simulado: só se observa o que é pedido a ele. Tudo fictício.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { VerifiedWebhookBody } from "@/server/whatsapp/provider/contract";

import {
  agentEcho,
  body,
  businessAccountUpdated,
  bytes,
  FICT,
  historyInbound,
  historyProgressOnly,
  inboundGroup,
  inboundSystemNumberChange,
  inboundText,
  NOW_MS,
  phoneNumberQuality,
  signedHeaders,
  smbEcho,
  smbMessageCreated,
  statusUpdated,
  templateReviewed,
  unknownType,
} from "../support/ycloud-fixtures";

const { rpcMock } = vi.hoisted(() => ({ rpcMock: vi.fn() }));

vi.mock("@/server/whatsapp/admin/supabase", () => ({
  createWhatsAppAdminSupabaseClient: () => ({ rpc: rpcMock }),
}));

const loadInbox = () => import("@/server/whatsapp/inbox");

const channels = await import("@/server/whatsapp/admin/channels");
const { SimulatedWhatsAppProvider, signSimulatedWebhook, SIMULATED_SIGNATURE_HEADER } = await import(
  "@/server/whatsapp/provider/simulated"
);
const { YCloudWhatsAppProvider, ycloudRoutingKey } = await import("@/server/whatsapp/provider/ycloud");

const WS = "10000000-0000-0000-0000-000000000001";
const ACTOR = "20000000-0000-0000-0000-000000000001";
const CHANNEL = "33000000-0000-0000-0000-000000000069";
const INBOX_ID = "44000000-0000-0000-0000-000000000069";
const INBOX_KEY = Buffer.alloc(32, 9).toString("base64");
const SIM_SECRET = "segredo-simulado-ficticio-observacao";
const SIM_ROUTING = "sim-observacao-1";
const YC_ROUTING = ycloudRoutingKey(FICT.wabaId, FICT.businessPhone);
const OTHER_PHONE = "+12025550188";
const OTHER_WABA = "100000000000009";

function configure() {
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("WHATSAPP_ENV_SIGNING_KEY", "chave-de-teste-b3-whatsapp-0123456789");
  vi.stubEnv("WHATSAPP_INBOX_KEY_VERSIONS", JSON.stringify({ "1": INBOX_KEY }));
  vi.stubEnv("WHATSAPP_INBOX_ACTIVE_KEY_VERSION", "1");
  vi.stubEnv("WHATSAPP_INBOX_RETENTION_SECONDS", "3600");
}

function channelRow(provider: "simulated" | "ycloud", ingestMode: "full" | "observation" = "observation") {
  return {
    id: CHANNEL,
    label: "Canal fictício",
    provider,
    environment: "preview",
    routing_key: provider === "ycloud" ? YC_ROUTING : SIM_ROUTING,
    display_phone_number: FICT.businessPhone,
    is_simulator: provider === "simulated",
    status: "active",
    send_enabled: false,
    ingest_mode: ingestMode,
    status_changed_at: null,
    created_at: "2026-12-28T12:00:00Z",
    updated_at: "2026-12-28T12:00:00Z",
    credential_purposes: ["webhook_secret"],
  };
}

type RpcHandler = (args: Record<string, unknown>) => { data: unknown; error: unknown };
let handlers: Record<string, RpcHandler> = {};

beforeEach(() => {
  configure();
  handlers = {};
  rpcMock.mockReset();
  rpcMock.mockImplementation(async (name: string, args: Record<string, unknown>) => {
    const handler = handlers[name];
    if (!handler) return { data: null, error: { message: `rpc_nao_esperada:${name}` } };
    return handler(args);
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

async function managedContext(provider: "simulated" | "ycloud") {
  handlers.whatsapp_get_channel_state = () => ({ data: channelRow(provider), error: null });
  const { context, channel } = await channels.adminResolveManagedWhatsAppChannel({ channelId: CHANNEL, workspaceId: WS, actorUserId: ACTOR });
  rpcMock.mockClear();
  return { context, channel };
}

function verifyYCloud(event: unknown) {
  const raw = bytes(body(event));
  const result = new YCloudWhatsAppProvider().verifyWebhook({ rawBody: raw, headers: signedHeaders(raw), secret: FICT.secret, nowMs: NOW_MS });
  if (!result.ok) throw new Error(`assinatura recusada no teste: ${result.reason}`);
  return result.verified;
}

function verifySimulated(events: unknown[]) {
  const raw = bytes(JSON.stringify({ version: 1, events }));
  const headers = new Headers({ [SIMULATED_SIGNATURE_HEADER]: signSimulatedWebhook(raw, SIM_SECRET, Math.floor(NOW_MS / 1000)) });
  const result = new SimulatedWhatsAppProvider().verifyWebhook({ rawBody: raw, headers, secret: SIM_SECRET, nowMs: NOW_MS });
  if (!result.ok) throw new Error(`assinatura recusada no teste: ${result.reason}`);
  return result.verified;
}

const yRouting = (event: unknown) => new YCloudWhatsAppProvider().inspectRouting(verifyYCloud(event));
const withInbound = (patch: Record<string, unknown>) => ({
  ...inboundText,
  whatsappInboundMessage: { ...inboundText.whatsappInboundMessage, ...patch },
});
const storeCalls = () => rpcMock.mock.calls.filter(([name]) => name === "whatsapp_inbox_store");
const discardCalls = () => rpcMock.mock.calls.filter(([name]) => name === "whatsapp_inbox_record_discard");

/** Mensagem de grupo no formato PRÓPRIO da YCloud (tipo separado), fictícia. */
const GROUP_OWN_FORMAT = {
  id: "evt_ficticio_group_own_0001",
  type: "whatsapp.group.inbound_message.received",
  apiVersion: "v2",
  createTime: "2026-12-28T12:00:00.000Z",
  whatsappInboundMessage: {
    id: "650000000000000000000g01",
    wabaId: FICT.wabaId,
    from: FICT.customerPhone,
    to: FICT.businessPhone,
    groupId: "grupo-ficticio-0001",
    type: "text",
    text: { body: "Mensagem fictícia de grupo" },
  },
};

const SIM_INBOUND = {
  type: "message.inbound",
  id: "evt-sim-observacao-1",
  routingKey: SIM_ROUTING,
  messageId: "m1",
  occurredAt: "2026-12-28T12:00:00Z",
  from: FICT.customerPhone,
  text: "Olá, mensagem fictícia",
};

// ---------------------------------------------------------------------
// 1. Roteamento mínimo do YCloud
// ---------------------------------------------------------------------

describe("1. inspectRouting do YCloud", () => {
  it("mensagem recebida: conta + número de destino, de conversa", () => {
    expect(yRouting(inboundText)).toEqual({ ok: true, routing: { routingKey: YC_ROUTING, accountRef: null, conversation: true } });
  });

  it("mensagem de grupo: número exigido, mas fora da conversa", () => {
    expect(yRouting(inboundGroup)).toEqual({ ok: true, routing: { routingKey: YC_ROUTING, accountRef: null, conversation: false } });
    const semNumero = { ...inboundGroup, whatsappInboundMessage: { ...inboundGroup.whatsappInboundMessage, to: undefined } };
    expect(yRouting(semNumero)).toEqual({ ok: false, reason: "routing_required" });
  });

  it("mensagem de sistema (troca de número): número exigido, fora da conversa", () => {
    expect(yRouting(inboundSystemNumberChange)).toEqual({ ok: true, routing: { routingKey: YC_ROUTING, accountRef: null, conversation: false } });
  });

  it("eco e mensagem criada no aparelho: conta + número de origem, de conversa", () => {
    for (const event of [smbEcho, smbMessageCreated]) {
      expect(yRouting(event)).toEqual({ ok: true, routing: { routingKey: YC_ROUTING, accountRef: null, conversation: true } });
    }
  });

  it("status: conta + número de origem, de conversa", () => {
    expect(yRouting(statusUpdated("delivered"))).toEqual({ ok: true, routing: { routingKey: YC_ROUTING, accountRef: null, conversation: true } });
  });

  it("status de outro produto (bizType): número exigido, fora da conversa", () => {
    expect(yRouting(statusUpdated("delivered", { bizType: "marketing_ficticio" }, "evt_ficticio_status_biz"))).toEqual({
      ok: true,
      routing: { routingKey: YC_ROUTING, accountRef: null, conversation: false },
    });
    expect(yRouting(statusUpdated("delivered", { bizType: "marketing_ficticio", wabaId: undefined }, "evt_ficticio_status_biz2"))).toEqual({
      ok: false,
      reason: "routing_required",
    });
  });

  it("histórico com mensagem: número exigido, fora da conversa", () => {
    expect(yRouting(historyInbound)).toEqual({ ok: true, routing: { routingKey: YC_ROUTING, accountRef: null, conversation: false } });
    const semNumero = { ...historyInbound, whatsappInboundMessage: { ...historyInbound.whatsappInboundMessage, to: undefined } };
    expect(yRouting(semNumero)).toEqual({ ok: false, reason: "routing_required" });
  });

  it("evento da conta: só a WABA, fora da conversa", () => {
    expect(yRouting(businessAccountUpdated)).toEqual({ ok: true, routing: { routingKey: null, accountRef: FICT.wabaId, conversation: false } });
  });

  it("evento do número: número e WABA, fora da conversa", () => {
    expect(yRouting(phoneNumberQuality)).toEqual({ ok: true, routing: { routingKey: YC_ROUTING, accountRef: FICT.wabaId, conversation: false } });
  });

  it("lista fechada: grupo no formato próprio, eco de agente, modelo e tipo desconhecido não são aceitos", () => {
    for (const event of [GROUP_OWN_FORMAT, agentEcho, templateReviewed, unknownType]) {
      expect(yRouting(event)).toEqual({ ok: false, reason: "type_not_allowed" });
    }
  });

  it("histórico só de progresso (sem mensagem): destino não comprovado", () => {
    expect(yRouting(historyProgressOnly)).toEqual({ ok: false, reason: "routing_required" });
  });

  it("tipo de conversa sem conta ou sem número: recusado", () => {
    expect(yRouting(withInbound({ wabaId: undefined }))).toEqual({ ok: false, reason: "routing_required" });
    expect(yRouting(withInbound({ to: "não é telefone" }))).toEqual({ ok: false, reason: "routing_required" });
    expect(yRouting({ ...smbEcho, whatsappMessage: { ...smbEcho.whatsappMessage, from: undefined } })).toEqual({ ok: false, reason: "routing_required" });
  });

  it("evento da conta sem WABA válida: recusado", () => {
    for (const account of [{ id: "" }, { id: "conta inválida" }, {}]) {
      expect(yRouting({ ...businessAccountUpdated, whatsappBusinessAccount: account })).toEqual({ ok: false, reason: "routing_required" });
    }
  });

  it("corpo não verificado: recusado", () => {
    const fake = { copyBytes: () => bytes(body(inboundText)) } as unknown as VerifiedWebhookBody;
    expect(new YCloudWhatsAppProvider().inspectRouting(fake)).toEqual({ ok: false, reason: "unverified_body" });
  });
});

describe("2. inspectRouting do simulador", () => {
  it("mensagem recebida: a routing key do evento, de conversa", () => {
    expect(new SimulatedWhatsAppProvider().inspectRouting(verifySimulated([SIM_INBOUND]))).toEqual({
      ok: true,
      routing: { routingKey: SIM_ROUTING, accountRef: null, conversation: true },
    });
  });
});

// ---------------------------------------------------------------------
// 3. Gravação: outro número é descartado antes de cifrar
// ---------------------------------------------------------------------

describe("3. gravação com o roteamento conferido", () => {
  it("mensagem para OUTRO número: só o contador, nada guardado, nenhum conteúdo enviado ao banco", async () => {
    const { storeWhatsAppWebhookDelivery } = await loadInbox();
    handlers.whatsapp_inbox_record_discard = () => ({ data: { outcome: "discarded", reason: "other_number" }, error: null });
    const { context } = await managedContext("ycloud");
    const result = await storeWhatsAppWebhookDelivery({
      channel: context,
      adapter: new YCloudWhatsAppProvider(),
      verified: verifyYCloud(withInbound({ to: OTHER_PHONE })),
    });
    expect(result).toEqual({ outcome: "discarded", inboxId: null });
    expect(storeCalls()).toHaveLength(0);
    expect(discardCalls()).toHaveLength(1);
    const [[, args]] = discardCalls() as [[string, Record<string, unknown>]];
    expect(args).toEqual({ p_channel_id: CHANNEL, p_workspace_id: WS, p_provider: "ycloud", p_routing_key: YC_ROUTING, p_reason: "other_number" });
    const sent = JSON.stringify(rpcMock.mock.calls);
    for (const secret of [FICT.customerPhone, OTHER_PHONE, FICT.profileName, "fictícia"]) expect(sent).not.toContain(secret);
  });

  it("eco e status de OUTRO número: descartados", async () => {
    const { storeWhatsAppWebhookDelivery } = await loadInbox();
    handlers.whatsapp_inbox_record_discard = () => ({ data: { outcome: "discarded", reason: "other_number" }, error: null });
    const { context } = await managedContext("ycloud");
    const echo = { ...smbEcho, whatsappMessage: { ...smbEcho.whatsappMessage, from: OTHER_PHONE } };
    const status = statusUpdated("read", { wabaId: OTHER_WABA }, "evt_ficticio_status_outro");
    for (const event of [echo, status]) {
      const result = await storeWhatsAppWebhookDelivery({ channel: context, adapter: new YCloudWhatsAppProvider(), verified: verifyYCloud(event) });
      expect(result).toEqual({ outcome: "discarded", inboxId: null });
    }
    expect(storeCalls()).toHaveLength(0);
    expect(discardCalls()).toHaveLength(2);
  });

  it("evento da conta de OUTRA WABA: descartado; da própria WABA: guardado, fora da conversa", async () => {
    const { storeWhatsAppWebhookDelivery } = await loadInbox();
    handlers.whatsapp_inbox_record_discard = () => ({ data: { outcome: "discarded", reason: "other_number" }, error: null });
    handlers.whatsapp_inbox_store = () => ({ data: { outcome: "inserted", inbox_id: INBOX_ID }, error: null });
    const { context } = await managedContext("ycloud");
    const other = { ...businessAccountUpdated, whatsappBusinessAccount: { ...businessAccountUpdated.whatsappBusinessAccount, id: OTHER_WABA } };
    expect(
      await storeWhatsAppWebhookDelivery({ channel: context, adapter: new YCloudWhatsAppProvider(), verified: verifyYCloud(other) }),
    ).toEqual({ outcome: "discarded", inboxId: null });
    expect(
      await storeWhatsAppWebhookDelivery({ channel: context, adapter: new YCloudWhatsAppProvider(), verified: verifyYCloud(businessAccountUpdated) }),
    ).toEqual({ outcome: "inserted", inboxId: INBOX_ID });
    expect(storeCalls()).toHaveLength(1);
    expect(storeCalls()[0]![1]).toMatchObject({ p_conversation_event: false, p_provider_event_type: "whatsapp.business_account.updated" });
  });

  it("mensagem sem conta ou número: destino não comprovado, só o contador, nada guardado", async () => {
    const { storeWhatsAppWebhookDelivery } = await loadInbox();
    handlers.whatsapp_inbox_record_discard = () => ({ data: { outcome: "discarded", reason: "routing_unverified" }, error: null });
    const { context } = await managedContext("ycloud");
    const semNumero = { ...inboundGroup, whatsappInboundMessage: { ...inboundGroup.whatsappInboundMessage, to: undefined } };
    for (const event of [withInbound({ wabaId: undefined }), semNumero]) {
      expect(
        await storeWhatsAppWebhookDelivery({ channel: context, adapter: new YCloudWhatsAppProvider(), verified: verifyYCloud(event) }),
      ).toEqual({ outcome: "discarded", inboxId: null });
    }
    expect(storeCalls()).toHaveLength(0);
    expect(discardCalls().map(([, args]) => (args as Record<string, unknown>).p_reason)).toEqual(["routing_unverified", "routing_unverified"]);
  });

  it("tipo fora da lista fechada (grupo no formato próprio, eco de agente): só o contador, nada guardado", async () => {
    const { storeWhatsAppWebhookDelivery } = await loadInbox();
    handlers.whatsapp_inbox_record_discard = () => ({ data: { outcome: "discarded", reason: "type_not_allowed" }, error: null });
    const { context } = await managedContext("ycloud");
    for (const event of [GROUP_OWN_FORMAT, agentEcho]) {
      expect(
        await storeWhatsAppWebhookDelivery({ channel: context, adapter: new YCloudWhatsAppProvider(), verified: verifyYCloud(event) }),
      ).toEqual({ outcome: "discarded", inboxId: null });
    }
    expect(storeCalls()).toHaveLength(0);
    expect(discardCalls().map(([, args]) => (args as Record<string, unknown>).p_reason)).toEqual(["type_not_allowed", "type_not_allowed"]);
  });

  it("mensagem de sistema do próprio número: guardada, marcada como NÃO conversa", async () => {
    const { storeWhatsAppWebhookDelivery } = await loadInbox();
    handlers.whatsapp_inbox_store = () => ({ data: { outcome: "inserted", inbox_id: INBOX_ID }, error: null });
    const { context } = await managedContext("ycloud");
    await storeWhatsAppWebhookDelivery({ channel: context, adapter: new YCloudWhatsAppProvider(), verified: verifyYCloud(inboundSystemNumberChange) });
    expect(storeCalls()[0]![1]).toMatchObject({ p_conversation_event: false });
  });

  it("mensagem do próprio número: guardada, marcada como conversa; grupo, marcado como não conversa", async () => {
    const { storeWhatsAppWebhookDelivery } = await loadInbox();
    handlers.whatsapp_inbox_store = () => ({ data: { outcome: "inserted", inbox_id: INBOX_ID }, error: null });
    const { context } = await managedContext("ycloud");
    await storeWhatsAppWebhookDelivery({ channel: context, adapter: new YCloudWhatsAppProvider(), verified: verifyYCloud(inboundText) });
    await storeWhatsAppWebhookDelivery({ channel: context, adapter: new YCloudWhatsAppProvider(), verified: verifyYCloud(inboundGroup) });
    expect(storeCalls().map(([, args]) => (args as Record<string, unknown>).p_conversation_event)).toEqual([true, false]);
    expect(discardCalls()).toHaveLength(0);
  });

  it("o banco descarta fora do escopo da observação: volta discarded, sem entrada", async () => {
    const { storeWhatsAppWebhookDelivery } = await loadInbox();
    handlers.whatsapp_inbox_store = () => ({ data: { outcome: "discarded", reason: "out_of_scope" }, error: null });
    const { context } = await managedContext("ycloud");
    expect(
      await storeWhatsAppWebhookDelivery({ channel: context, adapter: new YCloudWhatsAppProvider(), verified: verifyYCloud(inboundGroup) }),
    ).toEqual({ outcome: "discarded", inboxId: null });
  });

  it("resposta do banco fora do formato: falha fechada", async () => {
    const { storeWhatsAppWebhookDelivery } = await loadInbox();
    handlers.whatsapp_inbox_store = () => ({ data: { outcome: "discarded", reason: "qualquer" }, error: null });
    const { context } = await managedContext("ycloud");
    await expect(
      storeWhatsAppWebhookDelivery({ channel: context, adapter: new YCloudWhatsAppProvider(), verified: verifyYCloud(inboundText) }),
    ).rejects.toMatchObject({ code: "unknown" });
  });

  it("falha ao registrar o descarte: erro, nada guardado", async () => {
    const { storeWhatsAppWebhookDelivery } = await loadInbox();
    handlers.whatsapp_inbox_record_discard = () => ({ data: null, error: { message: "channel_not_found" } });
    const { context } = await managedContext("ycloud");
    await expect(
      storeWhatsAppWebhookDelivery({ channel: context, adapter: new YCloudWhatsAppProvider(), verified: verifyYCloud(withInbound({ to: OTHER_PHONE })) }),
    ).rejects.toBeInstanceOf(Error);
    expect(storeCalls()).toHaveLength(0);
  });

  it("simulador de outro roteamento: descartado", async () => {
    const { storeWhatsAppWebhookDelivery } = await loadInbox();
    handlers.whatsapp_inbox_record_discard = () => ({ data: { outcome: "discarded", reason: "other_number" }, error: null });
    const { context } = await managedContext("simulated");
    const result = await storeWhatsAppWebhookDelivery({
      channel: context,
      adapter: new SimulatedWhatsAppProvider(),
      verified: verifySimulated([{ ...SIM_INBOUND, routingKey: "sim-outro" }]),
    });
    expect(result).toEqual({ outcome: "discarded", inboxId: null });
    expect(storeCalls()).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------
// 4. Troca de modo pela aplicação
// ---------------------------------------------------------------------

describe("4. troca de modo", () => {
  it("manda canal, workspace, ator e modo; devolve o canal seguro com o modo", async () => {
    handlers.whatsapp_set_channel_ingest_mode = () => ({ data: channelRow("simulated", "observation"), error: null });
    const channel = await channels.adminSetWhatsAppChannelIngestMode({ channelId: CHANNEL, workspaceId: WS, actorUserId: ACTOR, mode: "observation" });
    expect(channel).toMatchObject({ id: CHANNEL, ingestMode: "observation", sendEnabled: false });
    expect(rpcMock).toHaveBeenCalledWith("whatsapp_set_channel_ingest_mode", {
      p_channel_id: CHANNEL,
      p_workspace_id: WS,
      p_actor_user_id: ACTOR,
      p_mode: "observation",
    });
  });

  it("erros do banco viram códigos conhecidos", async () => {
    for (const code of ["invalid_ingest_mode", "observation_mode", "insufficient_permission"] as const) {
      handlers.whatsapp_set_channel_ingest_mode = () => ({ data: null, error: { message: code } });
      await expect(
        channels.adminSetWhatsAppChannelIngestMode({ channelId: CHANNEL, workspaceId: WS, actorUserId: ACTOR, mode: "full" }),
      ).rejects.toMatchObject({ code });
    }
  });

  it("canal sem o modo na resposta: falha fechada", async () => {
    const { ingest_mode: _mode, ...semModo } = channelRow("simulated");
    handlers.whatsapp_set_channel_ingest_mode = () => ({ data: semModo, error: null });
    await expect(
      channels.adminSetWhatsAppChannelIngestMode({ channelId: CHANNEL, workspaceId: WS, actorUserId: ACTOR, mode: "full" }),
    ).rejects.toMatchObject({ code: "unknown" });
  });
});
