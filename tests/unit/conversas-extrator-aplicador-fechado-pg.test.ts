/**
 * @vitest-environment node
 *
 * Conversas + IA — prova de aceitação: o extrator LÊ e PROPÕE com o aplicador FECHADO
 * (docs/decisoes/conversas-extrator.md, "Leitura separada do aplicador").
 *
 * Contra um Postgres LOCAL descartável com as migrations do repositório e o seed (o mesmo do pgTAP). Só roda com:
 *   - `STATUS_EXTRACTOR_PG_URL`: URL desse Postgres (nunca o hospedado);
 *   - `STATUS_EXTRACTOR_PG_MODULE`: pasta onde o pacote `pg` está instalado (o repositório não depende dele).
 * Tudo acontece numa única transação desfeita no fim: nada fica no banco.
 *
 * Cenário fictício, com a LEITURA do extrator autorizada para o escritório e o portão do APLICADOR fechado:
 *   1. conversa SEM vínculo (contato nenhum): o extrator propõe a situação do atendimento;
 *   2. conversa vinculada a um caso GANHO: o extrator propõe o atendimento e o andamento do caso.
 * Aceite: proposta válida (dry_run, nada recusado), ZERO chamadas ao aplicador e ZERO mudanças de estado (trilhas,
 * decisões, eventos, vínculos, cadastro, auditoria). O único registro novo é a reserva do lote do próprio extrator.
 * Prova extra: mesmo com `STATUS_EXTRACTOR_APPLY_ENABLED` ligado, o portão fechado no banco recusa tudo sem gravar.
 */
import { createRequire } from "node:module";
import { resolve } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { loadExtractionContext } from "@/server/status-extractor/context";
import type { StatusExtractionModel } from "@/server/status-extractor/model";
import { buildExtractionPrompt } from "@/server/status-extractor/prompt";
import { runStatusExtraction } from "@/server/status-extractor/run";

const PG_URL = process.env.STATUS_EXTRACTOR_PG_URL;
const PG_MODULE = process.env.STATUS_EXTRACTOR_PG_MODULE;

const ANA = "20000000-0000-0000-0000-000000000001";
const WS = "10000000-0000-0000-0000-000000000001";

type Row = Record<string, unknown>;
type PgClient = {
  query: (sql: string, params?: unknown[]) => Promise<{ rows: Row[] }>;
  release: () => void;
};
type PgPool = { connect: () => Promise<PgClient>; end: () => Promise<void> };

