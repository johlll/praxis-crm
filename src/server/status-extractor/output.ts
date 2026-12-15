import { createHash } from "node:crypto";

import { z } from "zod";

import type { StatusAutomationProposal } from "@/server/status-automation/apply";
import type { ContextMessage, ExtractionContext } from "@/server/status-extractor/context";
import type { PayloadRefs } from "@/server/status-extractor/payload";

/**
 * Resposta do modelo → propostas estritas para o aplicador (docs/decisoes/conversas-extrator.md).
 *
 * O modelo não vê ids do banco: cita REFERÊNCIAS TEMPORÁRIAS (`m3`, `e2`) do payload desta execução. Um id (ou
 * qualquer outra forma) na resposta invalida a resposta inteira; uma referência bem formada que não existe no payload
 * é resolvida para um marcador fora do contexto e recusada pelas mesmas regras (`evidence_not_in_context`,
 * `step_not_pending_after_current`). A resolução acontece no CRM, com o mapa guardado só na memória.
 *
 * A resposta é lida com esquema ESTRITO (campo extra, tipo errado, texto fora do JSON = resposta inválida, nenhuma
 * proposta). Depois, cada proposta é conferida contra o CONTEXTO (não contra o que o modelo diz):
 *   - só o catálogo do aplicador; nunca etapa comercial, ganho, perda, concluir etapa ou estados humanos;
 *   - evidências só da conversa do contexto e elegíveis no tempo para a trilha; toda evidência tem de ser "fact"
 *     (pedido, hipótese, negação e citação não sustentam proposta);
 *   - autor e tipo de conteúdo do contexto (calculados pelo banco): "enviei" em texto não vira arquivo recebido;
 *   - caso só o do contexto (inequívoco e ganho); etapa só pendente e posterior à atual;
 *   - texto cortado (`text_truncated`) nunca é evidência, mesmo que o modelo o classifique como fato: a parte
 *     omitida pode negar, ressalvar ou corrigir o que aparece;
 *   - escritório, conversa, caso, VERSÃO esperada e chave de idempotência vêm do contexto e do conteúdo — nunca do
 *     modelo. A chave é derivada exatamente dos campos do fingerprint do aplicador (ver `idempotencyKeyFor`): a
 *     mesma proposta sobre o mesmo estado gera a mesma chave (repetição devolve a mesma decisão no aplicador), e
 *     pedidos que o aplicador distingue (outro caso, outra versão do extrator) nunca compartilham chave;
 *   - depois da validação individual, seleção por ALVO (`selectByTarget`): no máximo um encaminhamento por alvo e
 *     versão; mudanças diferentes disputando a mesma trilha e versão descartam o grupo inteiro.
 */

export const EXTRACTOR_STATEMENTS = ["fact", "request", "hypothesis", "negation", "quotation"] as const;

/** Referências temporárias do payload (`m1`…`m99`, `e1`…`e99`). */
const MESSAGE_REF = /^m[1-9][0-9]?$/;
const STEP_REF = /^e[1-9][0-9]?$/;

export const modelOutputSchema = z
  .object({
    proposals: z
      .array(
        z
          .object({
            track: z.enum(["attendance", "case_progress"]),
            change: z.enum(["set_status", "set_current_step"]),
            // Texto livre só até o limite técnico: um valor fora do catálogo recusa SÓ esta proposta
            // (`not_in_catalog`), sem derrubar as outras; o valor nunca vai para o relatório (`catalogStatus`).
            to_status: z.string().max(1000).nullable(),
            step_ref: z.string().regex(STEP_REF).nullable(),
            evidence: z
              .array(z.object({ message_ref: z.string().regex(MESSAGE_REF), statement: z.enum(EXTRACTOR_STATEMENTS) }).strict())
              .min(1)
              .max(20),
          })
          .strict(),
      )
      .max(5),
  })
  .strict();

export type ModelOutput = z.infer<typeof modelOutputSchema>;

/** A resposta com as referências trocadas pelos ids do banco (uso interno do CRM). */
export type ResolvedModelOutput = {
  proposals: {
    track: "attendance" | "case_progress";
    change: "set_status" | "set_current_step";
    to_status: string | null;
    step_id: string | null;
    evidence: { message_id: string; statement: (typeof EXTRACTOR_STATEMENTS)[number] }[];
  }[];
};

