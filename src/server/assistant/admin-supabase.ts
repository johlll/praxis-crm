import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import type { Database } from "@/server/types/database";

/**
 * Cliente `service_role` PRÓPRIO do Assistente, mesmo desenho dos clientes da B1 e da C3a: só entra o que
 * esta feature usa. Serve a UMA coisa: reservar uma chamada no limite diário do modelo pago
 * (`assistant_reserve_model_call`, EXECUTE só para service_role). Assim nenhuma sessão de usuário gasta a
 * cota do escritório fora do Assistente nem escolhe o limite. O servidor envia o escritório e a pessoa da
 * sessão já validada (requireMembership) e o limite da configuração do ambiente.
 */
const schema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(1),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
});

export function createAssistantAdminSupabaseClient(): SupabaseClient<Database> {
  const parsed = schema.parse({
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  });
  return createClient<Database>(parsed.NEXT_PUBLIC_SUPABASE_URL, parsed.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
