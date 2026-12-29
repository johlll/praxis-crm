/**
 * Assistente com a OpenAI — sem rede: a chamada é simulada. Conferem:
 *   - o pedido enviado (modelo, store: false, esquema fechado, teto de saída, contexto mínimo, sem escritório);
 *   - a leitura da resposta (operação, campos, pedido novo, "nenhuma");
 *   - falhas viram "indisponível" (rede, tempo, HTTP, recusa, resposta incompleta ou fora do esquema);
 *   - o limite diário é reservado ANTES e, recusado, o modelo não é chamado;
 *   - o ambiente só liga o modelo com escolha explícita e chave, e nunca em Production sem a liberação;
 *   - no servidor: uma chamada por mensagem, mensagens claras de indisponível e de limite, confirmação sem modelo.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

import type * as PermissionsModule from "@/server/authz/permissions";
import {
  createOpenAIInterpreter,
  OPENAI_RESPONSES_URL,
  outputTextOf,
  PROPOSAL_SCHEMA,
  type ModelCallLog,
} from "@/server/assistant/openai-interpreter";
import { assistantModelConfig, chooseInterpreter, DEFAULT_ASSISTANT_MODEL, interpreterInfo } from "@/server/assistant/interpreter-choice";

type Output = {
  operation: string;
  fresh: boolean;
  name: string | null;
  legalArea: string | null;
  summary: string | null;
  phone: string | null;
  email: string | null;
  unsupportedAction: string | null;
};

const none: Output = {
  operation: "none",
  fresh: false,
  name: null,
  legalArea: null,
  summary: null,
  phone: null,
  email: null,
  unsupportedAction: null,
};

const apiBody = (output: unknown, status = "completed") => ({
  status,
  output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: JSON.stringify(output) }] }],
});

const okResponse = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

function fakeFetch(respond: () => Promise<Response> | Response) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fn = async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return respond();
  };
  return { fn, calls };
}

const interpreterWith = (respond: () => Promise<Response> | Response, reserve: () => Promise<boolean> = async () => true) => {
  const f = fakeFetch(respond);
  const logs: ModelCallLog[] = [];
  let t = 1000;
  const interpreter = createOpenAIInterpreter({
    apiKey: "sk-teste",
    model: "modelo-teste",
    reserve,
    fetch: f.fn,
    log: (entry) => logs.push(entry),
    now: () => (t += 250),
  });
  return { interpreter, calls: f.calls, logs };
};

const ctx = { pending: null, legalAreas: ["Família", "Imobiliário"] };

describe("pedido enviado à OpenAI", () => {
  it("um POST com modelo, store: false, esquema fechado e teto de saída, sem escritório", async () => {
    const { interpreter, calls } = interpreterWith(() => okResponse(apiBody({ ...none, operation: "diagnose_attention" })));
    await interpreter.interpret("O que precisa da minha atenção hoje?", ctx);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe(OPENAI_RESPONSES_URL);
    const headers = calls[0]!.init.headers as Record<string, string>;
    expect(headers.authorization).toBe("Bearer sk-teste");
    const body = JSON.parse(String(calls[0]!.init.body));
    expect(body).toMatchObject({ model: "modelo-teste", store: false, max_output_tokens: expect.any(Number) });
    expect(body.text.format).toEqual({ type: "json_schema", name: "proposta_assistente", strict: true, schema: PROPOSAL_SCHEMA });
    expect(body.input.at(-1)).toEqual({ role: "user", content: "O que precisa da minha atenção hoje?" });
    expect(JSON.stringify(body)).not.toContain("workspace");
    expect(body.input[0].content).toContain("Família, Imobiliário");
  });

  it("o esquema exige todos os campos e não aceita campo extra (modo estrito)", () => {
    expect(PROPOSAL_SCHEMA.additionalProperties).toBe(false);
    expect([...PROPOSAL_SCHEMA.required].sort()).toEqual(Object.keys(PROPOSAL_SCHEMA.properties).sort());
  });

  it("com cadastro aberto, conta o que já foi preenchido e o que falta, sem mandar os valores", async () => {
    const { interpreter, calls } = interpreterWith(() => okResponse(apiBody(none)));
    await interpreter.interpret("Família", { pending: { name: "Ana Ribeiro" }, legalAreas: [] });
    const body = JSON.parse(String(calls[0]!.init.body));
    expect(body.input[0].content).toContain("Já preenchido: name");
    expect(body.input[0].content).toContain("Falta: legalArea");
    expect(body.input[0].content).not.toContain("Ana Ribeiro");
  });
});

describe("leitura da resposta", () => {
  it("diagnóstico", async () => {
    const { interpreter } = interpreterWith(() => okResponse(apiBody({ ...none, operation: "diagnose_attention" })));
    expect(await interpreter.interpret("pendências?", ctx)).toEqual({ operation: "diagnose_attention", params: {} });
  });

  it("cadastro novo com os campos ditos; vazios e null ficam de fora", async () => {
    const { interpreter } = interpreterWith(() =>
      okResponse(
        apiBody({
          operation: "propose_client_registration",
          fresh: true,
          name: " Ana Ribeiro ",
          legalArea: "Imobiliário",
          summary: "Regularização de imóvel",
          phone: null,
          email: "",
          unsupportedAction: null,
        }),
      ),
    );
    expect(await interpreter.interpret("Cadastre Ana Ribeiro para regularização de imóvel", ctx)).toEqual({
      operation: "propose_client_registration",
      fresh: true,
      params: { name: "Ana Ribeiro", legalArea: "Imobiliário", summary: "Regularização de imóvel" },
    });
  });

  it("resposta a um cadastro aberto não começa do zero", async () => {
    const { interpreter } = interpreterWith(() =>
      okResponse(apiBody({ ...none, operation: "propose_client_registration", legalArea: "Família" })),
    );
    expect(await interpreter.interpret("Família", { pending: { name: "Ana" }, legalAreas: [] })).toEqual({
      operation: "propose_client_registration",
      params: { legalArea: "Família" },
    });
  });

  it("pedido com duas coisas vira “múltiplo”, sem escolher por ele", async () => {
    const { interpreter } = interpreterWith(() => okResponse(apiBody({ ...none, operation: "multiple" })));
    expect(await interpreter.interpret("O que tenho pra hoje? E cadastra Rafa", ctx)).toEqual({ operation: null, reason: "multiple" });
  });

  it("as instruções pedem “nenhuma” para respostas vagas e fresh só para cadastro novo explícito", async () => {
    const { interpreter, calls } = interpreterWith(() => okResponse(apiBody(none)));
    await interpreter.interpret("pode ser", { pending: { name: "Bruno" }, legalAreas: [] });
    const body = JSON.parse(String(calls[0]!.init.body));
    expect(body.instructions).toContain("pode ser");
    expect(body.instructions).toContain("fresh: true SOMENTE");
    expect(body.instructions).toContain("multiple");
  });

  it("pedido explícito fora da lista vira “unsupported”, com a ação em uma linha curta", async () => {
    const { interpreter } = interpreterWith(() =>
      okResponse(apiBody({ ...none, operation: "unsupported", unsupportedAction: "  marcar \"casos\"\ncomo ganhos  " })),
    );
    expect(await interpreter.interpret("Marque o caso da Marina como ganho.", ctx)).toEqual({
      operation: null,
      reason: "unsupported",
      action: "marcar casos como ganhos",
    });
    const semAcao = interpreterWith(() => okResponse(apiBody({ ...none, operation: "unsupported" })));
    expect(await semAcao.interpreter.interpret("apague tudo", ctx)).toEqual({ operation: null, reason: "unsupported" });
  });

  it("cancelar e “nenhuma”", async () => {
    let out: Output = { ...none, operation: "cancel_registration" };
    const { interpreter } = interpreterWith(() => okResponse(apiBody(out)));
    expect(await interpreter.interpret("esquece", { pending: { name: "Ana" }, legalAreas: [] })).toEqual({ operation: "cancel_registration", params: {} });
    out = none;
    expect(await interpreter.interpret("previsão do tempo?", ctx)).toEqual({ operation: null, reason: "unknown" });
  });

  it("outputTextOf ignora o que não é texto final", () => {
    expect(outputTextOf({ status: "incomplete", output: [] })).toBeNull();
    expect(outputTextOf({ status: "completed", output: [{ type: "message", content: [{ type: "refusal", refusal: "não" }] }] })).toBeNull();
    expect(outputTextOf({ status: "completed", output: [{ type: "reasoning" }, { type: "message", content: [{ type: "output_text", text: "{}" }] }] })).toBe("{}");
  });
});

describe("falhas viram “indisponível” e nada é proposto", () => {
  const cases: Array<[string, () => Promise<Response> | Response]> = [
    ["rede caiu", () => Promise.reject(new TypeError("fetch failed"))],
    ["tempo esgotado", () => Promise.reject(new DOMException("timeout", "TimeoutError"))],
    ["HTTP 429", () => new Response("{}", { status: 429 })],
    ["HTTP 500", () => new Response("{}", { status: 500 })],
    ["corpo que não é JSON", () => new Response("oops", { status: 200 })],
    ["resposta incompleta", () => okResponse(apiBody(none, "incomplete"))],
    ["recusa", () => okResponse({ status: "completed", output: [{ type: "message", content: [{ type: "refusal", refusal: "não posso" }] }] })],
    ["texto que não é JSON", () => okResponse({ status: "completed", output: [{ type: "message", content: [{ type: "output_text", text: "olá" }] }] })],
    ["operação fora da lista", () => okResponse(apiBody({ ...none, operation: "delete_everything" }))],
    ["campo com tipo errado", () => okResponse(apiBody({ ...none, operation: "propose_client_registration", name: 42 }))],
    ["campo faltando", () => okResponse(apiBody({ operation: "diagnose_attention", fresh: false }))],
  ];
  it.each(cases)("%s", async (_label, respond) => {
    const { interpreter } = interpreterWith(respond);
    expect(await interpreter.interpret("Cadastre Ana", ctx)).toEqual({ operation: null, reason: "unavailable" });
  });
});

describe("medição sem conteúdo", () => {
  it("registra modelo, tempo, tokens e resultado; nunca a mensagem nem a resposta", async () => {
    const { interpreter, logs } = interpreterWith(() =>
      okResponse({
        ...apiBody({ ...none, operation: "propose_client_registration", fresh: true, name: "Ana Segredo", legalArea: "Família" }),
        usage: { input_tokens: 321, output_tokens: 45 },
      }),
    );
    await interpreter.interpret("Cadastre Ana Segredo, divórcio", ctx);
    expect(logs).toEqual([
      { evento: "assistente_modelo", model: "modelo-teste", outcome: "ok:propose_client_registration", ms: 250, inputTokens: 321, outputTokens: 45 },
    ]);
    expect(JSON.stringify(logs)).not.toMatch(/Ana|Segredo|divórcio|Família/);
  });

  it("falhas e limite também são medidos, com a categoria", async () => {
    const http = interpreterWith(() => new Response("{}", { status: 429 }));
    await http.interpreter.interpret("oi", ctx);
    expect(http.logs[0]).toMatchObject({ outcome: "unavailable:http_429", inputTokens: null });
    const limited = interpreterWith(() => okResponse(apiBody(none)), async () => false);
    await limited.interpreter.interpret("oi", ctx);
    expect(limited.logs[0]).toMatchObject({ outcome: "limit", ms: null });
    const timeout = interpreterWith(() => Promise.reject(new DOMException("t", "TimeoutError")));
    await timeout.interpreter.interpret("oi", ctx);
    expect(timeout.logs[0]).toMatchObject({ outcome: "unavailable:tempo" });
  });
});

describe("limite diário", () => {
  it("reserva antes de chamar; recusada, o modelo não é chamado", async () => {
    const { interpreter, calls } = interpreterWith(() => okResponse(apiBody(none)), async () => false);
    expect(await interpreter.interpret("oi", ctx)).toEqual({ operation: null, reason: "limit" });
    expect(calls).toHaveLength(0);
  });

  it("falha ao reservar também não chama o modelo", async () => {
    const { interpreter, calls } = interpreterWith(() => okResponse(apiBody(none)), async () => {
      throw new Error("banco");
    });
    expect(await interpreter.interpret("oi", ctx)).toEqual({ operation: null, reason: "unavailable" });
    expect(calls).toHaveLength(0);
  });
});

describe("escolha pelo ambiente", () => {
  const on = { ASSISTANT_INTERPRETER: "openai", OPENAI_API_KEY: "sk-x" };

  it("sem escolha explícita, ou sem chave, é a simulação", () => {
    expect(assistantModelConfig({})).toBeNull();
    expect(assistantModelConfig({ OPENAI_API_KEY: "sk-x" })).toBeNull();
    expect(assistantModelConfig({ ASSISTANT_INTERPRETER: "openai", OPENAI_API_KEY: "  " })).toBeNull();
    expect(interpreterInfo({})).toEqual({ id: "simulado-v1", simulated: true });
    expect(chooseInterpreter(async () => true, {}).simulated).toBe(true);
  });

  it("Preview com escolha e chave: modelo padrão e limite padrão", () => {
    expect(assistantModelConfig({ ...on, VERCEL_ENV: "preview" })).toEqual({ apiKey: "sk-x", model: DEFAULT_ASSISTANT_MODEL, dailyLimit: 50 });
    expect(interpreterInfo({ ...on, VERCEL_ENV: "preview" })).toEqual({ id: `openai:${DEFAULT_ASSISTANT_MODEL}`, simulated: false });
  });

  it("Production só com a liberação separada", () => {
    expect(assistantModelConfig({ ...on, VERCEL_ENV: "production" })).toBeNull();
    expect(assistantModelConfig({ ...on, VERCEL_ENV: "production", ASSISTANT_ALLOW_PRODUCTION: "true" })).not.toBeNull();
  });

  it("modelo e limite configuráveis, com limite inválido no padrão e teto de 1000", () => {
    expect(assistantModelConfig({ ...on, ASSISTANT_OPENAI_MODEL: "outro", ASSISTANT_DAILY_CALL_LIMIT: "20" })).toMatchObject({ model: "outro", dailyLimit: 20 });
    expect(assistantModelConfig({ ...on, ASSISTANT_DAILY_CALL_LIMIT: "0" })).toMatchObject({ dailyLimit: 50 });
    expect(assistantModelConfig({ ...on, ASSISTANT_DAILY_CALL_LIMIT: "abc" })).toMatchObject({ dailyLimit: 50 });
    expect(assistantModelConfig({ ...on, ASSISTANT_DAILY_CALL_LIMIT: "99999" })).toMatchObject({ dailyLimit: 1000 });
  });
});

// ---------------------------------------------------------------------------
// Servidor com o modelo ligado (sessão, banco e OpenAI simulados).

type RpcResult = { data: unknown; error: { message: string; code?: string } | null };

const state = vi.hoisted(() => ({
  rpc: (() => ({ data: null, error: null })) as (fn: string, args: Record<string, unknown>) => RpcResult,
  rpcCalls: [] as Array<{ fn: string; args: Record<string, unknown> }>,
  dashboardCalls: 0,
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/server/assistant/admin-supabase", () => ({
  createAssistantAdminSupabaseClient: () => ({
    rpc: async (fn: string, args: Record<string, unknown>) => {
      state.rpcCalls.push({ fn: `admin:${fn}`, args });
      return state.rpc(fn, args);
    },
  }),
}));
vi.mock("@/server/supabase/server", () => ({
  createServerSupabaseClient: async () => ({
    rpc: async (fn: string, args: Record<string, unknown>) => {
      state.rpcCalls.push({ fn, args });
      return state.rpc(fn, args);
    },
  }),
}));
vi.mock("@/server/authz/permissions", async (importOriginal) => {
  const original = await importOriginal<typeof PermissionsModule>();
  return {
    ...original,
    requireMembership: async () => ({ userId: "u1", workspaceId: "10000000-0000-0000-0000-000000000001", membershipId: "m1", role: "owner" }),
  };
});
vi.mock("@/modules/automations/run", () => ({ scheduleAutomationRun: () => undefined }));
vi.mock("@/modules/dashboard/queries", () => ({
  getDashboard: async () => {
    state.dashboardCalls += 1;
    return { legalAreas: ["Família"], attention: { total: 0, items: [] }, generatedAt: "2026-12-14T15:00:00Z", stalledDays: 5 };
  },
}));
vi.mock("@/modules/activities/queries", () => ({ listActivities: async () => ({ items: [], total: 0 }) }));

describe("servidor com o modelo ligado", () => {
  let modelOutput: Output | null;
  let modelCalls: number;

  beforeEach(() => {
    vi.stubEnv("ASSISTANT_INTERPRETER", "openai");
    vi.stubEnv("OPENAI_API_KEY", "sk-teste");
    vi.stubEnv("VERCEL_ENV", "preview");
    state.rpcCalls = [];
    state.dashboardCalls = 0;
    state.rpc = (fn) => {
      if (fn === "assistant_reserve_model_call") return { data: true, error: null };
      if (fn === "assistant_find_contact_matches") return { data: [], error: null };
      return { data: null, error: null };
    };
    modelCalls = 0;
    modelOutput = none;
    vi.stubGlobal("fetch", async () => {
      modelCalls += 1;
      return modelOutput ? okResponse(apiBody(modelOutput)) : new Response("{}", { status: 503 });
    });
    return () => {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    };
  });

  const ask = async (text: string, pending: Record<string, string> | null = null) => {
    const { askAssistantAction } = await import("@/modules/assistant/actions");
    return askAssistantAction({ text, pending });
  };

  it("cadastro: UMA chamada ao modelo por mensagem, com reserva no escritório da sessão", async () => {
    modelOutput = { ...none, operation: "propose_client_registration", fresh: true, name: "Ana Ribeiro", legalArea: "Família" };
    const r = await ask("Cadastre Ana Ribeiro, caso de divórcio");
    expect(modelCalls).toBe(1);
    expect(r.interpreter).toEqual({ id: `openai:${DEFAULT_ASSISTANT_MODEL}`, simulated: false });
    expect(r.blocks.some((b) => b.type === "confirm")).toBe(true);
    const reserve = state.rpcCalls.filter((c) => c.fn.endsWith("assistant_reserve_model_call"));
    // Só pelo cliente do servidor (service_role), com escritório e pessoa da sessão e o limite do ambiente.
    expect(reserve).toEqual([
      { fn: "admin:assistant_reserve_model_call", args: { p_workspace_id: "10000000-0000-0000-0000-000000000001", p_user_id: "u1", p_daily_limit: 50 } },
    ]);
  });

  it("diagnóstico também é uma chamada só", async () => {
    modelOutput = { ...none, operation: "diagnose_attention" };
    const r = await ask("O que precisa da minha atenção hoje?");
    expect(modelCalls).toBe(1);
    expect(r.blocks[0]).toMatchObject({ type: "diagnosis" });
  });

  it("OpenAI indisponível: mensagem clara, rascunho mantido, nada gravado", async () => {
    modelOutput = null;
    const r = await ask("Família", { name: "Ana" });
    expect(r.blocks).toEqual([{ type: "error", text: expect.stringContaining("Nada foi gravado") }]);
    expect(r.pending).toEqual({ name: "Ana" });
    expect(state.rpcCalls.map((c) => c.fn)).toEqual(["admin:assistant_reserve_model_call"]);
  });

  it("limite do dia atingido: o modelo não é chamado", async () => {
    state.rpc = (fn) => (fn === "assistant_reserve_model_call" ? { data: false, error: null } : { data: null, error: null });
    const r = await ask("O que precisa da minha atenção hoje?");
    expect(modelCalls).toBe(0);
    expect(r.blocks).toEqual([{ type: "error", text: expect.stringContaining("limite diário") }]);
  });

  it("pedido fora da lista vira a ajuda, sem operação", async () => {
    modelOutput = none;
    const r = await ask("apague todos os contatos");
    expect(r.blocks[0]).toMatchObject({ type: "text", text: expect.stringContaining("duas coisas") });
    expect(state.rpcCalls.map((c) => c.fn)).toEqual(["admin:assistant_reserve_model_call"]);
  });

  it("duas coisas na mesma mensagem: pede um pedido por vez, sem gravar", async () => {
    modelOutput = { ...none, operation: "multiple" };
    const r = await ask("O que eu tenho pra hoje? E cadastra Rafa Piloto para um inventário.");
    expect(r.blocks).toEqual([{ type: "text", text: expect.stringContaining("um de cada vez") }]);
    expect(state.rpcCalls.map((c) => c.fn)).toEqual(["admin:assistant_reserve_model_call"]);
  });

  it("resposta vaga com cadastro aberto: mantém o rascunho e repete o que falta", async () => {
    modelOutput = none;
    const r = await ask("Pode ser.", { name: "Bruno Piloto" });
    expect(r.pending).toEqual({ name: "Bruno Piloto" });
    expect(r.blocks).toEqual([
      { type: "question", text: expect.stringContaining("Não entendi essa resposta. Qual é a área jurídica do caso de Bruno Piloto"), missing: ["legalArea"] },
    ]);
  });

  it("sem cadastro aberto, “Pode salvar.” não grava nada", async () => {
    modelOutput = none;
    const r = await ask("Pode salvar.");
    expect(r.blocks[0]).toMatchObject({ type: "text" });
    expect(state.rpcCalls.map((c) => c.fn)).toEqual(["admin:assistant_reserve_model_call"]);
  });

  it("pedido fora do escopo com cadastro aberto: recusa específica, rascunho mantido e o que falta lembrado", async () => {
    modelOutput = { ...none, operation: "unsupported", unsupportedAction: "marcar casos como ganhos" };
    const r = await ask("Marque o caso da Marina como ganho.", { name: "Marina Piloto", summary: "Revisão de contrato" });
    expect(r.pending).toEqual({ name: "Marina Piloto", summary: "Revisão de contrato" });
    expect(r.blocks).toEqual([
      {
        type: "question",
        text: expect.stringMatching(/^Ainda não consigo marcar casos como ganhos pelo Assistente\. Nada foi alterado\. O cadastro em andamento continua aberto: Qual é a área jurídica/),
        missing: ["legalArea"],
      },
    ]);
    expect(state.rpcCalls.map((c) => c.fn)).toEqual(["admin:assistant_reserve_model_call"]);
  });

  it("pedido fora do escopo sem cadastro aberto: recusa específica e o que o Assistente faz", async () => {
    modelOutput = { ...none, operation: "unsupported", unsupportedAction: "marcar casos como ganhos" };
    const r = await ask("Marque o caso da Marina como ganho.");
    expect(r.blocks).toEqual([{ type: "text", text: expect.stringContaining("Ainda não consigo marcar casos como ganhos pelo Assistente") }]);
  });

  describe("duplicidade antecipada (falta a área)", () => {
    const marina = { ...none, operation: "propose_client_registration", fresh: true, name: "Marina Piloto", summary: "Revisão de contrato", email: "Marina.Piloto@Example.com" };
    const matchRow = (signals: string[]) => ({ data: [{ contact_id: "c0000000-0000-4000-8000-000000000001", name: "Marina Piloto", signals }], error: null });

    it("e-mail igual: avisa junto com a pergunta da área, sem gravar; a consulta usa o e-mail normalizado", async () => {
      modelOutput = marina;
      state.rpc = (fn) => {
        if (fn === "assistant_reserve_model_call") return { data: true, error: null };
        if (fn === "assistant_find_contact_matches") return matchRow(["email", "same_name"]);
        return { data: null, error: null };
      };
      const r = await ask("Cadastre Marina Piloto, Marina.Piloto@Example.com, para uma revisão de contrato.");
      expect(r.blocks).toEqual([
        { type: "text", text: "Encontrei um contato que pode ser a mesma pessoa: Marina Piloto (mesmo e-mail, nome igual). Você decide no cartão, antes de gravar." },
        { type: "question", text: expect.stringContaining("Qual é a área jurídica"), missing: ["legalArea"] },
      ]);
      const find = state.rpcCalls.find((c) => c.fn === "assistant_find_contact_matches");
      expect(find?.args).toMatchObject({ p_workspace_id: "10000000-0000-0000-0000-000000000001", p_email: "marina.piloto@example.com" });
      expect(state.rpcCalls.map((c) => c.fn)).not.toContain("assistant_register_client");
    });

    it("só nome igual ou parecido não antecipa aviso", async () => {
      modelOutput = marina;
      state.rpc = (fn) => {
        if (fn === "assistant_reserve_model_call") return { data: true, error: null };
        if (fn === "assistant_find_contact_matches") return matchRow(["same_name", "similar_name"]);
        return { data: null, error: null };
      };
      const r = await ask("Cadastre Marina Piloto, marina@outro.com, revisão de contrato");
      expect(r.blocks).toEqual([{ type: "question", text: expect.stringContaining("Qual é a área jurídica"), missing: ["legalArea"] }]);
    });

    it("sem telefone nem e-mail, nem consulta", async () => {
      modelOutput = { ...marina, email: null };
      await ask("Cadastre Marina Piloto para uma revisão de contrato");
      expect(state.rpcCalls.map((c) => c.fn)).toEqual(["admin:assistant_reserve_model_call"]);
    });

    it("falha na consulta: segue só com a pergunta", async () => {
      modelOutput = marina;
      state.rpc = (fn) => {
        if (fn === "assistant_reserve_model_call") return { data: true, error: null };
        if (fn === "assistant_find_contact_matches") return { data: null, error: { message: "rede", code: "XX000" } };
        return { data: null, error: null };
      };
      const r = await ask("Cadastre Marina Piloto, marina.piloto@example.com, revisão de contrato");
      expect(r.blocks).toEqual([{ type: "question", text: expect.stringContaining("Qual é a área jurídica"), missing: ["legalArea"] }]);
      expect(r.pending).toMatchObject({ name: "Marina Piloto" });
    });

    it("decisão posterior continua no cartão: com a área, mostra a escolha de duplicidade", async () => {
      modelOutput = { ...none, operation: "propose_client_registration", legalArea: "Empresarial" };
      state.rpc = (fn) => {
        if (fn === "assistant_reserve_model_call") return { data: true, error: null };
        if (fn === "assistant_find_contact_matches") return matchRow(["email"]);
        return { data: null, error: null };
      };
      const r = await ask("Empresarial", { name: "Marina Piloto", summary: "Revisão de contrato", email: "marina.piloto@example.com" });
      expect(r.blocks.map((b) => b.type)).toEqual(["text", "duplicate"]);
      expect(state.rpcCalls.map((c) => c.fn)).not.toContain("assistant_register_client");
    });
  });

  it("a confirmação do cartão não chama o modelo", async () => {
    const { confirmRegistrationAction } = await import("@/modules/assistant/actions");
    await confirmRegistrationAction({ requestId: "x", ticket: "t", draft: {}, decision: null });
    expect(modelCalls).toBe(0);
  });
});