/**
 * Troca as referências temporárias pelos ids, com o mapa desta execução. Referência inexistente vira um marcador
 * que não está no contexto (`ref:m42`): a proposta cai nas regras normais, sem caminho especial.
 */
export function resolveModelOutput(output: ModelOutput, refs: PayloadRefs): ResolvedModelOutput {
  return {
    proposals: output.proposals.map((p) => ({
      track: p.track,
      change: p.change,
      to_status: p.to_status,
      step_id: p.step_ref === null ? null : (refs.steps.get(p.step_ref) ?? `ref:${p.step_ref}`),
      evidence: p.evidence.map((e) => ({ message_id: refs.messages.get(e.message_ref) ?? `ref:${e.message_ref}`, statement: e.statement })),
    })),
  };
}

export type OutputParseResult = { ok: true; output: ModelOutput } | { ok: false; reason: "not_json" | "schema" };

/** Aceita só um objeto JSON (opcionalmente dentro de um único bloco ```json). Qualquer outra coisa é inválida. */
export function parseModelOutput(raw: string): OutputParseResult {
  let text = raw.trim();
  const fenced = /^```(?:json)?\s*\n([\s\S]*?)\n```$/.exec(text);
  if (fenced) text = (fenced[1] ?? "").trim();
  if (!text.startsWith("{") || !text.endsWith("}")) return { ok: false, reason: "not_json" };
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { ok: false, reason: "not_json" };
  }
  const parsed = modelOutputSchema.safeParse(value);
  return parsed.success ? { ok: true, output: parsed.data } : { ok: false, reason: "schema" };
}

export type ProposalRejection =
  | "not_in_catalog"
  | "no_unambiguous_case"
  | "evidence_not_in_context"
  | "evidence_repeated"
  | "evidence_not_eligible"
  | "evidence_truncated"
  | "non_fact_evidence"
  | "evidence_kind_insufficient"
  | "step_not_pending_after_current"
  | "status_unchanged"
  | "track_paused"
  // Seleção por alvo (depois da validação individual):
  | "duplicate" // o mesmo pedido (mesma chave) já foi encaminhado
  | "equivalent_proposal" // mesma mudança, mesmo alvo e versão, outras evidências: outra proposta foi a escolhida
  | "conflicting_proposals"; // mudanças diferentes disputando a mesma trilha e versão: o grupo inteiro é descartado

const ATTENDANCE_RULES: Record<string, { from: readonly string[]; kinds: readonly ("client" | "client_file" | "office")[] }> = {
  aguardando_escritorio: { from: ["nao_informado", "novo", "aguardando_cliente"], kinds: ["client", "client_file"] },
  aguardando_cliente: { from: ["nao_informado", "novo", "aguardando_escritorio"], kinds: ["office"] },
};
const CASE_RULES: Record<string, { from: readonly string[]; kinds: readonly ("client" | "client_file" | "office")[] }> = {
  aguardando_documentos: { from: ["nao_informado", "em_analise", "aguardando_cliente", "em_execucao"], kinds: ["office"] },
  aguardando_cliente: { from: ["nao_informado", "em_analise", "em_execucao", "aguardando_terceiros"], kinds: ["office"] },
  documentos_recebidos: { from: ["aguardando_documentos"], kinds: ["client_file"] },
};

/**
 * O status pedido, só se for do catálogo DAQUELA trilha; qualquer outro texto vira nulo. É o único valor de `to_status`
 * que sai do extrator (relatório e resultado guardado): um trecho de conversa posto pelo modelo nesse campo nunca é
 * repetido.
 */
export function catalogStatus(track: string, value: string | null): string | null {
  if (value === null) return null;
  const rules = track === "attendance" ? ATTENDANCE_RULES : track === "case_progress" ? CASE_RULES : null;
  return rules && Object.hasOwn(rules, value) ? value : null;
}

