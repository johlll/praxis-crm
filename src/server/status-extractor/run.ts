import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { uuidSchema } from "@/lib/uuid";
import {
  StatusAutomationError,
  applyStatusTrackAutomation,
  type StatusAutomationProposal,
  type StatusAutomationResult,
} from "@/server/status-automation/apply";
import { ExtractionContextError, loadExtractionContext } from "@/server/status-extractor/context";
import { ExtractionGuardError, claimExtractionBatch, finishExtractionBatch, type BatchFinishOutcome } from "@/server/status-extractor/guard";
import { ExtractionModelNotSentError, type ExtractionModelEnv, type StatusExtractionModel } from "@/server/status-extractor/model";
import {
  EXTRACTOR_STATEMENTS,
  catalogStatus,
  deriveProposals,
  parseModelOutput,
  resolveModelOutput,
  type ModelOutput,
  type ProposalRejection,
  type SelectionReason,
} from "@/server/status-extractor/output";
import type { PayloadRefs } from "@/server/status-extractor/payload";
import { buildExtractionPrompt } from "@/server/status-extractor/prompt";
import type { Database } from "@/server/types/database";

/**
 * Extrator de propostas de status (docs/decisoes/conversas-extrator.md). DESLIGADO por padrão, em três camadas:
 *   1. `STATUS_EXTRACTOR_ENABLED` diferente de "true" → não lê nada nem chama ninguém (`disabled`);
 *   2. sem autorização de LEITURA vigente para o escritório (por escritório, com validade) → o contexto é recusado (`disabled`). É separado do portão
 *      do aplicador: com a leitura aberta e o aplicador fechado, o extrator lê e propõe, e nada muda;
 *   3. sem modelo configurado → para antes de qualquer chamada (`no_model`).
 * Aplicar é um quarto interruptor: sem `STATUS_EXTRACTOR_APPLY_ENABLED = "true"` as propostas só são devolvidas
 * (`dry_run`, modo de observação). `observeOnly` força a observação qualquer que seja a variável (o job interno
 * sempre a usa). Mesmo aplicando, quem decide é o aplicador no banco.
 *
 * Antes da chamada, em ordem:
 *   - sem nenhuma mensagem que o validador aceitaria como evidência numa trilha disponível, o modelo não é chamado
 *     (`no_eligible_messages`; por exemplo, um lote só de textos cortados);
 *   - o LOTE (conversa + a mais recente dessas mensagens) é reservado no banco (`guard.ts`). Sem a reserva, não há
 *     chamada: o mesmo lote já reservado (outra execução simultânea, reentrega, lote mais antigo) devolve
 *     `batch_already_analyzed`; falha ao reservar devolve `guard_error`.
 * Depois da chamada, o fim da reserva registra um código: resposta (`answered`/`invalid_output`); falha sem resposta
 * é INCERTA (`call_failed`: o provedor pode ter processado; o mesmo lote não é chamado de novo, só um lote novo);
 * falha comprovadamente antes do processamento (`ExtractionModelNotSentError`) LIBERA o lote (`not_sent`).
 *
 * O extrator só lê o contexto e chama o aplicador: não envia mensagem, não escreve status, não guarda o texto das
 * mensagens nem o devolve no resultado (só ids, referências conferidas, status do catálogo, códigos e contagens). O
 * `report` diz, para cada proposta do modelo, se foi escolhida ou recusada e por quê.
 */

export type ExtractionRunInput = {
  client: Pick<SupabaseClient<Database>, "rpc">;
  workspaceId: string;
  conversationId: string;
  model: StatusExtractionModel | null;
  env: ExtractionModelEnv;
  /** Força o modo de observação: nenhuma chamada ao aplicador, qualquer que seja `STATUS_EXTRACTOR_APPLY_ENABLED`. */
  observeOnly?: boolean;
};

/**
 * Uma linha por proposta do modelo, na ordem da resposta. Só campos controlados pelo CRM: trilha e mudança do esquema,
 * status SÓ do catálogo da trilha (outro texto vira nulo), referências SÓ as que existem no conteúdo enviado (outra
 * vira nula), ids resolvidos pelo CRM, classificação do esquema e códigos.
 */
