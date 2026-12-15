#!/usr/bin/env bash
# Conversas + IA — EXTRATOR: reserva do lote sob concorrência REAL (sessões Postgres simultâneas). O pgTAP 66 prova
# as regras numa sessão só; aqui se prova a disputa ao mesmo tempo, que é o que garante UMA chamada ao modelo por
# lote mesmo com execuções simultâneas:
#
#   1. Uma execução reserva o lote e segura a transação; outra, ao mesmo tempo, pede o MESMO lote: espera a trava da
#      conversa e recebe claimed=false (same_batch). Uma linha só.
#   2. Três execuções juntas pedem o mesmo lote novo: exatamente uma reserva; as outras duas recebem same_batch.
#   3. Reentrega de mensagem já absorvida: enquanto uma execução reserva o lote mais novo, outra pede o lote ANTERIOR
#      (o que a mensagem reentregue formaria): espera e recebe newer_batch. Uma mensagem nova depois disso reserva.
#   4. Lote liberado (falha antes da chamada): duas execuções juntas pedem de novo o mesmo lote; uma só reserva.
#
# Workspace próprio (criado aqui), usuária fictícia do seed, Postgres local do CI. Não precisa do portão do aplicador
# (a reserva não lê nem grava trilha) e não chama modelo nenhum.
set -euo pipefail

DB_CONTAINER="supabase_db_praxis-crm"
ANA="20000000-0000-0000-0000-000000000001"
HOLD=3
PORTAO=6206601
FAILS=0

psql_as() { # $1 = application_name; resto = argumentos do psql
  local app="$1"; shift
  docker exec -i -e PGAPPNAME="$app" "$DB_CONTAINER" psql -U postgres -d postgres -v ON_ERROR_STOP=1 -qAt "$@"
}

fail() { echo "FALHOU: $*" >&2; exit 1; }
bad() { echo "   FALHOU: $*" >&2; FAILS=$((FAILS + 1)); }

wait_sleeping() {
  for _ in $(seq 1 100); do
    if [ "$(psql_as srv_main -c "select count(*) from pg_stat_activity where application_name = '$1' and query like '%pg_sleep%' and state = 'active'")" = "1" ]; then
      return 0
    fi
    sleep 0.1
  done
  fail "a sessão $1 não chegou ao pg_sleep"
}

wait_lock_waiters() {
  for _ in $(seq 1 100); do
    if [ "$(psql_as srv_main -c "select count(*) from pg_stat_activity where application_name like '$2%' and wait_event_type = 'Lock'")" = "$1" ]; then
      return 0
    fi
    sleep 0.1
  done
  return 1
}

as_ana() {
  printf '%s\n' "begin;" "set local role authenticated;" \
    "select set_config('request.jwt.claims', json_build_object('sub', '$ANA', 'role', 'authenticated')::text, true);"
}
as_service() { printf '%s\n' "begin;" "set local role service_role;"; }

run_ana() { { as_ana; echo "$1"; echo "commit;"; } | psql_as srv_setup | tail -1; }
run_db() { psql_as srv_setup -c "$1" | tail -1; }
count() { psql_as srv_main -c "$1"; }

# claim_sql CONV MSG → "claimed|reason" (reason vazio quando reservou)
claim_sql() {
  echo "select (r ->> 'claimed') || '|' || coalesce(r ->> 'reason', '') from (select public.claim_status_extraction_batch('$WS'::uuid, '$1'::uuid, '$2'::uuid, 3, 'conc-teste.modelo:extrator-v4') as r) x;"
}

open_gate() {
  psql_as srv_porteiro >/dev/null 2>&1 <<SQL &
select pg_advisory_lock($PORTAO);
select pg_sleep(60);
SQL
  PID_G=$!
  wait_sleeping srv_porteiro
}
release_gate() {
  wait_lock_waiters "$1" "$2" || fail "as sessões $2 não chegaram ao portão"
  psql_as srv_main -c "select pg_cancel_backend(pid) from pg_stat_activity where application_name = 'srv_porteiro'" >/dev/null
  wait "$PID_G" || true
}

