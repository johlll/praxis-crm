#!/usr/bin/env bash
# C5 — restauração de EMERGÊNCIA de um backup criptografado num projeto Supabase NOVO e VAZIO.
#
# Para quando o projeto de Production for perdido: o pacote do B6c vira um banco funcionando,
# com login, RLS e permissões iguais às do original. O teste local continua em restore-db.sh.
#
# Uso (runbook: docs/operacao/restauracao-supabase-novo.md):
#   RESTORE_SUPABASE_DATABASE_URL='postgresql://postgres.<ref-novo>:<senha>@<pooler>:5432/postgres' \
#   RESTORE_SUPABASE_CONFIRM_REF=<ref-novo> \
#   PRAXIS_PRODUCTION_REF=<ref-de-production> \
#     bash restore-supabase.sh --package praxis-crm-backup-<UTC>.tar.gz.age \
#                              [--checksum <pacote>.sha256] --identity /caminho/chave-privada-age.txt
#
# O que faz (qualquer falha para tudo; nada é apagado no destino):
#   1. recusa destino que não seja Supabase, cujo ref não bata com a confirmação digitada, ou que
#      seja o ref de Production (PRAXIS_PRODUCTION_REF é obrigatório);
#   2. valida o SHA-256 e o conteúdo do pacote, descriptografa só em pasta temporária;
#   3. recusa destino que já tenha tabelas do app ou usuários (só projeto novo e vazio);
#   4. prepara o projeto novo: extensões do app e SEM as permissões automáticas que o Supabase dá
#      a anon/authenticated/service_role em `public` (o original as retirou; sem isto o banco
#      restaurado fica com permissões mais largas que o original);
#   5. cria a estrutura (ajustes mínimos para o Supabase: `public` já existe e as permissões
#      padrão do supabase_admin são da plataforma) e carrega os dados com gatilhos desligados;
#   6. valida estrutura, linhas por tabela, FKs sem órfãos e permissões padrão contra o manifesto.
# Só imprime códigos e contagens agregadas — nunca URL, senha, SQL ou dado.
set -euo pipefail
umask 077
# Variáveis herdadas que o libpq usaria para desviar a conexão do destino conferido abaixo.
unset PGHOSTADDR PGSERVICE PGSERVICEFILE PGSYSCONFDIR PGOPTIONS PGTARGETSESSIONATTRS PGLOADBALANCEHOSTS PGPASSFILE \
  PGHOST PGPORT PGUSER PGPASSWORD PGDATABASE PGSSLMODE

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
. "$HERE/lib.sh"

PACKAGE=""
CHECKSUM=""
IDENTITY=""
WORK=""
cleanup() {
  local rc=$?
  trap - EXIT
  [ -n "$WORK" ] && rm -rf "$WORK"
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# ---- 1. Argumentos e destino ---------------------------------------------------------------
while [ $# -gt 0 ]; do
  case "$1" in
    --package) PACKAGE="${2:-}"; shift 2 ;;
    --checksum) CHECKSUM="${2:-}"; shift 2 ;;
    --identity) IDENTITY="${2:-}"; shift 2 ;;
    *) die "argumento_invalido" 64 ;;
  esac
done
[ -n "$PACKAGE" ] || die "pacote_ausente" 64
[ -n "$IDENTITY" ] || die "chave_privada_ausente" 64
[ -n "${RESTORE_SUPABASE_DATABASE_URL:-}" ] || die "destino_ausente" 64
CONFIRM_REF="$(printf '%s' "${RESTORE_SUPABASE_CONFIRM_REF:-}" | tr '[:upper:]' '[:lower:]')"
PROD_REF="$(printf '%s' "${PRAXIS_PRODUCTION_REF:-}" | tr '[:upper:]' '[:lower:]')"
[[ "$CONFIRM_REF" =~ ^[a-z0-9]{20}$ ]] || die "confirmacao_ref_invalida" 64
[[ "$PROD_REF" =~ ^[a-z0-9]{20}$ ]] || die "ref_production_ausente" 64
[ "$CONFIRM_REF" != "$PROD_REF" ] || die "destino_recusado:production" 77

