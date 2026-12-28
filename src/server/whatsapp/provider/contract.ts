/**
 * Contrato do provedor de WhatsApp (B3.1, docs/decisoes/b3-whatsapp-real.md
 * §3, §6 B3.1).
 *
 * Tipos PRÓPRIOS do CRM: nada aqui vem do formato da Meta nem da YCloud.
 * Cada adaptador traduz o formato do seu provedor para estes tipos, e o
 * domínio só conhece estes tipos.
 *
 * Nesta etapa só existe o provedor SIMULADO. Capacidades que ainda não
 * existem respondem `unsupported` explicitamente — nunca um sucesso
 * fingido.
 */

export type WhatsAppProviderKind = "simulated" | "ycloud" | "meta";

export const WHATSAPP_CAPABILITIES = [
  "verifyWebhook",
  "normalizeEvents",
  "sendText",
  "sendTemplate",
  "lookupMessage",
  "fetchMedia",
] as const;

export type WhatsAppCapability = (typeof WHATSAPP_CAPABILITIES)[number];

export type WhatsAppCapabilities = Readonly<Record<WhatsAppCapability, boolean>>;

/** Resposta de uma capacidade que este provedor (ainda) não tem. */
export type UnsupportedCapability = {
  ok: false;
  reason: "unsupported";
  capability: WhatsAppCapability;
};

export function unsupported(capability: WhatsAppCapability): UnsupportedCapability {
  return { ok: false, reason: "unsupported", capability };
}

// ---------------------------------------------------------------------
// Identidade do contato
// ---------------------------------------------------------------------

/**
 * Identidade do contato no WhatsApp: telefone, BSUID (identificador do
 * usuário por empresa, que a Meta pode mandar SEM telefone), ou os dois —
 * nunca nenhum (docs/decisoes/b3-whatsapp-real.md §4). O domínio não pode
 * presumir que todo contato tem telefone.
 */
export type WhatsAppContactIdentity =
  | { readonly kind: "phone"; readonly phoneE164: string; readonly bsuid: null }
  | { readonly kind: "bsuid"; readonly phoneE164: null; readonly bsuid: string }
  | { readonly kind: "phone_and_bsuid"; readonly phoneE164: string; readonly bsuid: string };

const E164 = /^\+[1-9][0-9]{7,14}$/;
/** Formato exato do BSUID a confirmar na B3.2; por ora, um identificador
 * opaco, sem espaços, de até 128 caracteres. */
const BSUID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

/** Monta a identidade, ou `null` quando não há nenhum identificador válido.
 * FALHA FECHADA: um identificador presente e malformado invalida tudo, em
 * vez de ser ignorado. */
export function whatsappContactIdentity(input: {
  phoneE164?: string | null | undefined;
  bsuid?: string | null | undefined;
}): WhatsAppContactIdentity | null {
  const phone = input.phoneE164 ? input.phoneE164 : null;
  const bsuid = input.bsuid ? input.bsuid : null;
  if (phone !== null && !E164.test(phone)) return null;
  if (bsuid !== null && !BSUID.test(bsuid)) return null;
  if (phone !== null && bsuid !== null) return Object.freeze({ kind: "phone_and_bsuid", phoneE164: phone, bsuid });
  if (phone !== null) return Object.freeze({ kind: "phone", phoneE164: phone, bsuid: null });
  if (bsuid !== null) return Object.freeze({ kind: "bsuid", phoneE164: null, bsuid });
  return null;
}

// ---------------------------------------------------------------------
// Webhook: bytes → assinatura → decodificação e normalização
// ---------------------------------------------------------------------

/**
 * Corpo do webhook cuja assinatura JÁ foi conferida sobre os bytes exatos.
 * Só existe por `afterSignatureCheck`, que o adaptador chama depois de
 * conferir; `normalizeEvents` recusa qualquer outra coisa. Guarda uma cópia
 * dos bytes: mexer no buffer original depois não muda o que foi verificado.
 */