/**
 * Mensagens que o validador (`deriveProposals`) aceitaria como evidência de ALGUMA proposta do catálogo numa trilha
 * disponível — as mesmas regras, sem a classificação do modelo ("fact"), que só existe depois da chamada:
 *   - trilha disponível: atendimento sem pausa; caso presente (inequívoco e ganho) e sem pausa;
 *   - elegível no tempo para aquela trilha e texto NÃO cortado;
 *   - tipo de evidência aceito por alguma mudança possível a partir do status atual (um arquivo do cliente com
 *     `text: null` conta: sustenta `documentos_recebidos` e `aguardando_escritorio`); no roteiro, só se houver etapa
 *     pendente posterior à atual, e com autor cliente ou escritório.
 * Sem nenhuma, o modelo não é chamado. A ordem de entrada é preservada.
 */
export function potentialEvidence(context: ExtractionContext, messages: readonly ContextMessage[]): ContextMessage[] {
  const reachable = (rules: typeof ATTENDANCE_RULES, status: string) =>
    new Set(Object.entries(rules).filter(([to, r]) => to !== status && r.from.includes(status)).flatMap(([, r]) => r.kinds));
  const attendanceKinds = context.attendance.paused ? new Set<string>() : reachable(ATTENDANCE_RULES, context.attendance.status);
  const caseKinds = new Set<string>();
  const c = context.case;
  if (c && !c.paused) {
    reachable(CASE_RULES, c.status).forEach((k) => caseKinds.add(k));
    const plan = c.plan;
    const current = plan?.steps.find((s) => s.step_id === plan.current_step_id);
    if (plan?.steps.some((s) => !s.completed && (!current || s.position > current.position))) {
      for (const k of ["client", "client_file", "office"]) caseKinds.add(k);
    }
  }
  return messages.filter((m) => {
    if (m.text_truncated) return false;
    const kind = kindOf(m);
    return (m.eligible_attendance && attendanceKinds.has(kind)) || (m.eligible_case && caseKinds.has(kind));
  });
}

function kindOf(m: ContextMessage): "client" | "client_file" | "office" | "other" {
  if (m.author === "office") return "office";
  if (m.author === "client") return m.content_kind === "document" || m.content_kind === "image" ? "client_file" : "client";
  return "other";
}