describe.skipIf(!PG_URL || !PG_MODULE)("extrator propõe com o aplicador fechado (Postgres local)", () => {
  let pool: PgPool;
  let db: PgClient;
  const rpcCalls: string[] = [];
  let unlinked = "";
  let linked = "";
  let opportunity = "";

  /** RPC como o processamento interno (service_role), na transação do teste, com o formato do supabase-js. */
  const rpc = async (name: string, args: Record<string, unknown> = {}) => {
    rpcCalls.push(name);
    const keys = Object.keys(args);
    const sql = `select to_jsonb(public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")})) as r`;
    await db.query("savepoint rpc");
    try {
      await db.query("set local role service_role");
      const r = (await db.query(sql, keys.map((k) => args[k]))).rows[0]!.r;
      await db.query("reset role");
      await db.query("release savepoint rpc");
      return { data: r, error: null };
    } catch (e) {
      await db.query("rollback to savepoint rpc");
      await db.query("reset role");
      return { data: null, error: { message: (e as Error).message } };
    }
  };
  const client = { rpc } as never;

  const one = async (sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows[0]!;
  const asAna = async (sql: string, params: unknown[] = []) => {
    await db.query("set local role authenticated");
    await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: ANA, role: "authenticated" })]);
    const row = await one(sql, params);
    await db.query("reset role");
    return row;
  };

  /** Mensagem fictícia do CLIENTE (texto ou documento), com horário de origem do provedor. */
  async function clientMessage(conversation: string, kind: "text" | "document", text: string | null) {
    const row = await one(
      `insert into public.messages (workspace_id, conversation_id, channel_id, direction, status, origin, sender_classification,
         content_kind, body_text, provider, provider_message_id, created_at)
       select c.workspace_id, c.id, c.channel_id, 'inbound', 'delivered', 'inbound', 'external', $2, $3, 'ycloud',
              'pm-aceite-' || gen_random_uuid(), clock_timestamp()
       from public.conversations c where c.id = $1
       returning id`,
      [conversation, kind, text],
    );
    await db.query("select set_config('praxis.message_origin_writer', 'on', true)");
    await db.query("update public.messages set origin_time_at = clock_timestamp() - interval '10 seconds', origin_time_source = 'provider_send_time' where id = $1", [row.id]);
    await db.query("select set_config('praxis.message_origin_writer', '', true)");
    return row.id as string;
  }

  /** Mensagem fictícia do ESCRITÓRIO enviada pelo CRM. */
  async function officeMessage(conversation: string, text: string) {
    const row = await one(
      `insert into public.messages (workspace_id, conversation_id, channel_id, direction, status, origin, sender_classification,
         content_kind, body_text, provider, provider_message_id, sent_by, client_dedupe_key, origin_correlation_kind, origin_correlation_ref, created_at)
       select c.workspace_id, c.id, c.channel_id, 'outbound', 'sent', 'crm', 'internal', 'text', $2, 'ycloud', x.pm, $3,
              gen_random_uuid(), 'crm_outbox', x.pm, clock_timestamp()
       from public.conversations c, (select 'pm-aceite-' || gen_random_uuid() as pm) x where c.id = $1
       returning id`,
      [conversation, text, ANA],
    );
    return row.id as string;
  }

  /**
   * Retrato de TUDO que o aplicador ou um vínculo mudaria (a reserva do lote fica de fora, de propósito): contagens e,
   * por trilha, a linha inteira (status de cada trilha, versão, pausa, marco humano, datas), além das linhas inteiras de
   * casos, leads, contatos e conversas. Qualquer coluna que mude em qualquer trilha quebra a igualdade.
   */
  const state = async () =>
    one(`select
      (select count(*) from public.status_tracks)::int as tracks,
      (select coalesce(sum(version), 0) from public.status_tracks)::int as track_versions,
      (select count(*) from public.status_track_automation_decisions)::int as decisions,
      (select count(*) from public.status_track_events)::int as events,
      (select count(*) from public.audit_logs)::int as audits,
      (select count(*) from public.contacts)::int as contacts,
      (select count(*) from public.leads)::int as leads,
      (select count(*) from public.opportunities)::int as opportunities,
      (select count(*) from public.activities)::int as activities,
      (select string_agg(id || ':' || coalesce(contact_id::text, '-') || ':' || coalesce(lead_id::text, '-') || ':' || coalesce(opportunity_id::text, '-') || ':' || needs_link_review, ',' order by id)
         from public.conversations) as links,
      (select coalesce(json_agg(json_build_object('id', t.id, 'track', t.track, 'attendance_status', t.attendance_status,
                 'case_progress_status', t.case_progress_status, 'version', t.version, 'row', t::text) order by t.id), '[]'::json)
         from public.status_tracks t) as track_rows,
      (select string_agg(o::text, E'\n' order by o.id) from public.opportunities o) as opportunity_rows,
      (select string_agg(l::text, E'\n' order by l.id) from public.leads l) as lead_rows,
      (select string_agg(c::text, E'\n' order by c.id) from public.contacts c) as contact_rows,
      (select string_agg(c::text, E'\n' order by c.id) from public.conversations c) as conversation_rows`);

  /** Modelo SIMULADO: propõe a partir do conteúdo que o CRM montou (referências temporárias, nunca ids). */
  function fakeModel(proposalsFor: (refs: { lastText: string; lastOffice: string | null }) => unknown[], conversation: string): StatusExtractionModel {
    return {
      id: "simulado.aceite",
      complete: async () => {
        const ctx = await loadExtractionContext(client, WS, conversation);
        const { refs } = buildExtractionPrompt(ctx);
        const byId = new Map([...refs.messages].map(([ref, id]) => [id, ref]));
        const texts = ctx.messages.filter((m) => m.author === "client" && m.content_kind === "text");
        const office = ctx.messages.filter((m) => m.author === "office");
        return JSON.stringify({
          proposals: proposalsFor({ lastText: byId.get(texts.at(-1)!.message_id)!, lastOffice: office.length ? byId.get(office.at(-1)!.message_id)! : null }),
        });
      },
    } as unknown as StatusExtractionModel;
  }

  beforeAll(async () => {
    const { Pool } = createRequire(resolve(PG_MODULE ?? ".", "index.js"))("pg") as { Pool: new (o: object) => PgPool };
    pool = new Pool({ connectionString: PG_URL, max: 1 });
    db = await pool.connect();
    await db.query("begin");

    // Portões: LEITURA do extrator aberta; APLICADOR fechado (como nasce).
    await db.query("insert into public.status_extractor_read_grants (workspace_id, activation_ref, expires_at) values ($1, 'aceite-local', now() + interval '1 day')", [WS]);
    expect((await one("select enabled from public.status_track_automation_gate where singleton")).enabled).toBe(false);

    const channel = (
      await one(
        `insert into public.whatsapp_channels (workspace_id, label, display_phone_number, created_by, provider, is_simulator, environment, routing_key)
         values ($1, 'Canal de aceite', '+5541900006600', $2, 'ycloud', false, 'preview', 'rota-aceite-extrator') returning id`,
        [WS, ANA],
      )
    ).id as string;
    const conversation = async (phone: string, contact: string | null, lead: string | null) => {
      const identity = (
        await one(
          "insert into public.whatsapp_identities (workspace_id, channel_id, provider, environment, phone_e164) values ($1, $2, 'ycloud', 'preview', $3) returning id",
          [WS, channel, phone],
        )
      ).id;
      return (
        await one(
          "insert into public.conversations (workspace_id, channel_id, identity_id, contact_id, lead_id) values ($1, $2, $3, $4, $5) returning id",
          [WS, channel, identity, contact, lead],
        )
      ).id as string;
    };

    // 1) Sem vínculo.
    unlinked = await conversation("+5541999996601", null, null);
    // Trilha existente, por decisão HUMANA real (versão 1), ANTES das mensagens: o retrato compara linha a linha.
    await asAna("select set_conversation_attendance_status($1::uuid, 'novo', 0) as r", [unlinked]);
    await clientMessage(unlinked, "text", "Olá, gostaria de falar com o escritório.");

    // 2) Vinculada a um caso ganho.
    const contact = (await asAna("select (create_contact($1::uuid, 'pf', 'Contato Aceite Fictício', null, null, null)).id as id", [WS])).id as string;
    const lead = (await asAna("select create_lead($1::uuid, $2::uuid, 'Cível', 'Aceite', '{}'::text[], 'media', $3::uuid) as id", [WS, contact, ANA])).id as string;
    opportunity = (await asAna("select create_opportunity($1::uuid) as id", [lead])).id as string;
    await asAna("select win_opportunity($1::uuid, 0, 100000, 'fixed') as ok", [opportunity]);
    linked = await conversation("+5541999996602", contact, lead);
    await asAna("select set_conversation_attendance_status($1::uuid, 'novo', 0) as r", [linked]);
    await asAna("select set_opportunity_case_progress($1::uuid, 'em_analise', 0) as r", [opportunity]);
    // As decisões humanas foram há 1 minuto (as mensagens fictícias têm horário de origem de 10 s atrás; uma decisão
    // MAIS NOVA que elas as tornaria inelegíveis, como manda a #358). Só o marco é recuado; o resto da linha é real.
    await db.query(
      "update public.status_tracks set manual_decided_at = manual_decided_at - interval '1 minute' where conversation_id = any($1::uuid[]) or opportunity_id = $2",
      [[unlinked, linked], opportunity],
    );
    await officeMessage(linked, "Pode nos enviar os documentos do processo?");
    await clientMessage(linked, "text", "Bom dia, vou separar e envio.");
  });

  afterAll(async () => {
    if (db) {
      await db.query("rollback").catch(() => undefined);
      db.release();
    }
    await pool?.end();
  });

  it("o contexto sai com o aplicador fechado: sem vínculo (sem caso) e com o caso ganho", async () => {
    const a = await loadExtractionContext(client, WS, unlinked);
    expect(a.case).toBeNull();
    // Sem contato, o vínculo não está resolvido: a regra do banco, igual à do aplicador.
    expect(a.case_unavailable_reason).toBe("conversation_link_unresolved");
    const b = await loadExtractionContext(client, WS, linked);
    expect(b.case?.opportunity_id).toBe(opportunity);
  });

  it("conversa sem vínculo: proposta válida do atendimento, zero aplicador, zero mudança", async () => {
    const before = await state();
    rpcCalls.length = 0;
    const r = await runStatusExtraction({
      client,
      workspaceId: WS,
      conversationId: unlinked,
      env: { STATUS_EXTRACTOR_ENABLED: "true" },
      model: fakeModel(({ lastText }) => [
        { track: "attendance", change: "set_status", to_status: "aguardando_escritorio", step_ref: null, evidence: [{ message_ref: lastText, statement: "fact" }] },
      ], unlinked),
    });
    expect(r.status).toBe("dry_run");
    if (r.status !== "dry_run") return;
    expect(r.rejected).toEqual([]);
    expect(r.proposals).toEqual([expect.objectContaining({ workspaceId: WS, conversationId: unlinked, track: "attendance", toStatus: "aguardando_escritorio", opportunityId: null, expectedVersion: 1 })]);
    expect(r.results).toEqual([]);
    expect(rpcCalls).not.toContain("apply_status_track_automation");
    expect(await state()).toEqual(before);
  });

  it("conversa vinculada a caso ganho: propostas válidas do atendimento e do caso, zero aplicador, zero mudança", async () => {
    const before = await state();
    // O retrato não é vazio: as trilhas que as propostas miram existem (decisão humana, versão 1) e entram na
    // comparação linha a linha (status, versão, pausa, marco humano, datas).
    const tracks = before.track_rows as { track: string; attendance_status: string | null; case_progress_status: string | null; version: number }[];
    expect(tracks.filter((t) => t.track !== "commercial_stage").map((t) => [t.track, t.attendance_status ?? t.case_progress_status, t.version]).sort()).toEqual([
      ["attendance", "novo", 1],
      ["attendance", "novo", 1],
      ["case_progress", "em_analise", 1],
    ]);
    rpcCalls.length = 0;
    const r = await runStatusExtraction({
      client,
      workspaceId: WS,
      conversationId: linked,
      env: { STATUS_EXTRACTOR_ENABLED: "true" },
      model: fakeModel(({ lastText, lastOffice }) => [
        { track: "attendance", change: "set_status", to_status: "aguardando_escritorio", step_ref: null, evidence: [{ message_ref: lastText, statement: "fact" }] },
        { track: "case_progress", change: "set_status", to_status: "aguardando_documentos", step_ref: null, evidence: [{ message_ref: lastOffice, statement: "fact" }] },
      ], linked),
    });
    expect(r.status).toBe("dry_run");
    if (r.status !== "dry_run") return;
    expect(r.rejected).toEqual([]);
    expect(r.report.map((e) => e.outcome)).toEqual(["selected", "selected"]);
    expect(r.proposals).toHaveLength(2);
    expect(r.proposals).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ track: "attendance", conversationId: linked, opportunityId: null }),
        expect.objectContaining({ track: "case_progress", conversationId: linked, opportunityId: opportunity, toStatus: "aguardando_documentos", expectedVersion: 1 }),
      ]),
    );
    expect(rpcCalls).not.toContain("apply_status_track_automation");
    expect(await state()).toEqual(before);
  });

  it("o único registro novo é a reserva do lote do próprio extrator (uma por conversa)", async () => {
    const batches = await one(
      "select count(*)::int as n, count(*) filter (where state = 'completed')::int as done from public.status_extractor_batches where conversation_id = any($1::uuid[])",
      [[unlinked, linked]],
    );
    expect(batches).toEqual({ n: 2, done: 2 });
  });

  it("aplicação ligada por variável, portão do banco fechado: o aplicador recusa tudo e nada é gravado", async () => {
    await clientMessage(linked, "text", "Mais uma mensagem fictícia.");
    const before = await state();
    rpcCalls.length = 0;
    const r = await runStatusExtraction({
      client,
      workspaceId: WS,
      conversationId: linked,
      env: { STATUS_EXTRACTOR_ENABLED: "true", STATUS_EXTRACTOR_APPLY_ENABLED: "true" },
      model: fakeModel(({ lastText }) => [
        { track: "attendance", change: "set_status", to_status: "aguardando_escritorio", step_ref: null, evidence: [{ message_ref: lastText, statement: "fact" }] },
      ], linked),
    });
    // Pedir para aplicar não é aplicar: o status diz que o portão do banco recusou tudo.
    expect(r.status).toBe("apply_disabled");
    if (r.status !== "apply_disabled") return;
    expect(r.results).toEqual([{ ok: false, code: "automation_disabled" }]);
    expect(await state()).toEqual(before);
  });
});
