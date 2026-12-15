import { simulatedInterpreter, type AssistantInterpreter } from "@/modules/assistant/interpreter";
import { createOpenAIInterpreter } from "./openai-interpreter";

/**
 * Qual intérprete o Assistente usa neste ambiente (docs/decisoes/assistente.md, "Modelo real").
 *
 * O modelo pago só liga com escolha EXPLÍCITA e completa:
 *   - `ASSISTANT_INTERPRETER=openai`;
 *   - `OPENAI_API_KEY` (só no servidor; nunca `NEXT_PUBLIC_`);
 *   - em Production, além disso, `ASSISTANT_ALLOW_PRODUCTION=true` (decisão separada do João).
 * Faltando qualquer peça, vale a simulação, sem custo. Opcionais: `ASSISTANT_OPENAI_MODEL` (padrão
 * abaixo) e `ASSISTANT_DAILY_CALL_LIMIT` (chamadas por escritório por dia, padrão 50, teto 1000).
 */

export const DEFAULT_ASSISTANT_MODEL = "gpt-6-luna";
export const DEFAULT_DAILY_CALL_LIMIT = 50;
const MAX_DAILY_CALL_LIMIT = 1000;

type Env = Record<string, string | undefined>;

export type ModelConfig = { apiKey: string; model: string; dailyLimit: number };

export function assistantModelConfig(env: Env = process.env): ModelConfig | null {
  if (env.ASSISTANT_INTERPRETER?.trim() !== "openai") return null;
  const apiKey = env.OPENAI_API_KEY?.trim();
  if (!apiKey) return null;
  if (env.VERCEL_ENV === "production" && env.ASSISTANT_ALLOW_PRODUCTION?.trim() !== "true") return null;
  const model = env.ASSISTANT_OPENAI_MODEL?.trim() || DEFAULT_ASSISTANT_MODEL;
  const parsed = Number.parseInt(env.ASSISTANT_DAILY_CALL_LIMIT ?? "", 10);
  const dailyLimit = Number.isFinite(parsed) && parsed >= 1 ? Math.min(parsed, MAX_DAILY_CALL_LIMIT) : DEFAULT_DAILY_CALL_LIMIT;
  return { apiKey, model, dailyLimit };
}

/** Intérprete desta mensagem. `reserve` conta a chamada no limite diário do escritório (banco). */
export function chooseInterpreter(reserve: (dailyLimit: number) => Promise<boolean>, env: Env = process.env): AssistantInterpreter {
  const config = assistantModelConfig(env);
  if (!config) return simulatedInterpreter;
  return createOpenAIInterpreter({ apiKey: config.apiKey, model: config.model, reserve: () => reserve(config.dailyLimit) });
}

/** Só o que a tela precisa saber, sem chamar nada. */
export function interpreterInfo(env: Env = process.env): { id: string; simulated: boolean } {
  const config = assistantModelConfig(env);
  return config ? { id: `openai:${config.model}`, simulated: false } : { id: simulatedInterpreter.id, simulated: true };
}
