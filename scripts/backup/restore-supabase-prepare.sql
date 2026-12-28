-- C5 — preparo de um projeto Supabase NOVO antes de receber o backup (restore-supabase.sh).
--
-- 1. Extensões que o app usa (mesmas das migrations), no schema `extensions`.
-- 2. Permissões automáticas: um projeto novo dá ALL a anon, authenticated e service_role em toda
--    tabela, sequência e função que o papel postgres criar em `public`. O projeto original as
--    retirou; o pacote só traz as permissões que existiam lá e as permissões padrão que sobraram
--    (que voltam no fim do esquema). Sem este passo, cada objeto restaurado ganharia acesso a mais.

create extension if not exists pg_trgm with schema extensions;
create extension if not exists pgcrypto with schema extensions;

alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated, service_role;

-- 3. Buckets do Storage (o schema `storage` não está no pacote): os mesmos das migrations
--    20260929120400 e 20261123120000. Ambos privados e sem policy em storage.objects, de propósito:
--    o acesso passa pelas funções do app (já restauradas) e pelo cliente service_role do servidor.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('proposal-documents', 'proposal-documents', false, 10485760, array['application/pdf'])
on conflict (id) do nothing;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('case-documents', 'case-documents', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;