parse_database_url "$RESTORE_SUPABASE_DATABASE_URL" || die "destino_invalido" 64
unset RESTORE_SUPABASE_DATABASE_URL
HOST_LC="$(printf '%s' "$PGHOST" | tr '[:upper:]' '[:lower:]')"
USER_LC="$(printf '%s' "$PGUSER" | tr '[:upper:]' '[:lower:]')"
if [[ "$HOST_LC" =~ ^aws-[0-9]+-[a-z]{2}-[a-z]+-[0-9]+\.pooler\.supabase\.com$ ]]; then
  [ "$USER_LC" = "postgres.$CONFIRM_REF" ] || die "destino_recusado:ref_divergente" 77
elif [ "$HOST_LC" = "db.$CONFIRM_REF.supabase.co" ]; then
  [ "$USER_LC" = "postgres" ] || die "destino_invalido" 64
else
  die "destino_recusado:nao_supabase" 77
fi
# Só o Session pooler (5432) ou a conexão direta, sempre no banco "postgres".
[ "$PGPORT" = "5432" ] || die "destino_invalido" 64
[ "$PGDATABASE" = "postgres" ] || die "destino_invalido" 64
case "$HOST_LC$USER_LC" in *"$PROD_REF"*) die "destino_recusado:production" 77 ;; esac
export PGSSLMODE=require

# ---- 2. Arquivos de entrada, SHA-256 e pacote ----------------------------------------------
[ -f "$PACKAGE" ] || die "pacote_inexistente" 66
[ -f "$IDENTITY" ] || die "chave_privada_inexistente" 66
[ -n "$CHECKSUM" ] || CHECKSUM="$PACKAGE.sha256"
[ -f "$CHECKSUM" ] || die "checksum_inexistente" 66
for tool in age psql tar gzip sha256sum awk mktemp sed; do need_tool "$tool"; done
pg_major_ok psql || die "psql_versao_incorreta" 69

read -r EXPECTED_HASH EXPECTED_NAME _ <"$CHECKSUM" || [ -n "$EXPECTED_HASH" ] || die "checksum_invalido" 65
EXPECTED_NAME="${EXPECTED_NAME#\*}"
is_sha256 "$EXPECTED_HASH" || die "checksum_invalido" 65
[ "$EXPECTED_NAME" = "$(basename "$PACKAGE")" ] || die "checksum_invalido" 65
ACTUAL_HASH="$(sha256_of "$PACKAGE")" || die "checksum_invalido" 65
EXPECTED_HASH="$(printf '%s' "$EXPECTED_HASH" | tr 'A-F' 'a-f')"
[ "$ACTUAL_HASH" = "$EXPECTED_HASH" ] || die "checksum_invalido" 65

WORK="$(mktemp -d)"
chmod 700 "$WORK"
PKG="$WORK/pkg"
mkdir "$PKG"
ERR="$WORK/.ferramentas.log"
age --decrypt --identity "$IDENTITY" --output "$WORK/pacote.tar.gz" "$PACKAGE" 2>"$ERR" || die "descriptografia_falhou" 65
mapfile -t LISTED < <(tar -tzf "$WORK/pacote.tar.gz" 2>"$ERR") || die "pacote_invalido" 65
EXPECTED_LIST=("manifest.json" "${PRAXIS_PKG_FILES[@]}")
[ "${#LISTED[@]}" -eq "${#EXPECTED_LIST[@]}" ] || die "pacote_invalido" 65
for item in "${LISTED[@]}"; do
  found=0
  for ok in "${EXPECTED_LIST[@]}"; do [ "$item" = "$ok" ] && found=1; done
  [ "$found" -eq 1 ] || die "pacote_invalido" 65
