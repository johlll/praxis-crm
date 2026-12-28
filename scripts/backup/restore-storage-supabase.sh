#!/usr/bin/env bash
# C5 — restauração de EMERGÊNCIA de um backup criptografado do Storage (praxis-storage-backup/v1)
# num projeto Supabase NOVO, pela API REST do Storage (sem chave S3, que só o painel cria).
#
# Uso (runbook: docs/operacao/restauracao-supabase-novo.md), DEPOIS de restore-supabase.sh, que já
# criou os buckets:
#   RESTORE_SUPABASE_CONFIRM_REF=<ref-novo> \
#   PRAXIS_PRODUCTION_REF=<ref-de-production> \
#   RESTORE_SUPABASE_SECRET_KEY=<chave secreta do projeto NOVO> \
#   [RESTORE_STORAGE_BUCKET=proposal-documents|case-documents] \
#     bash restore-storage-supabase.sh --package praxis-storage-backup-<UTC>.tar.gz.age \
#                                      [--checksum <pacote>.sha256] --identity /caminho/chave-privada-age.txt
#
# O que faz (qualquer falha para tudo):
#   1. o destino é https://<ref-novo>.supabase.co, nunca o ref de Production;
#   2. valida SHA-256, conteúdo fechado do pacote, manifesto e cada objeto (tamanho e SHA-256);
#   3. envia cada objeto SEM sobrescrever (um objeto que já exista no destino faz parar);
#   4. baixa cada objeto de volta e confere o SHA-256; lista as pastas e confere a quantidade.
# Só imprime códigos e contagens agregadas — nunca chave, nome de objeto ou conteúdo.
set -euo pipefail
umask 077

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
. "$HERE/lib.sh"
# shellcheck source=lib-storage.sh
. "$HERE/lib-storage.sh"
# jq do Windows termina linhas com CR: sem isto, "20" e "20\r" não batem (com pipefail o status do jq vale).
jq() { command jq "$@" | tr -d '\r'; }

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
CONFIRM_REF="$(printf '%s' "${RESTORE_SUPABASE_CONFIRM_REF:-}" | tr '[:upper:]' '[:lower:]')"
PROD_REF="$(printf '%s' "${PRAXIS_PRODUCTION_REF:-}" | tr '[:upper:]' '[:lower:]')"
[[ "$CONFIRM_REF" =~ ^[a-z0-9]{20}$ ]] || die "confirmacao_ref_invalida" 64
[[ "$PROD_REF" =~ ^[a-z0-9]{20}$ ]] || die "ref_production_ausente" 64
[ "$CONFIRM_REF" != "$PROD_REF" ] || die "destino_recusado:production" 77
SECRET="${RESTORE_SUPABASE_SECRET_KEY:-}"
unset RESTORE_SUPABASE_SECRET_KEY
[ -n "$SECRET" ] || die "chave_destino_ausente" 64
BASE="https://$CONFIRM_REF.supabase.co/storage/v1"
BUCKET="${RESTORE_STORAGE_BUCKET:-$PRAXIS_STORAGE_BUCKET}"
storage_bucket_ok "$BUCKET" || die "bucket_invalido" 64

[ -f "$PACKAGE" ] || die "pacote_inexistente" 66
[ -f "$IDENTITY" ] || die "chave_privada_inexistente" 66
[ -n "$CHECKSUM" ] || CHECKSUM="$PACKAGE.sha256"
[ -f "$CHECKSUM" ] || die "checksum_inexistente" 66
for tool in age jq curl tar gzip sha256sum awk mktemp; do need_tool "$tool"; done

read -r EXPECTED_HASH EXPECTED_NAME _ <"$CHECKSUM" || [ -n "$EXPECTED_HASH" ] || die "checksum_invalido" 65
EXPECTED_NAME="${EXPECTED_NAME#\*}"
is_sha256 "$EXPECTED_HASH" || die "checksum_invalido" 65
[ "$EXPECTED_NAME" = "$(basename "$PACKAGE")" ] || die "checksum_invalido" 65
EXPECTED_HASH="$(printf '%s' "$EXPECTED_HASH" | tr 'A-F' 'a-f')"
[ "$(sha256_of "$PACKAGE")" = "$EXPECTED_HASH" ] || die "checksum_invalido" 65

WORK="$(mktemp -d)"
chmod 700 "$WORK"
PKG="$WORK/pkg"
mkdir "$PKG"
ERR="$WORK/.ferramentas.log"
age --decrypt --identity "$IDENTITY" --output "$WORK/pacote.tar.gz" "$PACKAGE" 2>"$ERR" || die "descriptografia_falhou" 65
tar -tzf "$WORK/pacote.tar.gz" >"$WORK/lista.txt" 2>"$ERR" || die "pacote_invalido" 65
while IFS= read -r item; do
  item="${item%$'\r'}"
  [[ "$item" =~ ^(manifest\.json|objects/|objects/[0-9]{8})$ ]] || die "pacote_conteudo_inesperado" 65