# Mensagem sintética do cliente: msg CONV MINUTOS_ATRAS → id (ordem do lote = created_at).
msg() {
  local pm="pm-conc-66-$RANDOM-$RANDOM-$RANDOM"
  run_db "insert into public.messages (workspace_id, conversation_id, channel_id, direction, status, origin, sender_classification, content_kind, body_text, provider, provider_message_id, created_at)
    select c.workspace_id, c.id, c.channel_id, 'inbound', 'delivered', 'inbound', 'external', 'text', 'Mensagem fictícia do cliente', 'ycloud', '$pm', clock_timestamp() - interval '$2 minutes'
    from public.conversations c where c.id = '$1' returning id;"
}

# Várias sessões juntas (todas presas no portão até a última chegar): juntos PREFIXO CONV MSG N → saídas em OUTS[]
juntos() {
  local prefix="$1" conv="$2" message="$3" n="$4"
  open_gate
  PIDS=(); OUTS=()
  for i in $(seq 1 "$n"); do
    local out; out="$(mktemp)"; OUTS+=("$out")
    psql_as "${prefix}$i" > "$out" 2>&1 <<SQL &
select pg_advisory_lock_shared($PORTAO);
$(as_service)
$(claim_sql "$conv" "$message")
commit;
SQL
    PIDS+=($!)
  done
  release_gate "$n" "$prefix"
  for i in $(seq 0 $((n - 1))); do
    wait "${PIDS[$i]}" || bad "a sessão $((i + 1)) falhou: $(cat "${OUTS[$i]}")"
  done
}
reservas() { cat "${OUTS[@]}" | grep -c '^true|$' || true; }

echo "== preparo (workspace próprio, conversa sintética)"
SLUG="conc-extrator-lote-$(date +%s%N | cut -c10-17)"
WS="$(run_ana "select (public.create_workspace_with_owner('Concorrência extrator lote', '$SLUG')).id;")"
[ -n "$WS" ] || fail "não criou o workspace"
CANAL="$(run_db "insert into public.whatsapp_channels (workspace_id, label, display_phone_number, created_by, provider, is_simulator, environment, routing_key)
  values ('$WS', 'Canal concorrência extrator', '+5541900006601', '$ANA', 'ycloud', false, 'preview', '$SLUG') returning id;")"
IDENT="$(run_db "insert into public.whatsapp_identities (workspace_id, channel_id, provider, environment, phone_e164)
  values ('$WS', '$CANAL', 'ycloud', 'preview', '+5541999996601') returning id;")"
CV="$(run_db "insert into public.conversations (workspace_id, channel_id, identity_id) values ('$WS', '$CANAL', '$IDENT') returning id;")"
[ -n "$CV" ] || fail "não criou a conversa"
M1="$(msg "$CV" 50)"; M2="$(msg "$CV" 40)"; M3="$(msg "$CV" 30)"; M4="$(msg "$CV" 20)"; M5="$(msg "$CV" 10)"
linhas() { count "select count(*) from public.status_extractor_batches where conversation_id = '$CV' and latest_message_id = '$1'"; }

echo "== 1. uma execução reserva e segura; outra pede o mesmo lote ao mesmo tempo"
ANTES="$FAILS"
OUT_A="$(mktemp)"; OUT_B="$(mktemp)"
psql_as srv_lote_a > "$OUT_A" 2>&1 <<SQL &
$(as_service)
$(claim_sql "$CV" "$M1")
select pg_sleep($HOLD);
commit;
SQL
PID_A=$!
wait_sleeping srv_lote_a
psql_as srv_lote_b > "$OUT_B" 2>&1 <<SQL &
$(as_service)
$(claim_sql "$CV" "$M1")
commit;
SQL
PID_B=$!
wait_lock_waiters 1 srv_lote_b || bad "a segunda execução deveria esperar a trava da conversa"
wait "$PID_A" || bad "a primeira execução falhou: $(cat "$OUT_A")"
wait "$PID_B" || bad "a segunda execução falhou: $(cat "$OUT_B")"
grep -qx "true|" "$OUT_A" || bad "a primeira deveria reservar: $(cat "$OUT_A")"
grep -qx "false|same_batch" "$OUT_B" || bad "a segunda deveria receber same_batch: $(cat "$OUT_B")"
[ "$(linhas "$M1")" = "1" ] || bad "deveria haver uma linha do lote"
[ "$FAILS" -eq "$ANTES" ] && echo "   ok: a segunda esperou e não reservou (same_batch); uma linha"

