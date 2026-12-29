import { z } from "zod";

import { uuidSchema } from "@/lib/uuid";
import type { ExtractionModelEnv } from "@/server/status-extractor/model";
import {
  runStatusExtraction,
  toPersistedExtractionResult,
  type ExtractionRunInput,
  type PersistedExtractionResult,
} from "@/server/status-extractor/run";

/**
 * Job interno do extrator (docs/decisoes/conversas-extrator.md, "Disparo do processamento"). PROPOSTA desta etapa:
 * pronto e testado, mas NÃO registrado em nenhuma rota do Inngest e sem nenhum publicador ligado. A ativação (em qual
 * app registrar, onde publicar o evento, variável própria) é uma etapa separada.
 *
 * Desenho:
 *   - o CRM grava uma mensagem elegível e publica `praxis/conversas.status-extraction.requested` só com IDs
 *     (`workspaceId`, `conversationId`, `messageId`). O texto NUNCA vai no evento: o job lê o contexto no banco;
 *   - reentrega e execuções simultâneas: a deduplicação por `id` do evento NÃO vale para funções com `debounce`
 *     (documentação do Inngest), e o servidor local (CLI 1.52.0) executou a reentrega mesmo com a `idempotency`
 *     declarada. Por isso a proteção contra chamadas repetidas ao modelo fica no PRAXIS: antes da chamada, o extrator
 *     reserva o lote no banco (`guard.ts`); uma reentrega ou uma execução simultânea do mesmo lote termina em
 *     `batch_already_analyzed`, sem chamar o modelo. A `idempotency` continua declarada só como redução de execuções;
 *   - `debounce` por conversa (`event.data.conversationId`), 20 s por padrão, configurável por
 *     `STATUS_EXTRACTOR_DEBOUNCE_SECONDS` (5 a 90): mensagens próximas da mesma conversa viram UMA execução, com o
 *     último evento; outra conversa tem a própria espera e roda de forma independente. `timeout` de 3 min impede que
 *     uma conversa muito ativa adie a leitura indefinidamente;
 *   - concorrência 1 (cabe no teto do plano) e um único `step.run`, que devolve SÓ o resultado guardável
 *     (`toPersistedExtractionResult`: códigos, status do catálogo, referências conferidas, ids e contagens — o retorno
 *     do passo fica guardado no Inngest);
 *   - falha ANTES da chamada (reserva indisponível, contexto indisponível, provedor que comprovadamente não processou)
 *     lança um erro de código fixo (`StatusExtractionRetryableError`, sem texto) para o Inngest tentar de novo (até
 *     `retries`); a reserva liberada permite a nova tentativa. Resultado incerto depois da chamada NÃO é repetido;
 *   - sempre em OBSERVAÇÃO (`observeOnly`): zero chamadas ao aplicador, qualquer que seja
 *     `STATUS_EXTRACTOR_APPLY_ENABLED`. Aplicar pelo job exige outra etapa.
 *
 * Este módulo não registra log: nenhum `console`, e as dependências (cliente do banco, modelo, ambiente) são injetadas
 * por quem registrar a função.
 */

export const STATUS_EXTRACTION_REQUESTED_EVENT = "praxis/conversas.status-extraction.requested";
export const STATUS_EXTRACTION_STEP_ID = "observe-conversation";

export const STATUS_EXTRACTOR_DEBOUNCE_DEFAULT_SECONDS = 20;
export const STATUS_EXTRACTOR_DEBOUNCE_MIN_SECONDS = 5;
export const STATUS_EXTRACTOR_DEBOUNCE_MAX_SECONDS = 90;
/** Espera máxima acumulada por conversa, mesmo com mensagens chegando sem parar. */
export const STATUS_EXTRACTOR_DEBOUNCE_TIMEOUT = "3m";

/** Intervalo do agrupamento, em segundos. Valor ausente, malformado ou fora da faixa → 20. */
export function statusExtractorDebounceSeconds(env: ExtractionModelEnv): number {
  const raw = env.STATUS_EXTRACTOR_DEBOUNCE_SECONDS?.trim() ?? "";
  if (!/^[1-9][0-9]{0,2}$/.test(raw)) return STATUS_EXTRACTOR_DEBOUNCE_DEFAULT_SECONDS;
  const n = Number(raw);
  return n >= STATUS_EXTRACTOR_DEBOUNCE_MIN_SECONDS && n <= STATUS_EXTRACTOR_DEBOUNCE_MAX_SECONDS ? n : STATUS_EXTRACTOR_DEBOUNCE_DEFAULT_SECONDS;
}

