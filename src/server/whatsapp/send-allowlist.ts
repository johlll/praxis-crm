/**
 * Lista de destinatários permitidos para o ENVIO real pelo WhatsApp
 * (docs/decisoes/whatsapp-envio-permitidos.md).
 *
 * Fechada por padrão: sem configuração, NENHUM envio real sai. Só passam os
 * números da lista `WHATSAPP_SEND_ALLOWLIST` (E.164 separados por vírgula,
 * ex.: `+5511999999999,+5511888888888`). Para liberar qualquer destinatário é
 * preciso dizer isso de forma explícita, com `WHATSAPP_SEND_OPEN=true` (decisão
 * do João, depois dos testes). Item inválido da lista é ignorado, nunca alarga
 * a lista; lista vazia ou só com itens inválidos = nada passa.
 *
 * Vale só para provedores com rede (YCloud). O provedor simulado não envia
 * nada a ninguém e não passa por aqui. A leitura das mensagens que chegam não
 * depende desta lista.
 *
 * Nunca registra o número: quem chama recebe só sim/não.
 */

const E164 = /^\+[1-9][0-9]{7,14}$/;

export type RecipientPolicy = { open: true } | { open: false; allowed: ReadonlySet<string> };

type Env = Readonly<Record<string, string | undefined>>;

export function recipientPolicyFromEnv(env: Env = process.env): RecipientPolicy {
  if (env.WHATSAPP_SEND_OPEN?.trim() === "true") return { open: true };
  const allowed = new Set<string>();
  for (const raw of (env.WHATSAPP_SEND_ALLOWLIST ?? "").split(",")) {
    const item = raw.trim();
    if (E164.test(item)) allowed.add(item);
  }
  return { open: false, allowed };
}

export function isRecipientAllowed(policy: RecipientPolicy, phoneE164: string | null | undefined): boolean {
  if (policy.open) return true;
  if (typeof phoneE164 !== "string" || !E164.test(phoneE164)) return false;
  return policy.allowed.has(phoneE164);
}

export const RECIPIENT_NOT_ALLOWED = "recipient_not_allowed";