echo "== 2. três execuções juntas pedem o mesmo lote novo"
ANTES="$FAILS"
juntos srv_tres_ "$CV" "$M2" 3
[ "$(reservas)" = "1" ] || bad "exatamente uma deveria reservar: $(cat "${OUTS[@]}")"
[ "$(cat "${OUTS[@]}" | grep -c '^false|same_batch$')" = "2" ] || bad "as outras duas deveriam receber same_batch: $(cat "${OUTS[@]}")"
[ "$(linhas "$M2")" = "1" ] || bad "deveria haver uma linha do lote"
[ "$FAILS" -eq "$ANTES" ] && echo "   ok: uma reserva, duas same_batch; uma linha"

echo "== 3. reentrega de mensagem absorvida enquanto o lote mais novo é reservado; depois, mensagem nova"
ANTES="$FAILS"
OUT_A="$(mktemp)"; OUT_B="$(mktemp)"
psql_as srv_novo_a > "$OUT_A" 2>&1 <<SQL &
$(as_service)
$(claim_sql "$CV" "$M4")
select pg_sleep($HOLD);
commit;
SQL
PID_A=$!
wait_sleeping srv_novo_a
psql_as srv_reentrega_b > "$OUT_B" 2>&1 <<SQL &
$(as_service)
$(claim_sql "$CV" "$M3")
commit;
SQL
PID_B=$!
wait_lock_waiters 1 srv_reentrega_b || bad "a reentrega deveria esperar a trava da conversa"
wait "$PID_A" || bad "a reserva do lote novo falhou: $(cat "$OUT_A")"
wait "$PID_B" || bad "a reentrega falhou: $(cat "$OUT_B")"
grep -qx "true|" "$OUT_A" || bad "o lote novo deveria ser reservado: $(cat "$OUT_A")"
grep -qx "false|newer_batch" "$OUT_B" || bad "a reentrega deveria receber newer_batch: $(cat "$OUT_B")"
[ "$(linhas "$M3")" = "0" ] || bad "o lote anterior não pode ser gravado"
juntos srv_m5_ "$CV" "$M5" 2
[ "$(reservas)" = "1" ] || bad "a mensagem nova deveria abrir exatamente uma reserva: $(cat "${OUTS[@]}")"
[ "$FAILS" -eq "$ANTES" ] && echo "   ok: a reentrega esperou e não reservou (newer_batch); a mensagem nova reservou uma vez"

echo "== 4. lote liberado (falha antes da chamada): duas execuções juntas pedem de novo"
ANTES="$FAILS"
BATCH="$(count "select id from public.status_extractor_batches where conversation_id = '$CV' and latest_message_id = '$M5'")"
FIM="$({ as_service; echo "select public.finish_status_extraction_batch('$WS'::uuid, '$BATCH'::uuid, 'not_sent') ->> 'state';"; echo "commit;"; } | psql_as srv_fim | tail -1)"
[ "$FIM" = "released" ] || bad "not_sent deveria liberar o lote: $FIM"
juntos srv_relib_ "$CV" "$M5" 2
[ "$(reservas)" = "1" ] || bad "exatamente uma deveria reservar de novo: $(cat "${OUTS[@]}")"
[ "$(count "select state || '|' || claim_count from public.status_extractor_batches where id = '$BATCH'")" = "claimed|2" ] \
  || bad "a mesma linha deveria voltar a reservada, com duas reservas"
[ "$FAILS" -eq "$ANTES" ] && echo "   ok: uma nova reserva do lote liberado; a mesma linha, duas reservas"

[ "$(count "select count(*) from public.status_extractor_batches where conversation_id = '$CV'")" = "4" ] \
  || bad "deveria haver 4 lotes (M1, M2, M4, M5)"

if [ "$FAILS" -ne 0 ]; then
  echo "FALHOU: $FAILS verificação(ões)" >&2
  exit 1
fi
echo "OK: o mesmo lote nunca é reservado duas vezes, nem com execuções simultâneas; mensagem nova abre nova análise."
