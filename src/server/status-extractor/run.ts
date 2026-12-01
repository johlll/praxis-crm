import type { SupabaseClient } from "@supabase/supabase-js";

import {
  StatusAutomationError,
  applyStatusTrackAutomation,
  type StatusAutomationProposal,
  type StatusAutomationResult,
} from "@/server/status-automation/apply";
import { ExtractionContextError, loadExtractionContext } from "@/server/status-extractor/context";
import type { ExtractionModelEnv, StatusExtractionModel } from "@/server/status-extractor/model";
import {
  deriveProposals,
  parseModelOutput,
  resolveModelOutput,
  type ModelOutput,
  type ProposalRejection,
  type SelectionReason,
} from "@/server/status-extractor/output";
import { buildExtractionPrompt } from "@/server/status-extractor/prompt";
import type { Database } from "@/server/types/database";

/**
 * Extrator de propostas de status (docs/decisoes/conversas-extrator.md). DESLIGADO por padrão, em três camadas:
 *   1. `STATUS_EXTRACTOR_ENABLED` diferente de "true" → não lê nada nem chama ninguém (`disabled`);
 *   2. o portão do aplicador no banco fechado → o contexto é recusado (`disabled`);
 *   3. sem modelo configurado → para antes de qualquer chamada (`no_model`).
 * Aplicar é um quarto interruptor: sem `STATUS_EXTRACTOR_APPLY_ENABLED = "true"` as propostas só são devolvidas
 * (`dry_run`, modo de observação). `observeOnly` força a observação qualquer que seja a variável (o job interno
 * desta etapa sempre a usa). Mesmo aplicando, quem decide é o aplicador no banco.
 *
 * Sem nenhuma mensagem citável no conteúdo montado, o modelo não é chamado (`no_eligible_messages`).
 *
 * O extrator só lê o contexto e chama o aplicador: não envia mensagem, não escreve status, não guarda o texto das
 * mensagens nem o devolve no resultado (só ids, referências, códigos e contagens). O `report` diz, para cada
 * proposta do modelo, se foi escolhida ou recusada e por quê.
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

/** Uma linha por proposta do modelo, na ordem da resposta. Sem texto de mensagem. */
export type ObservationEntry = {
  index: number;
  track: string;
  change: string;
  to_status: string | null;
  step_ref: string | null;
  step_id: string | null;
  evidence: { message_ref: string; message_id: string | null; statement: string }[];
  outcome: "selected" | "rejected";
  reason: SelectionReason | ProposalRejection;
  idempotency_key: string | null;
};

export type ExtractionRunResult =
  | { status: "disabled" | "no_model" | "no_messages" | "no_eligible_messages" }
  | { status: "context_error"; code: string }
  | { status: "model_error" }
  | { status: "invalid_model_output"; reason: "not_json" | "schema" }
  | {
      status: "dry_run" | "applied";
      proposals: StatusAutomationProposal[];
      rejected: { index: number; reason: ProposalRejection }[];
      results: ({ ok: true; result: StatusAutomationResult } | { ok: false; code: string })[];
      report: ObservationEntry[];
    };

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
    return code === "automation_disabled" ? { status: "disabled" } : { status: "context_error", code };
  }
  if (!input.model) return { status: "no_model" };
  if (context.messages.length === 0) return { status: "no_messages" };

  const prompt = buildExtractionPrompt(context);
  if (!prompt.citable) return { status: "no_eligible_messages" };
  let raw: string;
  try {
    raw = await input.model.complete({ system: prompt.system, user: prompt.user });
  } catch {
    return { status: "model_error" };
  }
  const parsed = parseModelOutput(raw);
  if (!parsed.ok) return { status: "invalid_model_output", reason: parsed.reason };

  const extractorRef = sanitizeRef(`${input.model.id}:${prompt.promptVersion}`);
  // Validação individual + seleção por alvo: a MESMA lista é devolvida na simulação e encaminhada ao aplicador.
  const resolved = resolveModelOutput(parsed.output, prompt.refs);
  const { proposals, rejected, selected } = deriveProposals(context, resolved, extractorRef);
  const report = buildReport(parsed.output, resolved, rejected, selected);
  if (input.observeOnly || !extractorApplyEnabled(input.env)) return { status: "dry_run", proposals, rejected, results: [], report };

  const results: ({ ok: true; result: StatusAutomationResult } | { ok: false; code: string })[] = [];
  for (const proposal of proposals) {
    try {
      results.push({ ok: true, result: await applyStatusTrackAutomation(input.client, proposal) });
    } catch (e) {
      results.push({ ok: false, code: e instanceof StatusAutomationError ? e.code : "unknown" });
    }
  }
  return { status: "applied", proposals, rejected, results, report };
}

function buildReport(
  output: ModelOutput,
  resolved: ReturnType<typeof resolveModelOutput>,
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
      to_status: p.to_status,
      step_ref: p.step_ref,
      step_id: known(r.step_id),
      evidence: p.evidence.map((e, i) => ({ message_ref: e.message_ref, message_id: known(r.evidence[i]!.message_id), statement: e.statement })),
      outcome: chosen ? "selected" : "rejected",
      reason: chosen ? chosen.reason : refused!.reason,
      idempotency_key: chosen?.idempotencyKey ?? null,
    };
  });
}
