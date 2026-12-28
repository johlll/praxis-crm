import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { uuidSchema } from "@/lib/uuid";
import type { Database } from "@/server/types/database";

/**
 * Contexto autorizado do extrator (docs/decisoes/conversas-extrator.md), lido pela função do banco
 * `get_status_automation_context` (só service_role, só para escritório com autorização de LEITURA vigente — independente do
 * portão do aplicador: o extrator lê e propõe com o aplicador fechado).
 *
 * O banco decide o que entra: só a conversa pedida, deste escritório; autor calculado pelo banco; texto cortado
 * em 1.500 caracteres COM o sinal explícito `text_truncated` (texto completo de exatamente 1.500 não é cortado);
 * elegibilidade temporal por trilha; o caso só quando inequívoco e ganho. Não há horário, telefone, nome, papel
 * nem permissão — nada que o extrator pudesse repassar como fato.
 */

/**
 * Limite do texto por mensagem, em caracteres (pontos de código, como o `left()`/`char_length()` do Postgres; o
 * `max` do zod 4 conta da mesma forma — um emoji conta 1).
 */
export const CONTEXT_TEXT_LIMIT = 1500;

const charLength = (s: string): number => [...s].length;

export const contextMessageSchema = z
  .object({
    message_id: uuidSchema,
    author: z.enum(["client", "office", "other"]),
    content_kind: z.string().min(1).max(40),
    text: z.string().max(CONTEXT_TEXT_LIMIT).nullable(),
    text_truncated: z.boolean(),
    eligible_attendance: z.boolean(),
    eligible_case: z.boolean(),
  })
  .strict()
  // Coerência: só texto que ocupa o limite inteiro pode ter sido cortado.
  .refine((m) => !m.text_truncated || (m.text !== null && charLength(m.text) === CONTEXT_TEXT_LIMIT));

const stepSchema = z
  .object({ step_id: uuidSchema, position: z.number().int().min(1), name: z.string().min(1).max(80), completed: z.boolean() })
  .strict();

export const extractionContextSchema = z
  .object({
    workspace_id: uuidSchema,
    conversation_id: uuidSchema,
    attendance: z.object({ status: z.string().min(1), version: z.number().int().min(0), paused: z.boolean() }).strict(),
    case: z
      .object({
        opportunity_id: uuidSchema,
        status: z.string().min(1),
        version: z.number().int().min(0),
        paused: z.boolean(),
        plan: z.object({ current_step_id: uuidSchema.nullable(), steps: z.array(stepSchema).max(30) }).strict().nullable(),
      })
      .strict()
      .nullable(),
    case_unavailable_reason: z
      .enum(["conversation_link_unresolved", "no_case", "ambiguous_case", "opportunity_not_won", "contact_anonymized"])
      .nullable(),
    messages: z.array(contextMessageSchema).max(50),
  })
  .strict();

export type ExtractionContext = z.infer<typeof extractionContextSchema>;
export type ContextMessage = z.infer<typeof contextMessageSchema>;

export type ExtractionContextErrorCode =
  | "extractor_disabled"
  | "target_not_found"
  | "contact_anonymized"
  | "invalid_request"
  | "context_mismatch"
  | "invalid_response"
  | "unknown";

export class ExtractionContextError extends Error {
  constructor(public readonly code: ExtractionContextErrorCode) {
    super(code);
    this.name = "ExtractionContextError";
  }
}

const DB_CODES = ["extractor_disabled", "target_not_found", "contact_anonymized", "invalid_request"] as const;

export async function loadExtractionContext(
  client: Pick<SupabaseClient<Database>, "rpc">,
  workspaceId: string,
  conversationId: string,
  limit = 30,
): Promise<ExtractionContext> {
  const { data, error } = await client.rpc("get_status_automation_context", {
    p_workspace_id: workspaceId,
    p_conversation_id: conversationId,
    p_limit: limit,
  });
  if (error) {
    const code = DB_CODES.find((c) => (error.message ?? "").includes(c));
    throw new ExtractionContextError(code ?? "unknown");
  }
  const parsed = extractionContextSchema.safeParse(data);
  if (!parsed.success) {
    throw new ExtractionContextError("invalid_response");
  }
  // Isolamento conferido também aqui: o contexto tem de ser exatamente o pedido.
  if (parsed.data.workspace_id !== workspaceId || parsed.data.conversation_id !== conversationId) {
    throw new ExtractionContextError("context_mismatch");
  }
  return parsed.data;
}