done
tar -C "$PKG" -xzf "$WORK/pacote.tar.gz" 2>"$ERR" || die "pacote_invalido" 65
rm -f "$WORK/pacote.tar.gz"
mv "$PKG/manifest.json" "$WORK/manifest.json"
MANIFEST="$WORK/manifest.json"
grep -q "\"format\": \"$PRAXIS_BACKUP_FORMAT\"" "$MANIFEST" || die "manifesto_invalido" 65
grep -q "\"snapshot\": \"$PRAXIS_BACKUP_SNAPSHOT\"" "$MANIFEST" || die "manifesto_invalido" 65
for arquivo in "${PRAXIS_PKG_FILES[@]}"; do
  linha="$(grep -F "\"$arquivo\":" "$MANIFEST" | tr -d '\r' || true)"
  esperado="${linha#*: \"}"
  esperado="${esperado%%\"*}"
  is_sha256 "$esperado" || die "manifesto_invalido" 65
  [ "$(sha256_of "$PKG/$arquivo")" = "$esperado" ] || die "manifesto_hash_divergente" 65
done
manifest_value() { # $1 = chave de "expected" (número)
  local linha v
  linha="$(tr -d '\r' <"$MANIFEST" | grep -E "^    \"$1\": [0-9]+,?$" || true)"
  v="${linha#*: }"
  v="${v%,}"
  [[ "$v" =~ ^[0-9]+$ ]] || die "manifesto_invalido" 65
  printf '%s' "$v"
}

# ---- 3. Destino precisa ser um projeto novo e vazio ----------------------------------------
q() { psql -X -At -v ON_ERROR_STOP=1 -c "$1" 2>"$ERR"; }
q "select 1" >/dev/null || die "destino_inacessivel" 69
VAZIO="$(q "select (select count(*) from pg_tables where schemaname in ('public','private','supabase_migrations'))
              + (select count(*) from pg_namespace where nspname in ('private','supabase_migrations'))
              + (select count(*) from auth.users)")" || die "destino_inacessivel" 69
[ "$VAZIO" = "0" ] || die "destino_recusado:nao_vazio" 77

# ---- 4. Preparar o projeto novo ------------------------------------------------------------
psql -X -q -v ON_ERROR_STOP=1 --single-transaction -f "$HERE/restore-supabase-prepare.sql" >/dev/null 2>"$ERR" \
  || die "restauracao_falhou:preparo" 70

# ---- 5. Estrutura e dados ------------------------------------------------------------------
# 01-schema-auth.sql não entra: auth.users/auth.identities já existem no projeto novo.
# Ajustes no esquema, e só estes (o arquivo original não é alterado):
#   - `CREATE SCHEMA "public"`: o schema já existe no Supabase;
#   - `ALTER DEFAULT PRIVILEGES FOR ROLE "supabase_admin"`: são da plataforma, já presentes, e o
#     papel postgres não pode alterá-los.
SCHEMA_SQL="$WORK/02-schema-app.supabase.sql"
sed -e 's/^CREATE SCHEMA "public";$/-- public: já existe no projeto Supabase/' \
    -e 's/^ALTER DEFAULT PRIVILEGES FOR ROLE "supabase_admin" .*$/-- padrão da plataforma (supabase_admin)/' \
    "$PKG/02-schema-app.sql" >"$SCHEMA_SQL"
[ "$(grep -c '^-- public: já existe' "$SCHEMA_SQL")" = "1" ] || die "pacote_inesperado:schema_public" 65

