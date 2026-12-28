-- C5 — permissões EFETIVAS dos schemas do app, para comparar o projeto original com um restaurado.
--
-- Roda (só leitura) nos dois bancos e compara as linhas: precisam ser idênticas. Uma ACL vazia (NULL) é trocada
-- pelo padrão que o Postgres aplica (acldefault), então "dono explícito" e "padrão do dono" viram as mesmas linhas.
-- Cada linha: tipo|schema|objeto|papel|privilégio|pode_repassar; inclui os donos e os privilégios padrão. PUBLIC
-- aparece como PUBLIC. O concedente (grantor) fica de fora: ele não muda o acesso de ninguém.
-- Uso: docs/operacao/restauracao-supabase-novo.md ("Ensaio periódico").
with esquemas as (
  select n.oid, n.nspname, n.nspowner, n.nspacl
  from pg_namespace n
  where n.nspname in ('public', 'private')
),
objetos as (
  select 'esquema' as tipo, e.nspname as esquema, e.nspname as objeto,
         coalesce(e.nspacl, acldefault('n', e.nspowner)) as acl
  from esquemas e
  union all
  select case c.relkind when 'S' then 'sequencia' when 'v' then 'visao' when 'm' then 'visao_mat' else 'tabela' end,
         e.nspname, c.relname,
         coalesce(c.relacl, acldefault(case c.relkind when 'S' then 's' else 'r' end::"char", c.relowner))
  from pg_class c
  join esquemas e on e.oid = c.relnamespace
  where c.relkind in ('r', 'p', 'v', 'm', 'S', 'f')
  union all
  -- ACL de coluna não tem padrão: NULL quer dizer "nenhuma concessão por coluna".
  select 'coluna', e.nspname, c.relname || '.' || a.attname, a.attacl
  from pg_attribute a
  join pg_class c on c.oid = a.attrelid
  join esquemas e on e.oid = c.relnamespace
  where a.attnum > 0 and not a.attisdropped and a.attacl is not null
  union all
  select case p.prokind when 'p' then 'procedimento' else 'funcao' end,
         e.nspname, p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')',
         coalesce(p.proacl, acldefault('f', p.proowner))
  from pg_proc p
  join esquemas e on e.oid = p.pronamespace
  union all
  select 'tipo', e.nspname, t.typname, coalesce(t.typacl, acldefault('T', t.typowner))
  from pg_type t
  join esquemas e on e.oid = t.typnamespace
  where t.typtype in ('e', 'd')
)
select o.tipo || '|' || o.esquema || '|' || o.objeto || '|'
       || case x.grantee when 0 then 'PUBLIC' else pg_get_userbyid(x.grantee) end || '|'
       || x.privilege_type || '|' || x.is_grantable as linha
from objetos o
cross join lateral aclexplode(o.acl) x
union all
-- Dono de cada objeto (a ACL efetiva do dono depende dele).
select 'dono|' || e.nspname || '|' || c.relname || '|' || pg_get_userbyid(c.relowner) || '||'
from pg_class c
join esquemas e on e.oid = c.relnamespace
where c.relkind in ('r', 'p', 'v', 'm', 'S', 'f')
union all
select 'dono_funcao|' || e.nspname || '|' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')|'
       || pg_get_userbyid(p.proowner) || '||'
from pg_proc p
join esquemas e on e.oid = p.pronamespace
union all
-- Privilégios padrão (valem para os objetos que as próximas migrations criarem).
select 'padrao|' || coalesce(n.nspname, '(global)') || '|' || pg_get_userbyid(d.defaclrole) || ':'
       || d.defaclobjtype::text || '|' || case x.grantee when 0 then 'PUBLIC' else pg_get_userbyid(x.grantee) end
       || '|' || x.privilege_type || '|' || x.is_grantable
from pg_default_acl d
left join pg_namespace n on n.oid = d.defaclnamespace
cross join lateral aclexplode(d.defaclacl) x
where d.defaclnamespace = 0 or n.nspname in ('public', 'private')
order by 1;