done <"$WORK/lista.txt"
grep -q -x 'manifest.json' "$WORK/lista.txt" || die "pacote_conteudo_inesperado" 65
tar -tvzf "$WORK/pacote.tar.gz" 2>"$ERR" | awk '{ t = substr($1, 1, 1); if (t != "-" && t != "d") bad = 1 } END { exit bad }' || die "pacote_conteudo_inesperado" 65
tar -xzf "$WORK/pacote.tar.gz" -C "$PKG" 2>"$ERR" || die "pacote_invalido" 65
rm -f "$WORK/pacote.tar.gz" "$WORK/lista.txt"

MAN="$PKG/manifest.json"
jq -e --arg f "$PRAXIS_STORAGE_FORMAT" --arg b "$BUCKET" '
  .format == $f and .bucket == $b
  and (.objects | type == "array")
  and .object_count == (.objects | length)
  and .total_bytes == ([.objects[].size] | add // 0)
  and all(.objects[]; (.id | test("^[0-9]{8}$")) and (.key | type == "string" and length > 0)
                      and (.key | test("^[A-Za-z0-9._/-]+$")) and (.key | contains("..") | not)
                      and (.size | type == "number" and . >= 0) and (.sha256 | test("^[0-9a-f]{64}$")))
  and ((.objects | map(.id) | unique | length) == (.objects | length))
  and ((.objects | map(.key) | unique | length) == (.objects | length))' "$MAN" >/dev/null 2>"$ERR" || die "manifesto_invalido" 65
COUNT="$(jq -r '.object_count' "$MAN")"
TOTAL="$(jq -r '.total_bytes' "$MAN")"
[ "$(find "$PKG/objects" -type f | wc -l | tr -d ' ')" = "$COUNT" ] || die "pacote_conteudo_inesperado" 65
for ((i = 0; i < COUNT; i++)); do
  id="$(jq -r --argjson i "$i" '.objects[$i].id' "$MAN")"
  [ "$(wc -c <"$PKG/objects/$id" | tr -d ' ')" = "$(jq -r --argjson i "$i" '.objects[$i].size' "$MAN")" ] || die "manifesto_tamanho_divergente" 65
  [ "$(sha256_of "$PKG/objects/$id")" = "$(jq -r --argjson i "$i" '.objects[$i].sha256' "$MAN")" ] || die "manifesto_hash_divergente" 65
done

# A chave vai num arquivo de cabeçalhos (nunca na linha de comando).
HDR="$WORK/.cabecalhos"
printf 'apikey: %s\nAuthorization: Bearer %s\n' "$SECRET" "$SECRET" >"$HDR"
unset SECRET
api() { curl -sS --fail-with-body --max-time 60 --proto '=https' -H @"$HDR" "$@"; }

# Enviar sem sobrescrever (x-upsert: false): objeto já existente = destino não vazio.
for ((i = 0; i < COUNT; i++)); do
  id="$(jq -r --argjson i "$i" '.objects[$i].id' "$MAN")"
  key="$(jq -r --argjson i "$i" '.objects[$i].key' "$MAN")"
  ctype="$(jq -r --argjson i "$i" '.objects[$i].content_type // "application/octet-stream"' "$MAN")"
  code="$(curl -sS -o "$WORK/resp" -w '%{http_code}' --max-time 60 --proto '=https' -H @"$HDR" \
    -H "Content-Type: $ctype" -H "x-upsert: false" --data-binary @"$PKG/objects/$id" \
    "$BASE/object/$BUCKET/$key" 2>"$ERR" || true)"
  case "$code" in
    200) ;;
    400|409) grep -qiE 'exists|duplicate' "$WORK/resp" && die "bucket_destino_nao_vazio" 78; die "restauracao_falhou" 70 ;;
    *) die "restauracao_falhou" 70 ;;
  esac
done

# Conferir: baixar cada objeto e comparar o SHA-256; listar cada pasta e contar.
for ((i = 0; i < COUNT; i++)); do
  key="$(jq -r --argjson i "$i" '.objects[$i].key' "$MAN")"
  api -o "$WORK/conferencia" "$BASE/object/authenticated/$BUCKET/$key" 2>"$ERR" >/dev/null || die "validacao_download" 70
  [ "$(sha256_of "$WORK/conferencia")" = "$(jq -r --argjson i "$i" '.objects[$i].sha256' "$MAN")" ] || die "validacao_hash" 70
  rm -f "$WORK/conferencia"
done
LISTADOS=0
while IFS= read -r pasta; do
  n="$(api -X POST -H 'Content-Type: application/json' \
        --data "$(jq -cn --arg p "$pasta" '{prefix: $p, limit: 1000, offset: 0}')" \
        "$BASE/object/list/$BUCKET" 2>"$ERR" | jq '[.[] | select(.id != null)] | length')" || die "validacao_listagem" 70
  LISTADOS=$((LISTADOS + n))
done < <(jq -r '[.objects[].key | sub("/[^/]+$"; "")] | unique | .[]' "$MAN")
[ "$LISTADOS" = "$COUNT" ] || die "validacao_quantidade" 70

printf 'storage_supabase_restauracao_validada: bucket=%s objetos=%s bytes=%s\n' "$BUCKET" "$COUNT" "$TOTAL"