export type ObservationEntry = {
  index: number;
  track: "attendance" | "case_progress";
  change: "set_status" | "set_current_step";
  to_status: string | null;
  step_ref: string | null;
  step_id: string | null;
  evidence: { message_ref: string | null; message_id: string | null; statement: (typeof EXTRACTOR_STATEMENTS)[number] }[];
  outcome: "selected" | "rejected";
  reason: SelectionReason | ProposalRejection;
  idempotency_key: string | null;
};

/** O lote desta execução: a reserva (ou o motivo de não reservar) e se o fim foi registrado. */
export type ExtractionBatch = {
  batchId: string;
  latestMessageId: string;
  candidateCount: number;
  claim: "claimed" | "same_batch" | "newer_batch";
  /** Para lotes reservados nesta execução: o fim foi gravado? Falso = continua `claimed` (conta como analisado). */
  finishRecorded: boolean;
};

export type ExtractionRunResult =
  | { status: "disabled" | "no_model" | "no_messages" | "no_eligible_messages" }
  | { status: "context_error"; code: string }
  | { status: "guard_error"; code: "guard_unavailable" | "guard_invalid_response" }
  | { status: "batch_already_analyzed"; batch: ExtractionBatch; batchState: "claimed" | "completed" | "uncertain" }
  | { status: "model_not_sent"; batch: ExtractionBatch }
  | { status: "model_error"; batch: ExtractionBatch }
  | { status: "invalid_model_output"; reason: "not_json" | "schema"; batch: ExtractionBatch }
  | {
      /**
       * `dry_run`: nada foi ao aplicador. Com a aplicação ligada, o status diz o que o banco FEZ, não o que foi pedido:
       * `applied` = ao menos uma proposta aplicada; `apply_disabled` = o portão do aplicador no banco recusou todas
       * (`automation_disabled`); `not_applied` = nenhuma aplicada (nenhuma selecionada, recusadas ou erro).
       */
      status: "dry_run" | ApplyStatus;
      batch: ExtractionBatch;
      proposals: StatusAutomationProposal[];
      rejected: { index: number; reason: ProposalRejection }[];
      results: ({ ok: true; result: StatusAutomationResult } | { ok: false; code: string })[];
      report: ObservationEntry[];
    };

type ApplyResults = ({ ok: true; result: StatusAutomationResult } | { ok: false; code: string })[];
export type ApplyStatus = "applied" | "apply_disabled" | "not_applied";

/** Resume o que o aplicador fez. "Pediu para aplicar" não basta para dizer `applied`. */
export function applyStatusOf(results: ApplyResults): ApplyStatus {
  if (results.some((x) => x.ok && x.result.outcome === "applied")) return "applied";
  if (results.length > 0 && results.every((x) => !x.ok && x.code === "automation_disabled")) return "apply_disabled";
  return "not_applied";
}

export function extractorEnabled(env: ExtractionModelEnv): boolean {
  return env.STATUS_EXTRACTOR_ENABLED === "true";
}
export function extractorApplyEnabled(env: ExtractionModelEnv): boolean {
  return env.STATUS_EXTRACTOR_APPLY_ENABLED === "true";
}

function sanitizeRef(value: string): string {
  return value.replace(/[^A-Za-z0-9._:-]/g, "-").slice(0, 120) || "extrator";
}