export class VerifiedWebhookBody {
  readonly #bytes: Uint8Array;

  private constructor(bytes: Uint8Array) {
    this.#bytes = bytes.slice();
    Object.freeze(this);
  }

  static afterSignatureCheck(bytes: Uint8Array): VerifiedWebhookBody {
    return new VerifiedWebhookBody(bytes);
  }

  static is(value: unknown): value is VerifiedWebhookBody {
    return typeof value === "object" && value !== null && #bytes in value;
  }

  get byteLength(): number {
    return this.#bytes.byteLength;
  }

  /** Cópia dos bytes exatos (para hash e cifra da caixa de entrada, B3.2b):
   * mexer na cópia não muda o corpo verificado. */
  copyBytes(): Uint8Array {
    return this.#bytes.slice();
  }

  /** UTF-8 ESTRITA: byte inválido → `null`; BOM não é removido em silêncio. */
  decodeUtf8Strict(): string | null {
    try {
      return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(this.#bytes);
    } catch {
      return null;
    }
  }
}

export function isRawBodyBytes(value: unknown): value is Uint8Array {
  return value instanceof Uint8Array || Object.prototype.toString.call(value) === "[object Uint8Array]";
}

export type WebhookVerificationInput = {
  /** Bytes EXATOS do corpo, como chegaram — nunca texto já decodificado. */
  rawBody: Uint8Array;
  headers: Headers;
  /** Segredo do canal, já decifrado pelo servidor. */
  secret: string;
  nowMs?: number;
};

export type WebhookVerificationResult =
  | { ok: true; verified: VerifiedWebhookBody }
  | {
      ok: false;
      reason:
        | "invalid_body"
        | "body_too_large"
        | "invalid_secret"
        | "missing_signature"
        | "malformed_signature"
        | "stale_signature"
        | "signature_mismatch";
    }
  | UnsupportedCapability;

/**
 * Envelope MÍNIMO de uma entrega verificada (B3.2b,
 * docs/decisoes/b3-whatsapp-real.md §17.3): só o que a caixa de entrada
 * precisa para guardar a entrega antes de qualquer interpretação. Não diz
 * nada de mensagem, contato, status, custo ou conteúdo, nem decide o
 * `NormalizedWhatsAppEvent`: isso é da normalização completa, depois.
 */
export type WebhookEnvelope = Readonly<{
  /** Id do evento no provedor: a chave de deduplicação. */
  providerEventId: string;
  /** Tipo BRUTO do evento no provedor, como veio (lista aberta). */
  providerEventType: string;
  /** Versão do envelope que este adaptador conhece. */
  envelopeVersion: string;
  /** Cada entrega guardada é exatamente um evento. */
  eventCount: 1;
}>;

export type InspectEnvelopeResult =
  | { ok: true; envelope: WebhookEnvelope }
  | {
      ok: false;
      reason: "unverified_body" | "invalid_json" | "invalid_envelope" | "unsupported_envelope_version" | "batch_not_supported";
    };

/**
 * Roteamento MÍNIMO de uma entrega verificada (modo de observação,
 * docs/decisoes/whatsapp-modo-observacao.md): de quem é o evento, lido ANTES
 * de gravar, para que o evento de outro número nem seja guardado. Lê só a
 * conta e o número do escritório no lugar fixo de cada tipo; não valida nem
 * interpreta mensagem, contato, status ou conteúdo (isso continua na
 * normalização completa, depois da gravação).
 */
export type WebhookRouting = Readonly<{
  /** Routing key do evento (no YCloud, `wabaId:telefoneDoEscritório`); null
   * quando o tipo não traz número (evento da conta, tipo desconhecido). */
  routingKey: string | null;
  /** Conta do provedor (WABA) quando o evento é da conta e não do número. */
  accountRef: string | null;
  /** Evento de conversa: mensagem recebida fora de grupo, eco ou status de
   * mensagem. Só estes entram no modo de observação. */
  conversation: boolean;
}>;

export type InspectRoutingResult =
  | { ok: true; routing: WebhookRouting }
  | {
      ok: false;
      /** `routing_required`: o tipo exige conta e número e eles não vieram
       * (ou vieram malformados). O destino não está comprovado: nada é
       * gravado, só o contador `routing_unverified`, e o provedor recebe 200.
       * `type_not_allowed`: tipo fora da lista fechada do adaptador; idem,
       * contador `type_not_allowed`. */
      reason: "unverified_body" | "invalid_json" | "routing_required" | "type_not_allowed";
    };

// ---------------------------------------------------------------------
// Eventos normalizados
// ---------------------------------------------------------------------

/**
 * Id da mensagem no provedor: o contrato interno desta fase, o mesmo do
 * adaptador, dos efeitos e da coluna (`provider_message_id`, até 255). De 1
 * a 255 caracteres, o primeiro alfanumérico. Não é uma garantia do
 * provedor: o limite pode ser reavaliado com o webhook real.
 */
export const WHATSAPP_PROVIDER_MESSAGE_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:=+/-]{0,254}$/;

