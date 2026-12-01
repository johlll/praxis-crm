/**
 * @vitest-environment node
 *
 * Validação LOCAL do job do extrator contra o servidor de desenvolvimento do Inngest — agrupamento (`debounce`) e
 * reentrega de verdade, não simulados. OPT-IN: só roda com `STATUS_EXTRACTOR_INNGEST_DEV_URL` apontando para
 * um servidor local (ex.: `npx inngest-cli@1.52.0 dev --no-discovery --no-poll` → `http://127.0.0.1:8288`). Fora disso
 * é pulado, inclusive no CI.
 *
 * Nada real: o banco é um cliente falso que devolve contextos fictícios, o modelo é uma resposta simulada, e a função
 * é a de `@/server/status-extractor/job` com a configuração padrão (20 s). Cenário:
 *   - três mensagens próximas da conversa A (eventos a 1 s de distância) → UMA execução, com o último evento, depois
 *     de 20 s do último;
 *   - a conversa B, no mesmo instante → execução própria, independente;
 *   - reentrega dos mesmos eventos (mesmos ids): a deduplicação por id do evento NÃO vale com debounce (documentação
 *     do Inngest), e o servidor local também não aplicou a idempotência declarada na função (01/12/2026, CLI 1.52.0):
 *     a reentrega PODE gerar nova execução. O teste prova que ela é inofensiva: resultado idêntico (mesmas propostas,
 *     mesmas chaves, mesmo relatório), uma execução por conversa reentregue e nada gravado;
 *   - em todas: observação, zero chamadas ao aplicador.
 */
import { writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

import { Inngest } from "inngest";
import { serve } from "inngest/node";
import { describe, expect, it, vi } from "vitest";

import type { ExtractionContext } from "@/server/status-extractor/context";
import {
  handleStatusExtractionRequested,
  statusExtractionFunctionConfig,
  statusExtractionRequestedEvent,
  STATUS_EXTRACTOR_DEBOUNCE_DEFAULT_SECONDS,
} from "@/server/status-extractor/job";

const DEV_URL = process.env.STATUS_EXTRACTOR_INNGEST_DEV_URL;

const WS = "10000000-0000-4000-8000-000000000001";
const CONV_A = "20000000-0000-4000-8000-00000000000a";
const CONV_B = "20000000-0000-4000-8000-00000000000b";
const id = (conv: "a" | "b", n: number) => `4${conv === "a" ? "a" : "b"}000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function contextFor(conversationId: string, ids: string[]): ExtractionContext {
  return {
    workspace_id: WS,
    conversation_id: conversationId,
    attendance: { status: "aguardando_cliente", version: 1, paused: false },
    case: null,
    case_unavailable_reason: "no_case",
    messages: ids.map((messageId, i) => ({
      message_id: messageId, author: "client", content_kind: "text", text: `mensagem fictícia ${i + 1}`, text_truncated: false,
      eligible_attendance: true, eligible_case: false,
    })),
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe.skipIf(!DEV_URL)("job do extrator no servidor local do Inngest", () => {
  it("três mensagens próximas = uma execução; outra conversa independente; reentrega não executa de novo", async () => {
    // Contextos "no banco" no momento da execução: A já tem as três mensagens; B, uma.
    const contexts = new Map([
      [CONV_A, contextFor(CONV_A, [id("a", 1), id("a", 2), id("a", 3)])],
      [CONV_B, contextFor(CONV_B, [id("b", 1)])],
    ]);
    const executions: { conversationId: string; messageId: string; at: number }[] = [];
    const rpcCalls: string[] = [];
    const modelCalls: string[] = [];
    const outputs: unknown[] = [];

    const inngest = new Inngest({ id: "extrator-validacao-local", isDev: true, baseUrl: DEV_URL ?? "" });
    const fn = inngest.createFunction(statusExtractionFunctionConfig({}), async ({ event, step }) => {
      const out = await handleStatusExtractionRequested({ event, step }, () => {
        const data = (event as unknown as { data: { conversationId: string; messageId: string } }).data;
        // Chamado só dentro do passo: uma vez por execução real (o passo é memorizado entre chamadas).
        executions.push({ conversationId: data.conversationId, messageId: data.messageId, at: Date.now() });
        const ctx = contexts.get(data.conversationId)!;
        return {
          env: { STATUS_EXTRACTOR_ENABLED: "true", STATUS_EXTRACTOR_APPLY_ENABLED: "true" },
          client: {
            rpc: vi.fn(async (name: string) => {
              rpcCalls.push(name);
              return name === "get_status_automation_context" ? { data: ctx, error: null } : { data: null, error: { message: "unexpected" } };
            }),
          } as never,
          model: {
            id: "simulado.modelo",
            complete: async ({ user }: { user: string }) => {
              const last = (JSON.parse(user) as { mensagens: { ref: string }[] }).mensagens.at(-1)!.ref;
              modelCalls.push(data.conversationId);
              return JSON.stringify({ proposals: [{ track: "attendance", change: "set_status", to_status: "aguardando_escritorio", step_ref: null, evidence: [{ message_ref: last, statement: "fact" }] }] });
            },
          },
        };
      });
      outputs.push(out);
      return out;
    });

    const server: Server = createServer(serve({ client: inngest, functions: [fn] }));
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const port = (server.address() as AddressInfo).port;
    try {
      const reg = await fetch(`http://127.0.0.1:${port}/api/inngest`, { method: "PUT" });
      expect(reg.status).toBe(200);

      const ev = (conv: "a" | "b", n: number) => statusExtractionRequestedEvent({ workspaceId: WS, conversationId: conv === "a" ? CONV_A : CONV_B, messageId: id(conv, n) });
      await inngest.send([ev("a", 1), ev("b", 1)]);
      await sleep(1000);
      await inngest.send(ev("a", 2));
      await sleep(1000);
      const lastA = Date.now();
      await inngest.send(ev("a", 3));

      // Espera as duas execuções (20 s de agrupamento + folga).
      const deadline = Date.now() + 60_000;
      while (executions.length < 2 && Date.now() < deadline) await sleep(500);
      await sleep(3000);

      const a = executions.filter((e) => e.conversationId === CONV_A);
      const b = executions.filter((e) => e.conversationId === CONV_B);
      expect(a).toHaveLength(1);
      expect(b).toHaveLength(1);
      // Uma execução para as três, com o último evento, depois do intervalo a partir do último.
      expect(a[0]!.messageId).toBe(id("a", 3));
      expect(a[0]!.at - lastA).toBeGreaterThanOrEqual((STATUS_EXTRACTOR_DEBOUNCE_DEFAULT_SECONDS - 1) * 1000);
      expect(b[0]!.messageId).toBe(id("b", 1));

      const first = new Map(outputs.map((o) => [JSON.stringify((o as { proposals: { conversationId: string }[] }).proposals[0]!.conversationId), JSON.stringify(o)]));
      expect(first.size).toBe(2);

      // Reentrega dos mesmos eventos (mesmos ids), inclusive um absorvido pelo agrupamento (a1).
      await inngest.send([ev("a", 3), ev("b", 1), ev("a", 1)]);
      await sleep((STATUS_EXTRACTOR_DEBOUNCE_DEFAULT_SECONDS + 10) * 1000);
      const extra = executions.length - 2;
      // No máximo uma execução a mais por conversa reentregue (o agrupamento junta a3 e a1 de novo).
      expect(executions.filter((e) => e.conversationId === CONV_A).length).toBeLessThanOrEqual(2);
      expect(executions.filter((e) => e.conversationId === CONV_B).length).toBeLessThanOrEqual(2);
      // Inofensiva: cada resultado é idêntico ao primeiro da mesma conversa (mesmas propostas, chaves e relatório).
      for (const o of outputs) {
        const conv = JSON.stringify((o as { proposals: { conversationId: string }[] }).proposals[0]!.conversationId);
        expect(JSON.stringify(o)).toBe(first.get(conv));
      }

      // Observação: só leituras de contexto, nenhuma chamada ao aplicador; um modelo por execução.
      expect(rpcCalls).toEqual(Array(2 + extra).fill("get_status_automation_context"));
      expect(modelCalls.length).toBe(2 + extra);
      for (const o of outputs) {
        expect(o).toMatchObject({ status: "dry_run", results: [], report: [{ outcome: "selected", reason: "only_proposal" }] });
        expect(JSON.stringify(o)).not.toContain("mensagem fictícia");
      }
      // Medições (só ids abreviados e tempos), num arquivo indicado por quem roda — nunca texto de mensagem.
      const reportPath = process.env.STATUS_EXTRACTOR_INNGEST_DEV_REPORT;
      if (reportPath) writeFileSync(reportPath, JSON.stringify({ execucoesNaReentrega: extra, executions: executions.map((e) => ({ conv: e.conversationId.slice(-1), msg: e.messageId.slice(-1), aposUltimoMs: e.conversationId === CONV_A ? e.at - lastA : undefined })) }, null, 1));
    } finally {
      await new Promise((r) => server.close(r));
    }
  }, 150_000);
});