export async function runStatusExtraction(input: ExtractionRunInput): Promise<ExtractionRunResult> {
  if (!extractorEnabled(input.env)) return { status: "disabled" };

  let context;
  try {
    context = await loadExtractionContext(input.client, input.workspaceId, input.conversationId);
  } catch (e) {
    const code = e instanceof ExtractionContextError ? e.code : "unknown";
    return code === "extractor_disabled" ? { status: "disabled" } : { status: "context_error", code };
  }
  if (!input.model) return { status: "no_model" };
  if (context.messages.length === 0) return { status: "no_messages" };

  const prompt = buildExtractionPrompt(context);
  // Nenhuma mensagem que o validador aceitaria como evidência numa trilha disponível: zero chamadas.
  const latestMessageId = prompt.candidates.at(-1);
  if (latestMessageId === undefined) return { status: "no_eligible_messages" };

  const extractorRef = sanitizeRef(`${input.model.id}:${prompt.promptVersion}`);
  // Reserva do lote ANTES da chamada. Sem reserva, sem chamada.
  let claim;
  try {
    claim = await claimExtractionBatch(input.client, {
      workspaceId: context.workspace_id,
      conversationId: context.conversation_id,
      latestMessageId,
      candidateCount: prompt.candidates.length,
      extractorRef,
    });
  } catch (e) {
    return { status: "guard_error", code: e instanceof ExtractionGuardError ? e.code : "guard_unavailable" };
  }
  const base = { latestMessageId, candidateCount: prompt.candidates.length, batchId: claim.batchId };
  if (!claim.claimed) {
    return { status: "batch_already_analyzed", batch: { ...base, claim: claim.reason, finishRecorded: false }, batchState: claim.state };
  }
  const batchId = claim.batchId;
  const finish = async (outcome: BatchFinishOutcome): Promise<ExtractionBatch> => ({
    ...base,
    claim: "claimed",
    finishRecorded: await finishExtractionBatch(input.client, { workspaceId: context.workspace_id, batchId, outcome }),
  });

  let raw: string;
  try {
    raw = await input.model.complete({ system: prompt.system, user: prompt.user });
  } catch (e) {
    // Comprovadamente antes do processamento: libera o lote. Qualquer outra falha é incerta: não chama de novo.
    if (e instanceof ExtractionModelNotSentError) return { status: "model_not_sent", batch: await finish("not_sent") };
    return { status: "model_error", batch: await finish("call_failed") };
  }
  const parsed = parseModelOutput(raw);
  if (!parsed.ok) return { status: "invalid_model_output", reason: parsed.reason, batch: await finish("invalid_output") };
  const batch = await finish("answered");

  // Validação individual + seleção por alvo: a MESMA lista é devolvida na simulação e encaminhada ao aplicador.
  const resolved = resolveModelOutput(parsed.output, prompt.refs);
  const { proposals, rejected, selected } = deriveProposals(context, resolved, extractorRef);
  const report = buildReport(parsed.output, resolved, prompt.refs, rejected, selected);
  if (input.observeOnly || !extractorApplyEnabled(input.env)) return { status: "dry_run", batch, proposals, rejected, results: [], report };

  const results: ApplyResults = [];
  for (const proposal of proposals) {
    try {
      results.push({ ok: true, result: await applyStatusTrackAutomation(input.client, proposal) });
    } catch (e) {
      results.push({ ok: false, code: e instanceof StatusAutomationError ? e.code : "unknown" });
    }
  }
  return { status: applyStatusOf(results), batch, proposals, rejected, results, report };
}