/** `accepted`: aceita pelo provedor, ainda sem `sent` (§1.3). */
export type NormalizedMessageStatus = "accepted" | "sent" | "delivered" | "read" | "failed";

/**
 * Origem técnica CANDIDATA (docs/decisoes/b3-whatsapp-real.md §15.10). O
 * adaptador só relata o caminho que viu no provedor; a origem final e a
 * `sender_classification` são decididas depois (B3.2d). Nunca `chatbot`
 * aqui: isso exige correlação positiva, que o adaptador não tem.
 *  - `inbound`: mensagem recebida no número do canal;
 *  - `business_app`: eco de mensagem enviada pelo aplicativo do celular;
 *  - `external_api`: mensagem enviada por API, sem prova de quem enviou.
 */
export type WhatsAppOriginCandidate = "inbound" | "business_app" | "external_api";

/** Tipo de conteúdo da mensagem. Mídia só tem o tipo nesta etapa (B3.4). */
export type WhatsAppContentKind =
  | "text"
  | "image"
  | "video"
  | "audio"
  | "document"
  | "sticker"
  | "location"
  | "contacts"
  | "interactive"
  | "button"
  | "reaction"
  | "order"
  | "request_welcome"
  | "template"
  | "unsupported"
  | "other";

/**
 * Horário em que a mensagem OCORREU na origem, como o PROVEDOR o informou no campo próprio da
 * mensagem (YCloud `sendTime`, RFC 3339 com fuso, conferido). É outra coisa que `occurredAt`, que
 * continua sendo o horário do evento para ordenação e `last_message_at` (com o `createTime` do
 * envelope como reserva quando falta o da mensagem), e que a chegada ao CRM (`created_at`).
 *
 *  - `provider_send_time`: o provedor informou o horário da mensagem. O banco ainda julga limites
 *    (futuro, antigo demais) e contradição entre eventos antes de aceitá-lo como evidência;
 *  - `missing`: o provedor não informou. NUNCA vira o `createTime` do envelope, o horário de
 *    entrega/leitura ou "agora": o horário de origem fica desconhecido e a mensagem inelegível.
 *
 * Um horário presente e malformado (texto fora de RFC 3339, número em segundos ou milissegundos)
 * continua invalidando o evento inteiro, como antes: este tipo não o repara nem o adivinha.
 */
export type WhatsAppMessageOriginTime =
  | { readonly kind: "provider_send_time"; readonly at: Date }
  | { readonly kind: "missing" };

