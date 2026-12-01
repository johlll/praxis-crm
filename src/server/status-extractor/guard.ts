import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { uuidSchema } from "@/lib/uuid";
import type { Database } from "@/server/types/database";

/**
 * Uma chamada ao modelo por LOTE (docs/decisoes/conversas-extrator.md, "Uma chamada por lote"). A proteção fica no
 * Praxis, antes da chamada, sem depender da deduplicação do Inngest: o extrator reserva o lote no banco
 * (`claim_status_extraction_batch`) e só chama o modelo com a reserva na mão.
 *
 * Lote = a conversa + a mensagem mais recente que o validador aceitaria como evidência (a última de
 * `prompt.candidates`). Duas execuções simultâneas do mesmo lote: uma reserva, a outra recebe `same_batch`. Reentrega
 * de mensagem já absorvida: o contexto atual tem o mesmo lote ou um mais novo já reservado (`newer_batch`). Mensagem
 * nova que pode servir de evidência: lote mais recente, nova reserva.
 *
 * O fim da reserva registra um código, nunca texto: `answered` e `invalid_output` (a chamada aconteceu),
 * `call_failed` (incerto: o provedor pode ter processado; o mesmo lote não é chamado de novo), `not_sent` (falha
 * comprovadamente antes do processamento: o lote é liberado e pode ser reservado de novo).
 *
 * Qualquer falha AO RESERVAR (banco fora do ar, resposta inesperada) para antes da chamada: sem reserva, sem chamada.
 */

export type BatchFinishOutcome = "answered" | "invalid_output" | "call_failed" | "not_sent";

export type BatchClaim =
  | { claimed: true; batchId: string }
  | { claimed: false; reason: "same_batch" | "newer_batch"; batchId: string; state: "claimed" | "completed" | "uncertain" };

const claimSchema = z.union([
  z.object({ claimed: z.literal(true), batch_id: uuidSchema }).strict(),
  z
    .object({
      claimed: z.literal(false),
      reason: z.enum(["same_batch", "newer_batch"]),
      batch_id: uuidSchema,
      state: z.enum(["claimed", "completed", "uncertain"]),
    })
    .strict(),
]);

const finishSchema = z.object({ finished: z.boolean(), state: z.enum(["claimed", "completed", "uncertain", "released"]) }).strict();

export class ExtractionGuardError extends Error {
  constructor(public readonly code: "guard_unavailable" | "guard_invalid_response") {
    super(code);
    this.name = "ExtractionGuardError";
  }
}

export async function claimExtractionBatch(
  client: Pick<SupabaseClient<Database>, "rpc">,
  input: { workspaceId: string; conversationId: string; latestMessageId: string; candidateCount: number; extractorRef: string },
): Promise<BatchClaim> {
  const { data, error } = await client.rpc("claim_status_extraction_batch", {
    p_workspace_id: input.workspaceId,
    p_conversation_id: input.conversationId,
    p_latest_message_id: input.latestMessageId,
    p_candidate_count: input.candidateCount,
    p_extractor_ref: input.extractorRef,
  });
  if (error) throw new ExtractionGuardError("guard_unavailable");
  const parsed = claimSchema.safeParse(data);
  if (!parsed.success) throw new ExtractionGuardError("guard_invalid_response");
  const r = parsed.data;
  return r.claimed ? { claimed: true, batchId: r.batch_id } : { claimed: false, reason: r.reason, batchId: r.batch_id, state: r.state };
}

/** Registra o fim. Falhar aqui não desfaz nada: a reserva fica `claimed`, que conta como analisado (conservador). */
export async function finishExtractionBatch(
  client: Pick<SupabaseClient<Database>, "rpc">,
  input: { workspaceId: string; batchId: string; outcome: BatchFinishOutcome },
): Promise<boolean> {
  try {
    const { data, error } = await client.rpc("finish_status_extraction_batch", {
      p_workspace_id: input.workspaceId,
      p_batch_id: input.batchId,
      p_outcome: input.outcome,
    });
    if (error) return false;
    const parsed = finishSchema.safeParse(data);
    return parsed.success && parsed.data.finished;
  } catch {
    return false;
  }
}