function buildReport(
  output: ModelOutput,
  resolved: ReturnType<typeof resolveModelOutput>,
  refs: PayloadRefs,
  rejected: { index: number; reason: ProposalRejection }[],
  selected: { index: number; reason: SelectionReason; idempotencyKey: string }[],
): ObservationEntry[] {
  const known = (id: string | null) => (id === null || id.startsWith("ref:") ? null : id);
  return output.proposals.map((p, index) => {
    const r = resolved.proposals[index]!;
    const chosen = selected.find((x) => x.index === index);
    const refused = rejected.find((x) => x.index === index);
    return {
      index,
      track: p.track,
      change: p.change,
      // Só o catálogo da trilha: um trecho de conversa posto neste campo nunca sai daqui.
      to_status: catalogStatus(p.track, p.to_status),
      step_ref: p.step_ref !== null && refs.steps.has(p.step_ref) ? p.step_ref : null,
      step_id: known(r.step_id),
      evidence: p.evidence.map((e, i) => ({
        message_ref: refs.messages.has(e.message_ref) ? e.message_ref : null,
        message_id: known(r.evidence[i]!.message_id),
        statement: e.statement,
      })),
      outcome: chosen ? "selected" : "rejected",
      reason: chosen ? chosen.reason : refused!.reason,
      idempotency_key: chosen?.idempotencyKey ?? null,
    };
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Resultado GUARDADO (o retorno do passo do job fica salvo no Inngest). Só campos controlados pelo CRM, conferidos
// por um esquema estrito: códigos de lista fechada, status do catálogo, referências no formato do conteúdo enviado,
// ids no formato UUID, contagens. Qualquer coisa fora disso descarta o relatório inteiro (`report_rejected`).
// ---------------------------------------------------------------------------------------------------------------

const CODE = z.string().regex(/^[a-z_]{3,60}$/);
const CATALOG_STATUS = z.enum(["aguardando_escritorio", "aguardando_cliente", "aguardando_documentos", "documentos_recebidos"]);

const persistedEntrySchema = z
  .object({
    index: z.number().int().min(0).max(4),
    track: z.enum(["attendance", "case_progress"]),
    change: z.enum(["set_status", "set_current_step"]),
    to_status: CATALOG_STATUS.nullable(),
    step_ref: z.string().regex(/^e[1-9][0-9]?$/).nullable(),
    step_id: uuidSchema.nullable(),
    evidence: z
      .array(
        z
          .object({
            message_ref: z.string().regex(/^m[1-9][0-9]?$/).nullable(),
            message_id: uuidSchema.nullable(),
            statement: z.enum(EXTRACTOR_STATEMENTS),
          })
          .strict(),
      )
      .max(20),
    outcome: z.enum(["selected", "rejected"]),
    reason: CODE,
    idempotency_key: uuidSchema.nullable(),
  })
  .strict();

export const persistedExtractionResultSchema = z
  .object({
    status: z.enum([
      "disabled",
      "no_model",
      "no_messages",
      "no_eligible_messages",
      "context_error",
      "guard_error",
      "batch_already_analyzed",
      "model_not_sent",
      "model_error",
      "invalid_model_output",
      "dry_run",
      "applied",
      "apply_disabled",
      "not_applied",
      "report_rejected",
    ]),
    code: CODE.nullable(),
    model_call: z.enum(["none", "answered", "invalid_output", "uncertain", "not_sent"]),
    batch: z
      .object({
        batch_id: uuidSchema,
        latest_message_id: uuidSchema,
        candidate_count: z.number().int().min(1).max(50),
        claim: z.enum(["claimed", "same_batch", "newer_batch"]),
        state: z.enum(["claimed", "completed", "uncertain"]).nullable(),
        finish_recorded: z.boolean(),
      })
      .strict()
      .nullable(),
    proposals: z.array(persistedEntrySchema).max(5),
    forwarded: z.number().int().min(0).max(5),
    results: z
      .array(
        z.union([
          z
            .object({ ok: z.literal(true), outcome: z.enum(["applied", "refused"]), reason: CODE.nullable(), decision_id: uuidSchema, replayed: z.boolean() })
            .strict(),
          z.object({ ok: z.literal(false), code: CODE }).strict(),
        ]),
      )
      .max(5),
  })
  .strict();

export type PersistedExtractionResult = z.infer<typeof persistedExtractionResultSchema>;

function modelCallOf(r: ExtractionRunResult): PersistedExtractionResult["model_call"] {
  switch (r.status) {
    case "dry_run":
    case "applied":
    case "apply_disabled":
    case "not_applied":
      return "answered";
    case "invalid_model_output":
      return "invalid_output";
    case "model_error":
      return "uncertain";
    case "model_not_sent":
      return "not_sent";
    default:
      return "none";
  }
}

/** Monta o resultado que pode ser guardado fora do CRM. Nada do modelo passa sem estar no catálogo ou no formato. */
export function toPersistedExtractionResult(r: ExtractionRunResult): PersistedExtractionResult {
  const model_call = modelCallOf(r);
  const batch =
    "batch" in r
      ? {
          batch_id: r.batch.batchId,
          latest_message_id: r.batch.latestMessageId,
          candidate_count: r.batch.candidateCount,
          claim: r.batch.claim,
          state: r.status === "batch_already_analyzed" ? r.batchState : null,
          finish_recorded: r.batch.finishRecorded,
        }
      : null;
  const code = r.status === "context_error" || r.status === "guard_error" ? r.code : r.status === "invalid_model_output" ? r.reason : null;
  const full = r.status === "dry_run" || r.status === "applied" || r.status === "apply_disabled" || r.status === "not_applied";
  const candidate = {
    status: r.status,
    code,
    model_call,
    batch,
    proposals: full ? r.report : [],
    forwarded: full ? r.proposals.length : 0,
    results: full
      ? r.results.map((x) =>
          x.ok
            ? {
                ok: true as const,
                outcome: x.result.outcome,
                reason: x.result.outcome === "refused" ? x.result.reason : null,
                decision_id: x.result.decisionId,
                replayed: x.result.replayed,
              }
            : { ok: false as const, code: x.code },
        )
      : [],
  };
  const parsed = persistedExtractionResultSchema.safeParse(candidate);
  if (parsed.success) return parsed.data;
  return { status: "report_rejected", code: null, model_call, batch: null, proposals: [], forwarded: 0, results: [] };
}
