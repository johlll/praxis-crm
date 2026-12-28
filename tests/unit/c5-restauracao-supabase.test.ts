/**
 * C5 — restauração de emergência num projeto Supabase NOVO (scripts/backup/restore-supabase.sh e
 * restore-storage-supabase.sh). A prova real foi feita em projetos descartáveis (docs/decisoes/b6c-backup-restauracao.md,
 * "Restauração num projeto Supabase novo"); este teste só impede que as travas sumam ou mudem de ordem sem ninguém ver.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const RAIZ = process.cwd();
const ler = (caminho: string) => readFileSync(join(RAIZ, caminho), "utf8").split("\r").join("");
const BANCO = ler("scripts/backup/restore-supabase.sh");
const PREPARO = ler("scripts/backup/restore-supabase-prepare.sql");
const ARQUIVOS = ler("scripts/backup/restore-storage-supabase.sh");
const ACL = ler("scripts/backup/check-acl-efetivo.sql");

const posicao = (texto: string, trecho: string) => {
  const i = texto.indexOf(trecho);
  expect(i, trecho).toBeGreaterThanOrEqual(0);
  return i;
};

describe("restore-supabase.sh: destino", () => {
  it("limpa as variáveis do libpq que desviariam a conexão, antes de ler a URL", () => {
    const limpeza = posicao(BANCO, "unset PGHOSTADDR PGSERVICE PGSERVICEFILE PGSYSCONFDIR PGOPTIONS");
    expect(limpeza).toBeLessThan(posicao(BANCO, 'parse_database_url "$RESTORE_SUPABASE_DATABASE_URL"'));
  });

  it("exige ref de confirmação, recusa o ref de Production e qualquer host fora do Supabase", () => {
    expect(BANCO).toContain('[ "$CONFIRM_REF" != "$PROD_REF" ] || die "destino_recusado:production" 77');
    expect(BANCO).toContain("^aws-[0-9]+-[a-z]{2}-[a-z]+-[0-9]+\\.pooler\\.supabase\\.com$");
    expect(BANCO).toContain('[ "$USER_LC" = "postgres.$CONFIRM_REF" ] || die "destino_recusado:ref_divergente" 77');
    expect(BANCO).toContain('die "destino_recusado:nao_supabase" 77');
    expect(BANCO).toContain('case "$HOST_LC$USER_LC" in *"$PROD_REF"*) die "destino_recusado:production" 77 ;; esac');
  });

  it("só porta 5432 e banco postgres", () => {
    expect(BANCO).toContain('[ "$PGPORT" = "5432" ] || die "destino_invalido" 64');
    expect(BANCO).toContain('[ "$PGDATABASE" = "postgres" ] || die "destino_invalido" 64');
  });

  it("recusa destino não vazio antes do preparo e da carga", () => {
    const vazio = posicao(BANCO, 'die "destino_recusado:nao_vazio" 77');
    expect(vazio).toBeLessThan(posicao(BANCO, "restore-supabase-prepare.sql"));
    expect(vazio).toBeLessThan(posicao(BANCO, 'load_data "$PKG/04-data-auth.sql"'));
  });

  it("cada arquivo de dados numa transação própria, lida da entrada padrão, com gatilhos desligados", () => {
    expect(BANCO).toContain("printf 'set local session_replication_role = replica;\\n'");
    expect(BANCO).toContain("--single-transaction -f - >/dev/null");
  });

  it("o preparo tira anon e authenticated dos privilégios padrão de public", () => {
    expect(PREPARO).toMatch(/alter default privileges for role postgres in schema public\s+revoke all on tables/i);
  });
});

describe("restore-storage-supabase.sh: bucket de destino", () => {
  it("antes do primeiro envio: bucket existe, é privado e está vazio em todas as pastas", () => {
    const envio = posicao(ARQUIVOS, '-H "x-upsert: false"');
    for (const trava of [
      'die "bucket_destino_ausente" 78',
      `jq -e '.public == false' "$WORK/bucket.json" >/dev/null 2>&1 || die "bucket_destino_publico" 77`,
      '[ ! -s "$WORK/antes.txt" ] || die "bucket_destino_nao_vazio" 78',
    ]) {
      expect(posicao(ARQUIVOS, trava), trava).toBeLessThan(envio);
    }
  });

  it("a listagem percorre as pastas com paginação", () => {
    expect(ARQUIVOS).toContain("fila+=(\"$sub\")");
    expect(ARQUIVOS).toContain('offset=$((offset + PAGE))');
  });

  it("no fim exige exatamente as chaves do manifesto e confere o SHA-256 de cada objeto", () => {
    const envio = posicao(ARQUIVOS, '-H "x-upsert: false"');
    expect(posicao(ARQUIVOS, 'cmp -s "$WORK/depois.txt" "$WORK/esperadas.txt" || die "validacao_conjunto" 70')).toBeGreaterThan(envio);
    expect(ARQUIVOS).toContain('die "validacao_hash" 70');
  });

  it("recusa o ref de Production e nunca põe a chave na linha de comando", () => {
    expect(ARQUIVOS).toContain('[ "$CONFIRM_REF" != "$PROD_REF" ] || die "destino_recusado:production" 77');
    expect(ARQUIVOS).toContain('-H @"$HDR"');
    expect(ARQUIVOS).not.toMatch(/-H "(apikey|Authorization)/);
  });
});

describe("check-acl-efetivo.sql", () => {
  it("compara permissões efetivas (padrão expandido), donos e privilégios padrão, sem o concedente", () => {
    expect(ACL).toContain("acldefault(");
    expect(ACL).toContain("aclexplode(");
    expect(ACL).toContain("'dono|'");
    expect(ACL).toContain("pg_default_acl");
    expect(ACL).not.toContain("x.grantor");
  });
});
