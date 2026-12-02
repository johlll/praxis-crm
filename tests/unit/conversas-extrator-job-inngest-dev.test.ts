/**
 * @vitest-environment node
 *
 * Validação LOCAL do job do extrator contra o servidor de desenvolvimento do Inngest e a reserva de lote REAL no
 * Postgres — agrupamento, reentrega e execuções simultâneas de verdade, não simulados. OPT-IN: só roda com
 *   - `STATUS_EXTRACTOR_INNGEST_DEV_URL`: servidor local do Inngest (ex.: `npx inngest-cli@1.52.0 dev --no-discovery
 *     --no-poll` → `http://127.0.0.1:8288`);
 *   - `STATUS_EXTRACTOR_INNGEST_DEV_PG_URL`: Postgres LOCAL descartável com as migrations do repositório e o seed;
 *   - `STATUS_EXTRACTOR_INNGEST_DEV_PG_MODULE`: pasta onde o pacote `pg` está instalado (o repositório não depende dele).
 * Fora disso é pulado, inclusive no CI (lá a reserva é provada pelo pgTAP 66 e por
 * scripts/extrator-lote-concurrency-check.sh).
 *
 * Nada real além do banco local: conversas e mensagens sintéticas (criadas aqui), contexto fictício montado com os ids
 * delas, modelo SIMULADO que conta as chamadas. DUAS funções com o mesmo gatilho e a mesma configuração (a padrão,
 * 20 s) — dois jobs concorrentes de verdade para o mesmo lote. Cenário e contagem de chamadas ao modelo:
 *   1. conversa A: três mensagens a 1 s; conversa B: um documento do cliente com `text: null` (e o modelo põe um trecho
 *      de conversa em `to_status` do caso); conversa C: só mensagens cortadas → A 1, B 1, C 0;
 *   2. reentrega dos mesmos eventos (inclusive a1, absorvida pelo agrupamento) → nenhuma chamada nova;
 *   3. mensagem nova elegível em A → A 2;
 *   4. mensagem nova cortada em A → nenhuma chamada nova.
 * Em todas: observação, zero chamadas ao aplicador, nenhum texto no que o passo devolve (o que o Inngest guarda).
 */
import { writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { createRequire } from "node:module";
import type { AddressInfo } from "node:net";
import { resolve } from "node:path";

import { Inngest } from "inngest";
import { serve } from "inngest/node";
import { describe, expect, it } from "vitest";

import type { ExtractionContext } from "@/server/status-extractor/context";
import {
  handleStatusExtractionRequested,
  statusExtractionFunctionConfig,
  statusExtractionRequestedEvent,
  STATUS_EXTRACTOR_DEBOUNCE_DEFAULT_SECONDS,
} from "@/server/status-extractor/job";

const DEV_URL = process.env.STATUS_EXTRACTOR_INNGEST_DEV_URL;
const PG_URL = process.env.STATUS_EXTRACTOR_INNGEST_DEV_PG_URL;
const PG_MODULE = process.env.STATUS_EXTRACTOR_INNGEST_DEV_PG_MODULE;

const WS = "10000000-0000-0000-0000-000000000001"; // Escritório Um (seed)
const ANA = "20000000-0000-0000-0000-000000000001"; // owner do Escritório Um (seed)
const OPP = "30000000-0000-4000-8000-0000000000b0"; // caso fictício só do contexto simulado
const FRAGMENT = "Oi doutor, segue meu RG ok";
const LONG = "Enviei os documentos, na verdade ainda não ".repeat(40).slice(0, 1500);

type Pool = { query: (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>; end: () => Promise<void> };
type Msg = ExtractionContext["messages"][number];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe.skipIf(!DEV_URL || !PG_URL || !PG_MODULE)("job do extrator no servidor local do Inngest com a reserva real no Postgres", () => {
  it("uma chamada ao modelo por lote: dois jobs concorrentes, reentrega, mensagem nova e lote só de textos cortados", async () => {
    const { Pool: PgPool } = createRequire(resolve(PG_MODULE ?? ".", "index.js"))("pg") as { Pool: new (o: object) => Pool };
    const pool = new PgPool({ connectionString: PG_URL, max: 8 });

    // ---- Dados sintéticos no banco local (só o que a reserva confere: conversa e mensagens do escritório).
    const one = async (sql: string, params: unknown[] = []) => (await pool.query(sql, params)).rows[0]!;
    const slug = `extrator-dev-${Date.now()}`;
    const canal = (await one(
      `insert into public.whatsapp_channels (workspace_id, label, display_phone_number, created_by, provider, is_simulator, environment, routing_key)
       values ($1, 'Canal validação extrator', '+5541900006700', $2, 'ycloud', false, 'preview', $3) returning id`, [WS, ANA, slug])).id as string;
    const conv = async (phone: string) => {
      const ident = (await one(`insert into public.whatsapp_identities (workspace_id, channel_id, provider, environment, phone_e164)
        values ($1, $2, 'ycloud', 'preview', $3) returning id`, [WS, canal, phone])).id;
      return (await one(`insert into public.conversations (workspace_id, channel_id, identity_id) values ($1, $2, $3) returning id`, [WS, canal, ident])).id as string;
    };
    const suffix = String(Date.now()).slice(-6);
    const CONV_A = await conv(`+55419${suffix}01`);
    const CONV_B = await conv(`+55419${suffix}02`);
    const CONV_C = await conv(`+55419${suffix}03`);
    const insertMsg = async (c: string, kind: "text" | "document", body: string | null) =>
      (await one(`insert into public.messages (workspace_id, conversation_id, channel_id, direction, status, origin, sender_classification,
          content_kind, body_text, provider, provider_message_id)
        values ($1, $2, $3, 'inbound', 'delivered', 'inbound', 'external', $4, $5, 'ycloud', $6) returning id`,
        [WS, c, canal, kind, body, `pm-dev-${Math.random().toString(36).slice(2)}`])).id as string;

    // ---- Contextos "lidos do banco" no momento da execução (fictícios, com os ids reais das mensagens).
    const msg = (id: string, over: Partial<Msg> = {}): Msg => ({
      message_id: id, author: "client", content_kind: "text", text: "mensagem fictícia", text_truncated: false,
      eligible_attendance: true, eligible_case: true, ...over,
    });
    const messages = new Map<string, Msg[]>([[CONV_A, []], [CONV_B, []], [CONV_C, []]]);
    const add = async (c: string, over: Partial<Msg> = {}) => {
      const id = await insertMsg(c, over.content_kind === "document" ? "document" : "text", over.content_kind === "document" ? null : "mensagem fictícia");
      messages.get(c)!.push(msg(id, over));
      return id;
    };
    const contextOf = (c: string): ExtractionContext => ({
      workspace_id: WS,
      conversation_id: c,
      attendance: { status: "aguardando_cliente", version: 1, paused: false },
      case: c === CONV_B ? { opportunity_id: OPP, status: "aguardando_documentos", version: 1, paused: false, plan: null } : null,
      case_unavailable_reason: c === CONV_B ? null : "no_case",
      messages: messages.get(c)!.map((m) => (c === CONV_B ? m : { ...m, eligible_case: false })),
    });

    // ---- Contadores.
    const modelCalls = new Map<string, number>([[CONV_A, 0], [CONV_B, 0], [CONV_C, 0]]);
    const executions: { fn: string; conversationId: string }[] = [];
    const rpcNames = new Set<string>();
    const outputs: { fn: string; conversationId: string; out: unknown }[] = [];
    const calls = () => ({ A: modelCalls.get(CONV_A), B: modelCalls.get(CONV_B), C: modelCalls.get(CONV_C) });

    const rpc = async (name: string, args: Record<string, unknown> = {}) => {
      rpcNames.add(name);
      if (name === "get_status_automation_context") return { data: contextOf(args.p_conversation_id as string), error: null };
      if (name !== "claim_status_extraction_batch" && name !== "finish_status_extraction_batch") return { data: null, error: { message: "unexpected" } };
      // A função REAL do banco, como o processamento interno (service_role), numa transação própria.
      const keys = Object.keys(args);
      const client = await (pool as unknown as { connect: () => Promise<Pool & { release: () => void }> }).connect();
      try {
        await client.query("begin");
        await client.query("set local role service_role");
        const sql = `select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")}) as r`;
        const r = (await client.query(sql, keys.map((k) => args[k]))).rows[0]!.r;
        await client.query("commit");
        return { data: r, error: null };
      } catch (e) {
        await client.query("rollback").catch(() => undefined);
        return { data: null, error: { message: (e as Error).message } };
      } finally {
        client.release();
      }
    };

    const answer = (conversationId: string, user: string) => {
      const sent = (JSON.parse(user) as { mensagens: { ref: string; content_kind: string; text_truncated: boolean }[] }).mensagens;
      const last = sent.filter((m) => !m.text_truncated).at(-1)!.ref;
      const att = { track: "attendance", change: "set_status", to_status: "aguardando_escritorio", step_ref: null, evidence: [{ message_ref: last, statement: "fact" }] };
      // Conversa B: o modelo simulado põe um trecho de conversa no status do caso.
      const proposals = conversationId === CONV_B ? [{ ...att, track: "case_progress", to_status: FRAGMENT }, att] : [att];
      return JSON.stringify({ proposals });
    };

    const inngest = new Inngest({ id: "extrator-validacao-local", isDev: true, baseUrl: DEV_URL ?? "" });
    const make = (fnId: string) =>
      inngest.createFunction({ ...statusExtractionFunctionConfig({}), id: fnId }, async ({ event, step }) => {
        const data = (event as unknown as { data: { conversationId: string } }).data;
        const out = await handleStatusExtractionRequested({ event, step }, () => {
          executions.push({ fn: fnId, conversationId: data.conversationId });
          return {
            env: { STATUS_EXTRACTOR_ENABLED: "true", STATUS_EXTRACTOR_APPLY_ENABLED: "true" },
            client: { rpc } as never,
            model: {
              id: "simulado.modelo",
              complete: async ({ user }: { user: string }) => {
                modelCalls.set(data.conversationId, modelCalls.get(data.conversationId)! + 1);
                return answer(data.conversationId, user);
              },
            },
          };
        });
        outputs.push({ fn: fnId, conversationId: data.conversationId, out });
        return out;
      });
    // Dois jobs para o mesmo evento: rodam ao mesmo tempo para o mesmo lote.
    const fns = [make("conversas-status-extractor"), make("conversas-status-extractor-paralelo")];

    const server: Server = createServer(serve({ client: inngest, functions: fns }));
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const port = (server.address() as AddressInfo).port;
    const ev = (c: string, messageId: string) => statusExtractionRequestedEvent({ workspaceId: WS, conversationId: c, messageId });
    const waitExecutions = async (n: number) => {
      const deadline = Date.now() + 90_000;
      while (executions.length < n && Date.now() < deadline) await sleep(500);
      await sleep(4000);
    };
    const report: Record<string, unknown> = {};
    try {
      expect((await fetch(`http://127.0.0.1:${port}/api/inngest`, { method: "PUT" })).status).toBe(200);

      // 1. Três mensagens próximas em A; documento sem texto em B; só textos cortados em C.
      const a1 = await add(CONV_A);
      const b1 = await add(CONV_B, { content_kind: "document", text: null });
      const c1 = await add(CONV_C, { text: LONG, text_truncated: true });
      const c2 = await add(CONV_C, { text: LONG, text_truncated: true });
      await inngest.send([ev(CONV_A, a1), ev(CONV_B, b1), ev(CONV_C, c1)]);
      await sleep(1000);
      const a2 = await add(CONV_A);
      await inngest.send([ev(CONV_A, a2), ev(CONV_C, c2)]);
      await sleep(1000);
      const a3 = await add(CONV_A);
      await inngest.send(ev(CONV_A, a3));
      await waitExecutions(6); // 2 funções × 3 conversas
      report.fase1 = { chamadasAoModelo: calls(), execucoes: executions.length };
      expect(calls()).toEqual({ A: 1, B: 1, C: 0 });

      // 2. Reentrega dos mesmos eventos (a1 já tinha sido absorvida pelo agrupamento).
      const before2 = executions.length;
      await inngest.send([ev(CONV_A, a3), ev(CONV_B, b1), ev(CONV_A, a1)]);
      await sleep((STATUS_EXTRACTOR_DEBOUNCE_DEFAULT_SECONDS + 12) * 1000);
      report.fase2 = { chamadasAoModelo: calls(), execucoesNovas: executions.length - before2 };
      expect(calls()).toEqual({ A: 1, B: 1, C: 0 });

      // 3. Mensagem nova elegível em A: nova análise.
      const before3 = executions.length;
      const a4 = await add(CONV_A);
      await inngest.send(ev(CONV_A, a4));
      await waitExecutions(before3 + 2);
      report.fase3 = { chamadasAoModelo: calls(), execucoesNovas: executions.length - before3 };
      expect(calls()).toEqual({ A: 2, B: 1, C: 0 });

      // 4. Mensagem nova cortada em A: não pode servir de evidência, nenhuma chamada.
      const before4 = executions.length;
      const a5 = await add(CONV_A, { text: LONG, text_truncated: true });
      await inngest.send(ev(CONV_A, a5));
      await waitExecutions(before4 + 2);
      report.fase4 = { chamadasAoModelo: calls(), execucoesNovas: executions.length - before4 };
      expect(calls()).toEqual({ A: 2, B: 1, C: 0 });

      // Banco: um lote por análise (A: a3 e a4; B: b1; C: nenhum), todos concluídos.
      const lotes = (await pool.query(
        `select conversation_id, latest_message_id, state, outcome, claim_count from public.status_extractor_batches where conversation_id = any($1) order by claimed_at`,
        [[CONV_A, CONV_B, CONV_C]])).rows;
      const byId = (x: unknown[], y: unknown[]) => String(x[1]).localeCompare(String(y[1]));
      expect(lotes.map((l) => [l.conversation_id, l.latest_message_id, l.state, l.outcome, l.claim_count]).sort(byId)).toEqual(
        [
          [CONV_A, a3, "completed", "answered", 1],
          [CONV_B, b1, "completed", "answered", 1],
          [CONV_A, a4, "completed", "answered", 1],
        ].sort(byId),
      );

      // O que o passo devolve (e o Inngest guarda): só campos controlados; nada de texto, nem o trecho do modelo.
      const statuses = outputs.map((o) => (o.out as { status: string; model_call: string }));
      for (const o of outputs) {
        const json = JSON.stringify(o.out);
        expect(json).not.toContain("mensagem fictícia");
        expect(json).not.toContain(FRAGMENT.slice(0, 10));
        expect(json).not.toContain("Enviei");
      }
      const answered = outputs.filter((o) => (o.out as { model_call: string }).model_call === "answered");
      expect(answered).toHaveLength(3);
      const bOut = answered.find((o) => o.conversationId === CONV_B)!.out as { proposals: { track: string; to_status: string | null; outcome: string; reason: string }[] };
      expect(bOut.proposals.map((p) => [p.track, p.to_status, p.outcome, p.reason])).toEqual([
        ["case_progress", null, "rejected", "not_in_catalog"],
        ["attendance", "aguardando_escritorio", "selected", "only_proposal"],
      ]);
      // Observação: só contexto e reserva; nenhuma chamada ao aplicador.
      expect([...rpcNames].sort()).toEqual(["claim_status_extraction_batch", "finish_status_extraction_batch", "get_status_automation_context"]);

      report.total = {
        chamadasAoModelo: calls(),
        execucoes: executions.length,
        porResultado: statuses.reduce<Record<string, number>>((acc, s) => ({ ...acc, [s.status]: (acc[s.status] ?? 0) + 1 }), {}),
        lotesNoBanco: lotes.length,
      };
      const reportPath = process.env.STATUS_EXTRACTOR_INNGEST_DEV_REPORT;
      if (reportPath) writeFileSync(reportPath, JSON.stringify(report, null, 1));
    } finally {
      await new Promise((r) => server.close(r));
      await pool.end();
    }
  }, 300_000);
});