export type NormalizedInboundMessage = {
  kind: "message.inbound";
  originCandidate: "inbound";
  providerEventId: string;
  routingKey: string;
  providerMessageId: string;
  /** Id da mensagem na Meta (`wamid`), quando o provedor manda. */
  waMessageId: string | null;
  occurredAt: Date;
  /** Horário da mensagem na origem (ver o tipo). Não substitui `occurredAt`. */
  originTime: WhatsAppMessageOriginTime;
  sender: WhatsAppContactIdentity;
  senderProfileName: string | null;
  contentKind: WhatsAppContentKind;
  /** Só para `contentKind = "text"`. */
  text: string | null;
};

/** Nome mantido da B3.1. */
export type NormalizedInboundText = NormalizedInboundMessage;

/** Mensagem de saída observada que NÃO nasceu no CRM (eco do aplicativo). */
export type NormalizedOutboundObserved = {
  kind: "message.outbound_observed";
  originCandidate: "business_app";
  providerType: string;
  providerEventId: string;
  routingKey: string;
  providerMessageId: string;
  waMessageId: string | null;
  occurredAt: Date;
  /** Horário da mensagem na origem (ver o tipo). Não substitui `occurredAt`. */
  originTime: WhatsAppMessageOriginTime;
  recipient: WhatsAppContactIdentity;
  contentKind: WhatsAppContentKind;
  text: string | null;
};

/**
 * Custo informado PELO PROVEDOR no status (`pricingCategory`, `totalPrice`,
 * `currency`). Nunca é estimativa calculada pelo CRM. Guia oficial de preço
 * da YCloud: `accepted`/`sent` trazem estimativa; `delivered`/`read`, o valor
 * final cobrado; `failed` não é cobrado (o valor que vier fica estimativa).
 */
export type ProviderReportedCost = {
  source: "provider";
  /** Categoria do provedor como valor opaco validado (lista aberta). */
  category: string | null;
  /** Finito e não negativo. */
  amount: number;
  /** ISO 4217. */
  currency: string;
  finality: "estimated" | "final";
};

export type NormalizedStatusUpdate = {
  kind: "message.status";
  /** A B3.2d só promove a `crm` por casamento com a própria outbox. */
  originCandidate: "external_api";
  providerEventId: string;
  routingKey: string;
  providerMessageId: string;
  waMessageId: string | null;
  /** Valor OPACO de correlação devolvido pelo provedor. Existência ou
   * formato não provam quem enviou (§15.10). */
  externalId: string | null;
  occurredAt: Date;
  status: NormalizedMessageStatus;
  errorCode: string | null;
  recipient: WhatsAppContactIdentity | null;
  /** `null` quando o provedor não informa custo completo e coerente. */
  providerCost: ProviderReportedCost | null;
};

/** Troca de número ou de identidade do contato (mensagem de sistema). */
export type NormalizedIdentityChange = {
  kind: "contact.identity_changed";
  change: "phone_number" | "identity";
  providerEventId: string;
  routingKey: string;
  occurredAt: Date;
  previous: WhatsAppContactIdentity;
  /** `null` quando o provedor não informa a identidade nova. */
  next: WhatsAppContactIdentity | null;
};

/** Evento autêntico que o piloto ignora por regra: sem conteúdo nem
 * identidade, só o registro de que chegou. */
export type NormalizedIgnoredEvent = {
  kind: "ignored";
  reason: "history" | "group_message" | "non_whatsapp_product";
  providerType: string;
  providerEventId: string;
  routingKey: string | null;
  occurredAt: Date;
};

/** Evento da conta (WABA) ou do número do escritório. */
export type NormalizedAccountEvent = {
  kind: "account";
  scope: "business_account" | "phone_number";
  providerType: string;
  providerEventId: string;
  providerAccountRef: string;
  businessPhoneE164: string | null;
  /** Só eventos de número apontam para um canal. */
  routingKey: string | null;
  occurredAt: Date;
  /** Código do provedor preservado como valor opaco. */
  code: string | null;
};

/** Evento reconhecido como válido, mas de um tipo que o CRM ainda não
 * processa: registrado, nunca descartado em silêncio. */