export function statusExtractionFunctionConfig(env: ExtractionModelEnv) {
  return {
    id: "conversas-status-extractor",
    name: "Conversas — extrator de status (observação)",
    // Só falha de infraestrutura (banco ou modelo fora do ar) chega aqui; o resto vira resultado.
    retries: 2 as const,
    concurrency: { limit: 1 },
    // A deduplicação por id do evento não vale com debounce; a idempotência da função é a indicada pela documentação,
    // mas o desenho não depende dela (ver o comentário do módulo).
    idempotency: "event.data.messageId",
    debounce: {
      key: "event.data.conversationId",
      period: `${statusExtractorDebounceSeconds(env)}s` as `${number}s`,
      timeout: STATUS_EXTRACTOR_DEBOUNCE_TIMEOUT as `${number}m`,
    },
    triggers: [{ event: STATUS_EXTRACTION_REQUESTED_EVENT }],
  };
}

const eventDataSchema = z.object({ workspaceId: uuidSchema, conversationId: uuidSchema, messageId: uuidSchema }).strict();
export type StatusExtractionRequest = z.infer<typeof eventDataSchema>;

/** O evento exato publicado depois da gravação. Só IDs; `id` estável por mensagem (deduplicação do Inngest onde vale). */
export function statusExtractionRequestedEvent(request: StatusExtractionRequest) {
  const data = eventDataSchema.parse(request);
  return { id: `status-extraction:${data.messageId}`, name: STATUS_EXTRACTION_REQUESTED_EVENT, data };
}

/** Publicação (melhor esforço; quem chama decide o cliente do Inngest). Não ligada a nenhum caminho nesta etapa. */
export async function publishStatusExtractionRequested(
  client: { send: (event: ReturnType<typeof statusExtractionRequestedEvent>) => Promise<unknown> },
  request: StatusExtractionRequest,
): Promise<void> {
  await client.send(statusExtractionRequestedEvent(request));
}

/** Leitura estrita: nome certo e `data` exatamente com os três ids. Qualquer outra coisa é ignorada sem banco. */
export function parseStatusExtractionRequestedEvent(event: unknown): { ok: true; request: StatusExtractionRequest } | { ok: false } {
  if (typeof event !== "object" || event === null) return { ok: false };
  const e = event as { name?: unknown; data?: unknown };
  if (e.name !== STATUS_EXTRACTION_REQUESTED_EVENT) return { ok: false };
  const parsed = eventDataSchema.safeParse(e.data);
  return parsed.success ? { ok: true, request: parsed.data } : { ok: false };
}

export type StatusExtractionJobDeps = Pick<ExtractionRunInput, "client" | "model" | "env">;

export type StatusExtractionJobResult = { outcome: "invalid_event" } | PersistedExtractionResult;

type Step = { run: (id: string, fn: () => Promise<PersistedExtractionResult>) => Promise<unknown> };

/** Falha antes de qualquer chamada ao modelo: o Inngest tenta de novo. A mensagem é só o código. */
export class StatusExtractionRetryableError extends Error {
  constructor(public readonly code: string) {
    super(`status_extraction_retry:${code}`);
    this.name = "StatusExtractionRetryableError";
  }
}

/** Repetível = nada foi enviado ao provedor nesta tentativa (nem reservado, ou reservado e liberado). */
export function retryableCode(r: PersistedExtractionResult): string | null {
  if (r.status === "guard_error") return r.code ?? "guard_unavailable";
  if (r.status === "model_not_sent") return "model_not_sent";
  if (r.status === "context_error" && r.code === "unknown") return "context_unavailable";
  return null;
}

/**
 * Corpo da função: evento inválido → resultado fixo, sem passo e sem banco. Válido → um passo que lê o contexto da
 * conversa (o mais recente no momento da execução, que já inclui todas as mensagens agrupadas), reserva o lote e roda
 * o extrator em observação; devolve só o resultado guardável. As dependências são resolvidas dentro do passo.
 */
export async function handleStatusExtractionRequested(
  { event, step }: { event: unknown; step: Step },
  deps: () => StatusExtractionJobDeps,
): Promise<unknown> {
  const parsed = parseStatusExtractionRequestedEvent(event);
  if (!parsed.ok) return { outcome: "invalid_event" } satisfies StatusExtractionJobResult;
  const { workspaceId, conversationId } = parsed.request;
  return step.run(STATUS_EXTRACTION_STEP_ID, async () => {
    const result = toPersistedExtractionResult(await runStatusExtraction({ ...deps(), workspaceId, conversationId, observeOnly: true }));
    const retry = retryableCode(result);
    if (retry) throw new StatusExtractionRetryableError(retry);
    return result;
  });
}