load_schema() { # $1 = arquivo
  PGOPTIONS="-c check_function_bodies=off" psql -X -q -v ON_ERROR_STOP=1 --single-transaction -f "$1" >/dev/null 2>"$ERR" \
    || die "restauracao_falhou:$(basename "$1")" 70
}
# O pooler do Supabase ignora opções de conexão: o papel de replicação (gatilhos e FKs desligados
# na carga) vai DENTRO da transação de cada arquivo de dados.
load_data() { # $1 = arquivo
  { printf 'set local session_replication_role = replica;\n'; cat "$1"; } \
    | psql -X -q -v ON_ERROR_STOP=1 --single-transaction -f - >/dev/null 2>"$ERR" || die "restauracao_falhou:$(basename "$1")" 70
}
load_schema "$SCHEMA_SQL"
load_schema "$PKG/03-schema-auth-triggers.sql"
load_data "$PKG/04-data-auth.sql"
load_data "$PKG/05-data-app.sql"
rm -rf "$PKG"

# ---- 6. Validação --------------------------------------------------------------------------
RESULT="$WORK/.validacao.txt"
psql -X -At -v ON_ERROR_STOP=1 -f "$HERE/restore-validate.sql" >"$RESULT" 2>"$ERR" || die "validacao_falhou" 70
result_value() {
  local linha v=""
  while IFS= read -r linha; do
    linha="${linha%$'\r'}"
    case "$linha" in "$1="*) v="${linha#*=}" ;; esac
  done <"$RESULT"
  [[ "$v" =~ ^[0-9]+$ ]] || die "validacao_falhou" 70
  printf '%s' "$v"
}
for chave in tables constraints_p constraints_f constraints_u constraints_c rls_enabled rls_forced policies triggers functions; do
  [ "$(manifest_value "$chave")" = "$(result_value "$chave")" ] || die "validacao_estrutura:$chave" 70
done
[ "$(result_value nao_validadas)" = "0" ] || die "validacao_constraints_nao_validadas" 70

declare -A ESPERADAS
LINHA_RE='^    "([A-Za-z0-9_]+\.[A-Za-z0-9_]+)": ([0-9]+),?$'
while IFS= read -r linha; do
  linha="${linha%$'\r'}"
  if [[ "$linha" =~ $LINHA_RE ]]; then ESPERADAS["${BASH_REMATCH[1]}"]="${BASH_REMATCH[2]}"; fi
done <"$MANIFEST"
TOTAL_LINHAS=0
while IFS='|' read -r tipo nome n; do
  [ "$tipo" = "linhas" ] || continue
  n="${n%$'\r'}"
  [[ "$n" =~ ^[0-9]+$ ]] || die "validacao_falhou" 70
  [ "${ESPERADAS[$nome]:-0}" = "$n" ] || die "validacao_linhas" 70
  TOTAL_LINHAS=$((TOTAL_LINHAS + n))
  unset 'ESPERADAS[$nome]'
done <"$RESULT"
for nome in "${!ESPERADAS[@]}"; do [ "${ESPERADAS[$nome]}" = "0" ] || die "validacao_linhas" 70; done

psql -X -q -v ON_ERROR_STOP=1 -f "$HERE/restore-fks.sql" >/dev/null 2>"$ERR" || die "validacao_fks_orfas" 70

# Permissões: nenhum objeto do app pode ter ficado com acesso de anon/authenticated/service_role
# que não veio do pacote. A prova é que nada em `public` ganhou permissão por padrão.
LARGAS="$(q "select count(*) from pg_default_acl d join pg_namespace n on n.oid = d.defaclnamespace
             where pg_get_userbyid(d.defaclrole) = 'postgres' and n.nspname = 'public'
               and exists (select 1 from unnest(d.defaclacl) a
                           where a::text ~ '^(anon|authenticated)=')")" || die "validacao_falhou" 70
[ "$LARGAS" = "0" ] || die "validacao_permissoes_padrao" 70

printf 'restauracao_supabase_validada: tabelas=%s linhas=%s fks=%s constraints=%s\n' \
  "$(result_value tables)" "$TOTAL_LINHAS" "$(result_value constraints_f)" \
  "$(( $(result_value constraints_p) + $(result_value constraints_f) + $(result_value constraints_u) + $(result_value constraints_c) ))"