export type NormalizedUnsupportedEvent = {
  kind: "unsupported";
  providerEventId: string;
  routingKey: string | null;
  occurredAt: Date;
  providerType: string;
};

export type NormalizedWhatsAppEvent =
  | NormalizedInboundMessage
  | NormalizedOutboundObserved
  | NormalizedStatusUpdate
  | NormalizedIdentityChange
  | NormalizedIgnoredEvent
  | NormalizedAccountEvent
  | NormalizedUnsupportedEvent;

export type NormalizeEventsResult =
  | { ok: true; events: NormalizedWhatsAppEvent[] }
  | { ok: false; reason: "unverified_body" | "invalid_payload" }
  | UnsupportedCapability;

// ---------------------------------------------------------------------
// Saída, consulta e mídia (só declaradas nesta etapa)
// ---------------------------------------------------------------------

export type SendTextRequest = {
  routingKey: string;
  recipient: WhatsAppContactIdentity;
  text: string;
  /** Correlação com o registro interno. Não é chave de idempotência. */
  correlationId: string;
  /** Credencial de API do canal, já decifrada pelo servidor (B3.3). Nunca vem
   * do cliente nem de variável global; o adaptador não a registra nem a
   * devolve. O simulado a ignora. */
  credential?: string | undefined;
};

export type SendTemplateRequest = {
  routingKey: string;
  recipient: WhatsAppContactIdentity;
  templateName: string;
  templateLanguage: string;
  parameters: string[];
  correlationId: string;
  /** Ver `SendTextRequest.credential`. */
  credential?: string | undefined;
};

export type SendResult =
  | { ok: true; providerMessageId: string; state: "accepted" }
  | { ok: false; reason: "rejected"; errorCode: string }
  | { ok: false; reason: "uncertain" }
  | UnsupportedCapability;

export type LookupMessageRequest = { routingKey: string; providerMessageId: string };

export type LookupMessageResult =
  | { ok: true; status: NormalizedMessageStatus }
  | { ok: false; reason: "not_found" }
  | UnsupportedCapability;

export type FetchMediaRequest = { routingKey: string; providerMediaRef: string };

export type FetchMediaResult =
  | { ok: true; mimeType: string; bytes: Uint8Array; sha256Hex: string }
  | { ok: false; reason: "expired" | "not_found" }
  | UnsupportedCapability;

// ---------------------------------------------------------------------
// O contrato
// ---------------------------------------------------------------------

export interface WhatsAppProvider {
  readonly kind: WhatsAppProviderKind;
  describeCapabilities(): WhatsAppCapabilities;
  /** Confere a assinatura sobre os bytes; só o sucesso devolve o corpo
   * verificado. */
  verifyWebhook(input: WebhookVerificationInput): WebhookVerificationResult;
  /** Lê SÓ o envelope mínimo de um corpo devolvido por `verifyWebhook`, sem
   * interpretar o conteúdo do evento. Obrigatória em todo adaptador. */
  inspectEnvelope(body: VerifiedWebhookBody): InspectEnvelopeResult;
  /** Lê SÓ a conta e o número do escritório de um corpo devolvido por
   * `verifyWebhook`, para descartar antes de gravar o evento de outro número.
   * Obrigatória em todo adaptador. */
  inspectRouting(body: VerifiedWebhookBody): InspectRoutingResult;
  /** Decodifica e normaliza SÓ um corpo devolvido por `verifyWebhook`. */
  normalizeEvents(body: VerifiedWebhookBody): NormalizeEventsResult;
  sendText(request: SendTextRequest): Promise<SendResult>;
  sendTemplate(request: SendTemplateRequest): Promise<SendResult>;
  lookupMessage(request: LookupMessageRequest): Promise<LookupMessageResult>;
  fetchMedia(request: FetchMediaRequest): Promise<FetchMediaResult>;
}