/** UUID determinístico (formato v5) a partir do conteúdo do pedido. */
export function deterministicKey(parts: readonly string[]): string {
  const h = createHash("sha256").update(["praxis.extrator.v2", ...parts].join("|")).digest("hex");
  const variant = ((parseInt(h.charAt(16), 16) & 0x3) | 0x8).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/**
 * Os campos que distinguem um pedido no aplicador, NA ORDEM do fingerprint do banco (`request_fingerprint` em
 * `apply_status_track_automation`: escritório, conversa, mudança, trilha, caso, status, etapa, versão esperada,
 * referência do extrator e evidências ordenadas). Ausência (caso nas propostas de atendimento, status, etapa,
 * referência) é "-", como no `coalesce(..., '-')` do aplicador.
 */
export const FINGERPRINT_FIELDS = [
  "workspaceId", "conversationId", "change", "track", "opportunityId", "toStatus", "stepId", "expectedVersion",
  "extractorRef", "evidenceMessageIds",
] as const;

export type IdempotencyKeyInput = {
  workspaceId: string;
  conversationId: string;
  change: string;
  track: string;
  opportunityId: string | null;
  toStatus: string | null;
  stepId: string | null;
  expectedVersion: number;
  extractorRef: string | null;
  evidenceMessageIds: readonly string[];
};

/**
 * Chave de idempotência = função só dos campos do fingerprint. Mesmo pedido → mesma chave (o aplicador devolve a
 * mesma decisão); fingerprints diferentes → chaves diferentes (nunca `idempotency_conflict` entre propostas
 * legítimas, por exemplo a mesma proposta para dois casos na mesma versão).
 */
export function idempotencyKeyFor(p: IdempotencyKeyInput): string {
  const value = (f: (typeof FINGERPRINT_FIELDS)[number]): string => {
    const v = p[f];
    if (Array.isArray(v)) return [...v].sort().join(",");
    return v === null ? "-" : String(v);
  };
  return deterministicKey(FINGERPRINT_FIELDS.map(value));
}

/** Por que a proposta encaminhada foi a escolhida para o seu alvo (modo de observação). */
export type SelectionReason =
  | "only_proposal" // a única proposta válida para aquele alvo e versão
  | "most_recent_evidence" // entre equivalentes, a apoiada na mensagem mais recente
  | "smaller_evidence_list"; // empate na mais recente: a menor lista de evidências ordenada

export type DerivedProposals = {
  proposals: StatusAutomationProposal[];
  rejected: { index: number; reason: ProposalRejection }[];
  /** As encaminhadas: índice na resposta, motivo da escolha e a chave enviada ao aplicador. */
  selected: { index: number; reason: SelectionReason; idempotencyKey: string }[];
};

/** Proposta que passou na validação individual, ainda sem a seleção por alvo. */
type Candidate = {
  index: number;
  proposal: StatusAutomationProposal & { idempotencyKey: string; evidenceMessageIds: string[] };
  /** Alvo efetivo da trilha + versão compartilhada: atendimento → conversa; andamento e roteiro → caso. */
  target: string;
  /** A mudança pedida (o que o aplicador gravaria). */
  change: string;
  /** Posição, no contexto, da evidência mais recente (o contexto vem em ordem de chegada). */
  latest: number;
};

/**
 * Ordem de escolha entre propostas EQUIVALENTES (mesma mudança, mesmo alvo e versão, evidências diferentes), só
 * entre as já validadas e independente da ordem da resposta do modelo: primeiro a apoiada na mensagem mais recente
 * do contexto; depois a menor lista de ids de evidência ordenada (ids diferentes — a mesma lista seria o mesmo
 * pedido, `duplicate`).
 */
function preferred(a: Candidate, b: Candidate): number {
  if (a.latest !== b.latest) return b.latest - a.latest;
  const ea = a.proposal.evidenceMessageIds.join(",");
  const eb = b.proposal.evidenceMessageIds.join(",");
  return ea < eb ? -1 : ea > eb ? 1 : 0;
}

/**
 * Seleção por alvo, depois da validação individual e antes de qualquer encaminhamento (a MESMA lista vale para a
 * simulação e para a aplicação). Agrupa pelo alvo efetivo da trilha e pela versão esperada:
 *   - uma única mudança no grupo → no máximo um encaminhamento (a escolhida por `preferred`); as outras ficam como
 *     `duplicate` (mesma chave) ou `equivalent_proposal`;
 *   - mudanças diferentes no grupo (status × status, status × etapa, etapa × etapa: andamento e roteiro
 *     compartilham a versão do caso no aplicador) → todas descartadas com `conflicting_proposals`; nada é
 *     encaminhado para aquele alvo e o CRM fica como está. Outros grupos seguem normalmente.
 */
function selectByTarget(candidates: Candidate[]): Omit<DerivedProposals, "rejected"> & { rejected: DerivedProposals["rejected"] } {
  const groups = new Map<string, Candidate[]>();
  for (const c of candidates) groups.set(c.target, [...(groups.get(c.target) ?? []), c]);
  const proposals: (StatusAutomationProposal & { idempotencyKey: string })[] = [];
  const rejected: DerivedProposals["rejected"] = [];
  const selected: DerivedProposals["selected"] = [];
  for (const group of groups.values()) {
    if (new Set(group.map((c) => c.change)).size > 1) {
      for (const c of group) rejected.push({ index: c.index, reason: "conflicting_proposals" });
      continue;
    }
    const [chosen, ...others] = [...group].sort(preferred);
    proposals.push(chosen!.proposal);
    const equivalent = others.find((c) => c.proposal.idempotencyKey !== chosen!.proposal.idempotencyKey);
    selected.push({
      index: chosen!.index,
      reason: !equivalent ? "only_proposal" : equivalent.latest !== chosen!.latest ? "most_recent_evidence" : "smaller_evidence_list",
      idempotencyKey: chosen!.proposal.idempotencyKey,
    });
    for (const c of others) {
      rejected.push({ index: c.index, reason: c.proposal.idempotencyKey === chosen!.proposal.idempotencyKey ? "duplicate" : "equivalent_proposal" });
    }
  }
  // Ordem do encaminhamento também independente da resposta: atendimento antes do caso, depois pela chave.
  const rank = (p: StatusAutomationProposal) => (p.track === "attendance" ? 0 : 1);
  proposals.sort((a, b) => rank(a) - rank(b) || (a.idempotencyKey < b.idempotencyKey ? -1 : 1));
  selected.sort((a, b) => a.index - b.index);
  return { proposals, rejected, selected };
}

export function deriveProposals(context: ExtractionContext, output: ResolvedModelOutput, extractorRef: string): DerivedProposals {
  const byId = new Map(context.messages.map((m) => [m.message_id, m]));
  const position = new Map(context.messages.map((m, i) => [m.message_id, i]));
  const candidates: Candidate[] = [];
  const rejected: DerivedProposals["rejected"] = [];

  output.proposals.forEach((p, index) => {
    const reject = (reason: ProposalRejection) => rejected.push({ index, reason });
    const ids = p.evidence.map((e) => e.message_id);
    if (new Set(ids).size !== ids.length) return reject("evidence_repeated");

    // Catálogo: forma da mudança.
    const isAttendance = p.track === "attendance";
    if (isAttendance && (p.change !== "set_status" || p.step_id !== null)) return reject("not_in_catalog");
    if (p.change === "set_status" && (p.to_status === null || p.step_id !== null)) return reject("not_in_catalog");
    if (p.change === "set_current_step" && (p.to_status !== null || p.step_id === null)) return reject("not_in_catalog");
    const rule = p.change === "set_status" ? (isAttendance ? ATTENDANCE_RULES : CASE_RULES)[p.to_status as string] : undefined;
    if (p.change === "set_status" && !rule) return reject("not_in_catalog");

    // Caso só o do contexto.
    if (!isAttendance && context.case === null) return reject("no_unambiguous_case");
    const track = isAttendance ? context.attendance : context.case!;
    if (track.paused) return reject("track_paused");

    // Evidências: do contexto, elegíveis, só fatos, do tipo certo.
    const msgs = ids.map((id) => byId.get(id));
    if (msgs.some((m) => m === undefined)) return reject("evidence_not_in_context");
    const evidence = msgs as ContextMessage[];
    if (evidence.some((m) => !(isAttendance ? m.eligible_attendance : m.eligible_case))) return reject("evidence_not_eligible");
    // Texto cortado não sustenta proposta, qualquer que seja a classificação do modelo.
    if (evidence.some((m) => m.text_truncated)) return reject("evidence_truncated");
    if (p.evidence.some((e) => e.statement !== "fact")) return reject("non_fact_evidence");

    if (p.change === "set_status") {
      if (track.status === p.to_status) return reject("status_unchanged");
      if (!rule!.from.includes(track.status)) return reject("not_in_catalog");
      if (evidence.some((m) => !rule!.kinds.includes(kindOf(m) as "client"))) return reject("evidence_kind_insufficient");
    } else {
      const plan = context.case!.plan;
      const step = plan?.steps.find((s) => s.step_id === p.step_id);
      const current = plan?.steps.find((s) => s.step_id === plan.current_step_id);
      if (!plan || !step || step.completed || (current && step.position <= current.position)) return reject("step_not_pending_after_current");
      if (evidence.some((m) => kindOf(m) === "other")) return reject("evidence_kind_insufficient");
    }

    const request = {
      workspaceId: context.workspace_id,
      conversationId: context.conversation_id,
      change: p.change,
      track: p.track,
      // Atendimento: escopo da conversa, sem caso (o aplicador exige nulo e grava "-" no fingerprint).
      opportunityId: isAttendance ? null : context.case!.opportunity_id,
      toStatus: p.to_status,
      stepId: p.step_id,
      expectedVersion: track.version,
      evidenceMessageIds: [...ids].sort(),
      extractorRef,
    };
    candidates.push({
      index,
      proposal: { ...request, idempotencyKey: idempotencyKeyFor(request) },
      target: isAttendance
        ? `attendance:${context.conversation_id}:v${track.version}`
        : `case_progress:${context.case!.opportunity_id}:v${track.version}`,
      change: `${p.change}:${p.to_status ?? "-"}:${p.step_id ?? "-"}`,
      latest: Math.max(...ids.map((id) => position.get(id)!)),
    });
  });

  const selected = selectByTarget(candidates);
  return {
    proposals: selected.proposals,
    rejected: [...rejected, ...selected.rejected].sort((a, b) => a.index - b.index),
    selected: selected.selected,
  };
}
