# B6c — backup lógico criptografado e restauração testável (plano Free, sem custo)

Estado (atualizado em 28/12/2026): **backup criptografado ATIVO, do banco e do bucket `proposal-documents`.** O
repositório privado recebeu em 14/11 (commit b3530f5, arquivos do merge c0b0bd1) a versão com a sessão do snapshot
encerrada e **quatro janelas por dia com trava de 20 horas**; desde então sai um backup completo por dia (o último
conferido, de 27/12, tinha 796 KB). O bucket `case-documents` **ainda não** entra no backup (o recebimento de
arquivos segue fechado). **Restauração de emergência num projeto Supabase novo PROVADA em 28/12/2026** — veja
"Restauração num projeto Supabase novo (C5)" abaixo e `docs/operacao/restauracao-supabase-novo.md`.

## O que existe e por quê

- O plano **Free** do Supabase **não tem backup automático nem PITR**. Sem isto, perder o banco é perder tudo.
- Solução gratuita: um **backup lógico diário, criptografado**, gerado pelo GitHub Actions de um
  **repositório privado separado** e guardado como artefato por **30 dias**. **RPO máximo ≈ 24 horas.**
- A **restauração é manual** e foi provada por teste (`scripts/backup/check-backup-restore.sh`, rodado no CI
  contra um Postgres local sintético): o banco restaurado tem o mesmo conteúdo, constraints e FKs.

## Formato (`praxis-backup/v2`)

`praxis-crm-backup-<UTC>.tar.gz.age` + `praxis-crm-backup-<UTC>.tar.gz.age.sha256` (SHA-256 do arquivo **já
criptografado**). Dentro do `.tar.gz` (criptografado com `age`, só chave **pública**):
`manifest.json` (data UTC, versão do formato, `"snapshot": "single-repeatable-read"`, versões do PostgreSQL,
hash de cada arquivo, contagens esperadas) e 5 SQL: schema e dados de `auth.users`/`auth.identities` e dos
schemas `public`, `private` e `supabase_migrations`. Gerado com `pg_dump` 17 (sem `set -x`; URL só por variável
de ambiente, desmontada em variáveis `PG*`; nada de URL, senha, SQL ou dado em log; texto claro apagado mesmo se
falhar). A restauração só aceita `v2` com o snapshot declarado.

### Um único instante (snapshot) do banco

Tudo o que entra no pacote — os 4 dumps, as contagens de estrutura (tabelas, constraints, RLS, políticas,
gatilhos, funções) e a conferência de linhas do manifesto — vem do **mesmo snapshot**. Mecanismo: uma sessão
auxiliar abre uma transação `REPEATABLE READ, READ ONLY`, exporta o snapshot (`pg_export_snapshot()`) e **a
mantém aberta só enquanto os dumps rodam** (o encerramento dela é explicado em "Confiabilidade do backup"); cada
`pg_dump` roda com `--snapshot=<id>` e as consultas de catálogo/contagem rodam dentro dessa mesma transação. Depois dos dumps, as linhas de cada tabela nos dumps são **conferidas com a contagem tirada
dentro do snapshot** (`snapshot_inconsistente` se divergir). Se a sessão cair, o backup falha fechado
(`snapshot_falhou`). Nenhuma escrita é bloqueada e a produção não é pausada (a transação só lê; o `pg_dump` toma
apenas `ACCESS SHARE`, que não conflita com INSERT/UPDATE/DELETE). Foi provado com escritas confirmadas **entre**
as etapas de um backup real (`scripts/backup/check-backup-snapshot.sh`, rodado no CI): o pacote restaurado é
idêntico ao estado de antes do backup, e a versão anterior (4 `pg_dump` independentes) falhava nesse mesmo teste.

**Não inclui:** objetos do **Supabase Storage** (e a configuração dos buckets) — se forem usados, exigem rotina
própria; sessões/tokens/configuração do Auth além de usuários e identidades; variáveis da Vercel/Inngest.
**O Storage está em uso:** o bucket `proposal-documents` guarda os PDFs das propostas (B1). Os dados da proposta e
os metadados dos documentos voltam com o banco, mas os **arquivos PDF não voltam**; uma proposta já decidida
(aceita ou recusada) nem aceita PDF novo, então o arquivo enviado não pode ser refeito. Por isso os PDFs têm uma
rotina separada e gratuita, **ativa desde 14/11/2026** (veja a próxima seção). Os documentos por caso
(`case-documents`) ainda **não** têm.

## Backup do Storage (C5a.1) — ATIVO desde 14/11/2026 (só `proposal-documents`)

O texto abaixo descreve a etapa de implementação, antes da ativação; ele fica como registro.

Implementar não é ativar: nesta etapa só existem scripts, testes, o modelo de workflow e este texto. Nenhuma chave foi
criada, nenhum secret foi cadastrado, nada foi copiado do Storage hospedado e o repositório privado não foi alterado.

- **Formato `praxis-storage-backup/v1`:** `praxis-storage-backup-<UTC>.tar.gz.age` + `.sha256` (SHA-256 do arquivo
  já criptografado). Dentro, só `manifest.json` e `objects/<número de 8 dígitos>`, um arquivo por objeto do bucket
  **`proposal-documents`** (o único aceito), byte a byte como veio, sem recompactar. O manifesto (versão, data UTC,
  bucket, quantidade, total de bytes, e por objeto: caminho, tamanho, SHA-256 e tipo de conteúdo, mais a versão das
  ferramentas) fica **só dentro do pacote criptografado**, porque os caminhos podem ser sensíveis. Bucket vazio gera
  um pacote válido.
- **Scripts:** `scripts/backup/backup-storage.sh`, `restore-storage.sh` e `lib-storage.sh`; o teste real é
  `check-storage-backup.sh`, que o CI roda contra o **Supabase local** com PDFs sintéticos sem dado pessoal.
- **Consistência:** lista tudo com paginação, baixa cada objeto **uma vez** conferindo tamanho e ETag, e lista de novo
  no fim. Objeto alterado, removido ou incluído durante o backup falha fechado (`conjunto_alterado`). Nunca imprime
  nome de objeto, endereço, segredo ou conteúdo, e nenhum texto claro sobra, nem em falha.
- **Credencial: chave de acesso S3 dedicada** (Storage → S3 Configuration → Access keys). Verificado visualmente no
  painel em 13/11/2026: protocolo S3 habilitado, endpoint e região `sa-east-1` disponíveis, botão para criar chave
  habilitado, nenhuma chave existente e nenhum aviso de plano pago, cartão ou cobrança. **A chave S3 tem acesso
  completo a todos os buckets e ignora o RLS; se for comprometida, quem a tiver pode ler, alterar ou apagar objetos.**
  Por isso: será **um único par, exclusivo do backup e revogável** (apagar a chave no painel a invalida), guardado
  **só como secret do repositório privado** e nunca reaproveitada de `service_role`, da chave secreta nem da Vercel.
  Secrets futuros (só os nomes): `BACKUP_STORAGE_S3_ENDPOINT`, `BACKUP_STORAGE_S3_REGION`,
  `BACKUP_STORAGE_S3_ACCESS_KEY_ID` e `BACKUP_STORAGE_S3_SECRET_ACCESS_KEY`.
- **Só leitura no backup:** o caminho do backup usa somente **ListObjectsV2, HeadObject e GetObject**; PutObject,
  DeleteObject ou qualquer alteração não existem nele (um teste estático garante). A restauração é a única que usa
  PutObject, e **só contra destino local ou explicitamente descartável**: recusa projeto hospedado/Production antes
  de descriptografar e exige o bucket de destino **vazio**.
- **Falha de credencial vira código fechado:** o log mostra só `ERRO: credencial_invalida` (ou `listagem_falhou`,
  `conexao_falhou`, `bucket_inexistente`), nunca o texto do `aws`. O Supabase local devolve o erro **sem código nem
  mensagem**; então, só nesse caso, o script faz **uma** consulta extra de leitura (HeadObject de uma chave que não
  existe) só para ler o status HTTP: 401/403 = credencial recusada; 404 = credencial boa. Chave revogada no painel
  aparece como `credencial_invalida`.
- **Ferramentas:** `aws` (cliente S3) e `jq` já vêm nos runners `ubuntu-24.04` e não são fixados por versão; a versão
  usada fica registrada no manifesto.
- **Modelo de workflow:** o mesmo `backup-diario.yml` passa a fazer o backup do banco **e** o do Storage na mesma
  rodada e falha se qualquer um falhar. Envia só os **quatro** arquivos criptografados (banco e Storage, cada um com
  o checksum). Cron `30 7 * * *`, concorrência 1, timeout, retenção de 30 dias e Actions fixadas continuam iguais
  (a correção de confiabilidade de 14/11 acrescentou três janelas e a trava de 20 horas: veja "Confiabilidade do
  backup" abaixo). **Não foi copiado para o repositório privado.**
- **Para ativar (etapa futura, com ordem):** criar exatamente um par S3 dedicado, cadastrar os quatro secrets no
  repositório privado, copiar o modelo e os scripts novos, rodar uma vez por `workflow_dispatch` e **restaurar de
  verdade num destino local** antes de remover o bloqueio de lançamento. Os PDFs nunca aparecem em log nem em
  artefato em texto claro.

## Documentos por caso (`case-documents`) — preparado, NÃO ativado (continua assim em 28/12/2026)

Os documentos anexados aos casos (docs/decisoes/conversas-documentos-caso.md) ficam no bucket privado
`case-documents`. **Eles não estão protegidos pelo backup ativo.** Por isso o recebimento de arquivos nasce FECHADO
(variável do servidor e portão do banco) e só pode abrir depois da ativação deste backup e de um teste real de
recuperação — **requisito obrigatório antes do primeiro upload real**.

- **O que mudou nos scripts:** `lib-storage.sh` tem uma lista FECHADA de buckets aceitos (`proposal-documents` e
  `case-documents`); nunca um bucket qualquer. O padrão continua sendo `proposal-documents`: sem
  `BACKUP_STORAGE_BUCKET=case-documents`, nada muda. A restauração só aceita o pacote no MESMO bucket de onde ele
  saiu (documentos nunca caem no bucket das propostas, nem o contrário).
- **O que NÃO mudou:** o workflow-modelo `backup-diario.yml`, o repositório privado, os secrets, o destino, a
  retenção e as verificações do backup do banco e das propostas.
- **Testado:** `check-storage-backup.sh` (cenário 19) faz backup e restauração local fiéis de PDF, PNG e JPEG
  sintéticos no bucket `case-documents`, recusa bucket fora da lista e o cruzamento de buckets, e confirma que o
  padrão continua sendo só o das propostas.
- **Decisão pendente (etapa própria):** destino e capacidade. Pacotes completos diários guardados como artefato por
  30 dias multiplicam o volume dos documentos e esbarram na cota de armazenamento do Actions — se o envio do artefato
  falhar, o backup do banco do mesmo job também se perde. Qualquer proposta precisa explicar dependências, expiração e
  recuperação completa; backup incremental em artefatos temporários não é suficiente por si só.
- **Cópias em backup:** um arquivo removido do caso continua nos pacotes já gerados até o fim da retenção deles.

## Confiabilidade do backup: sessão do snapshot e agendamento — ATIVO desde 14/11/2026

Ativado no repositório privado em 14/11/2026 (commit b3530f5). O texto abaixo registra o problema e a correção.

Dois defeitos reais apareceram em 14/11/2026, **sem perda de dado**. A correção está no código e no modelo, mas
**não foi copiada para o repositório privado nem confirmada por um backup natural**: até isso acontecer, o backup ativo
continua sendo o anterior (uma janela às 07:30 UTC e o segurador antigo).

**1. A sessão que segura o snapshot ficava órfã.** A versão anterior mantinha a transação com `select
pg_sleep(14400)` e, no fim, só matava o `psql` local. O servidor não percebe que o cliente morreu enquanto executa uma
consulta; a sessão ficou até 4 horas com a transação aberta e centenas de `ACCESS SHARE LOCK` (que **bloqueiam
migrations**). Foi vista no banco hospedado depois do backup natural de 14/11 e reproduzida em conexão direta no
Postgres local. Agora:

- a sessão leva o `application_name` exclusivo `praxis-backup-snapshot` (só durante a transação) e fica **ociosa** no
  servidor — nada de `pg_sleep`. Um laço do cliente manda um batimento a cada 10 s, e o servidor tem tetos
  (`idle_in_transaction_session_timeout` de 5 min, `statement_timeout` de 10 min, `lock_timeout` de 1 min): se o
  cliente sumir sem avisar, o próprio Postgres derruba a sessão em minutos;
- no **sucesso**, antes de declarar o backup concluído: `COMMIT` e fim da sessão, **conferidos por uma segunda
  conexão** (`snapshot_falhou` se ela já tinha caído; `segurador_nao_encerrado` se não houve como encerrá-la);
- em **qualquer falha ou sinal** (dump, criptografia, manifesto, TERM), a limpeza faz o mesmo; uma queda inesperada da
  sessão falha fechada (conferida antes de cada dump e antes de encerrar);
- **último recurso**, só se a sessão não encerrar sozinha em cerca de 15 s: `pg_terminate_backend` preso à
  identidade exata dela (PID do backend + rótulo + banco + usuário + início da transação), que nunca atinge outra
  sessão (testado com sessões-isca, uma delas com o mesmo rótulo). O log registra só `AVISO:
  segurador_encerrado_por_fallback`;
- nunca imprime PID, snapshot, URL, senha ou saída das ferramentas; o formato `praxis-backup/v2` e a restauração
  **não mudaram**;
- com o **Session pooler** do Supabase, o servidor pode manter a conexão ociosa no pool depois do fim da sessão; o
  que não pode restar é transação aberta, `PgSleep`, o rótulo do segurador e travas. Isso só se confirma num backup
  natural real.

**2. O agendamento diário atrasou quase 7 horas.** O GitHub não garante o horário (e pode descartar a execução). O
modelo passa a ter **quatro oportunidades por dia** — 07:30, 11:30, 15:30 e 19:30 UTC (04:30, 08:30, 12:30 e 16:30 em
Brasília) — mas **no máximo um backup completo a cada 20 horas**:

- o job `janela` roda primeiro e consulta **só metadados** dos artefatos do próprio repositório, com o
  `GITHUB_TOKEN` efêmero (`actions` somente leitura **só neste job**; `contents` somente leitura; nenhuma permissão
  de escrita, nenhum secret, nenhuma ferramenta instalada);
- execução **agendada** com backup **completo e bem-sucedido** com menos de 20 horas: encerra com sucesso e o job
  `backup` (o único com secrets) é **pulado** — sem tocar em banco, Storage ou secrets;
- "completo e bem-sucedido": artefato `praxis-backup-<id da execução>` não expirado, não vazio, ligado à execução que
  o nome indica, cuja execução terminou com `success` **neste mesmo workflow**. Falhou, foi cancelada ou ainda roda:
  não conta;
- sem backup recente (ausente, antigo ou inválido): executa banco e Storage normalmente;
- **`workflow_dispatch` sempre executa**, sem a trava e sem consultar a API;
- se a consulta ao GitHub falhar, a janela **falha fechada** (job vermelho, backup não roda): nunca presume que há
  backup recente;
- só código fechado e idade agregada no log (`janela: backup_recente idade_horas=N limite_horas=20 ->
  nao_executar`); nada de nome de arquivo, endereço ou token;
- continuam: concorrência 1, timeout de 30 minutos, retenção de 30 dias, `checkout` e `upload-artifact` nos SHAs já
  aprovados, nenhuma Action nova, nenhum `pull_request`.

O objetivo é ter várias oportunidades, mas produzir no máximo um backup completo por janela de 20 horas: o **RPO
continua em aproximadamente 24 horas** (com janelas perdidas, até a próxima oportunidade).

**Para ativar (etapa futura, com ordem de João):** copiar `backup-diario.yml` e a pasta `scripts/backup/` para o
repositório privado — atenção: o modelo atual **também faz o backup do Storage**, que exige os quatro secrets
`BACKUP_STORAGE_S3_*`; sem eles o passo do Storage falha e nenhum artefato é gerado; rodar um `workflow_dispatch`;
deixar uma janela **natural** rodar; conferir, no banco hospedado e só em leitura, que não sobrou nenhuma sessão
`praxis-backup-snapshot`, `PgSleep` ou transação aberta. **Só depois disso** a correção conta como ativada.

## A chave privada (a parte que não pode falhar)

- O par `age` foi gerado por **João**, na máquina dele (`age-keygen`), em 13/11/2026.
- A **chave privada fica só com João, fora do GitHub**: um arquivo protegido no computador dele **e** uma segunda
  cópia guardada fora do computador (confirmada por ele). Nunca vai para repositório, secret, chat ou e-mail.
  Só a **pública** (`age1...`) está no repositório privado de backups.
- **Perdeu a chave privada = todos os backups ficam inutilizáveis.** Não há recuperação.

## Como foi ativado (13/11/2026)

1. Repositório **privado** `johlll/praxis-crm-backups` (privado desde a criação, sem Pages, sem fork, sem
   colaboradores). Recebeu uma cópia exata de `docs/backup/modelo-repositorio-privado/.github/workflows/backup-diario.yml`
   (em `.github/workflows/`) e da pasta `scripts/backup/` (o modelo não roda neste repositório público). Única
   diferença desde então: **um comentário YAML** ao lado do `cron`, sem efeito sobre o comportamento.
   As duas Actions do modelo (`actions/checkout` v5.1.0 e `actions/upload-artifact` v4.6.2) estão **fixadas por
   SHA completo** do commit oficial; atualizar só trocando o SHA e a versão no comentário, com teste.
2. Secrets do repositório privado (só os dois nomes existem): `BACKUP_DATABASE_URL` (conexão **Session pooler**,
   porta 5432, com SSL — o endereço direto do Free é só IPv6; o modo *transaction* (6543) não serve, porque o
   snapshot exportado exige sessões inteiras) e `BACKUP_AGE_PUBLIC_KEY`. Quem cadastrou a URL foi João, pelo
   prompt oculto do `gh secret set`; a senha do banco não foi redefinida nem passou por chat, log ou arquivo.
3. Um backup manual (`workflow_dispatch`) e uma **restauração local real** antes de confiar no agendamento.
4. Agendamento: **todo dia às 07:30 UTC** (04:30 em Brasília), depois do lote de retenção da C3b (06:17 UTC).
   Concorrência 1 (nunca dois ao mesmo tempo), **retenção do artefato: 30 dias**.

## Registro e pendências

| Quando (UTC) | O que | Resultado |
|---|---|---|
| 13/11/2026 01:29 | 1º backup, **manual** (run 43345335631) | sucesso em 78 s; pacote `.tar.gz.age` de 595.550 bytes + checksum; logs sem URL, senha, chave, SQL ou dado pessoal |
| 13/11/2026, logo após o 1º backup | **Restauração local real** desse pacote (PostgreSQL 17 descartável, apagado ao fim) | `restauracao_validada`: 77 tabelas, 221 FKs, 635 constraints; ledger de migrations 117, última `20261113120000`; contagens de linhas por tabela **idênticas** às de Production |
| 13/11/2026 07:30 | **Primeira janela natural** | **não gerou execução** (causa não determinada) |
| 13/11/2026 12:38 | Backup **manual de proteção** (run 43426917896), depois de regravar o workflow com o comentário YAML para registrar de novo o agendamento | sucesso em 153 s; 595.535 bytes; checksum conferido; **não** restaurado |
| 14/11/2026 14:22 | **Janela natural de 07:30** (run 43604486303, por `schedule`) | **rodou com ~6 h 52 min de atraso**; sucesso em 2 min 28 s; a sessão do snapshot ficou órfã no banco (ver "Confiabilidade do backup") |
| 28/12/2026 16:41 | **Backup manual de proteção** (run 52338802552): nenhuma janela de 28/12 tinha disparado e o último pacote tinha ~26 h | sucesso; artefato de 796.023 bytes com os dois pacotes, checksums conferidos; usado na 2ª prova da C5 |

- A primeira execução natural **foi comprovada, mas atrasada** (a de 13/11 nem ocorreu). O agendamento do GitHub não é
  confiável quanto ao horário: o RPO de ~24 h só vale enquanto houver um backup novo por dia. A correção preparada
  (quatro janelas com trava de 20 h) reduz esse risco, mas **só vale depois de ativada**.
- Os dois pacotes manuais ficaram guardados criptografados (com o checksum) no computador de João, fora de
  qualquer repositório.
- **Restauração num projeto Supabase novo:** provada em 28/12/2026 (veja a última seção).
- O que **não** está no backup: o bucket `case-documents` (documentos por caso), a configuração do Auth além de
  usuários e identidades, e as variáveis da Vercel/Inngest. RPO ≈ **24 horas**, desde que a conferência diária
  dispare à mão quando o GitHub não disparar (em 28/12/2026 nenhuma janela rodou em cerca de 26 h).

## Restauração manual

Precisa de PostgreSQL **17** local (cliente e servidor), `age` e a chave privada em arquivo local:

```
RESTORE_DATABASE_URL=postgresql://postgres:...@127.0.0.1:5432/postgres \
  bash scripts/backup/restore-db.sh --package praxis-crm-backup-<UTC>.tar.gz.age --identity /caminho/chave-privada-praxis.txt
```

Valida o SHA-256 **antes** de descriptografar; descriptografa só em pasta temporária (apagada ao fim); cria um
banco **novo** `praxis_restore_<UTC>` e restaura; compara estrutura, linhas por tabela e FKs com o manifesto
(`restauracao_validada: ...`). **Recusa** qualquer destino com cara de projeto hospedado/Production (hosts
`*supabase*`, pooler, referência do projeto) e qualquer servidor não local, salvo
`RESTORE_ALLOW_DISPOSABLE_REMOTE=yes` num servidor descartável. A restauração **local** de um backup real foi
aprovada em 13/11/2026. Para restaurar num **projeto Supabase novo** (emergência), use os scripts da última seção.

## Verificação periódica obrigatória

Todo mês: o ensaio num projeto Supabase descartável descrito em `docs/operacao/restauracao-supabase-novo.md`
("Ensaio periódico"), que cobre banco, arquivos e permissões. Registrar a data e o resultado nesta página. Um backup nunca restaurado não conta como backup. Conferir também que o artefato do dia existe
(falha do workflow aparece no GitHub) e acompanhar o tamanho do pacote e o uso de minutos/armazenamento do plano
gratuito do GitHub (o consumo real **não** foi confirmado por API; a estimativa é de cerca de 2 minutos por dia).

O agendamento do GitHub é de **melhor esforço**: pode atrasar ou descartar execuções sob carga e não avisa quando
isso acontece. Por isso a conferência diária do artefato (ver `docs/operacao/runbook-operacional.md`) é parte do
procedimento, não um extra.

## Restauração num projeto Supabase novo (C5) — PROVADA em 28/12/2026

A restauração local (`restore-db.sh`, `restore-storage.sh`) prova que o pacote é íntegro, mas recusa de propósito
qualquer destino hospedado. Para o desastre real (projeto de Production perdido) existem dois scripts próprios,
com o passo a passo em `docs/operacao/restauracao-supabase-novo.md`:

- `scripts/backup/restore-supabase.sh` + `restore-supabase-prepare.sql`: banco e login;
- `scripts/backup/restore-storage-supabase.sh`: arquivos, pela API REST do Storage.

Três diferenças entre um projeto Supabase novo e o original, todas tratadas no preparo e provadas:

1. **Permissões automáticas.** Um projeto novo dá ALL a `anon`, `authenticated` e `service_role` em toda tabela,
   sequência e função que o papel `postgres` criar em `public`. O original as retirou, e o pacote não as desfaz.
   Sem o preparo, a 1ª tentativa ficou com **712 permissões diferentes**: um usuário logado lia `leads` diretamente
   (0 linhas, pela RLS) quando o original responde "permission denied". Com o preparo, sobram só 14 diferenças de
   escrita (`postgres=arwdDxtm/postgres` explícito no original × padrão no restaurado). A 2ª prova mostrou que elas
   não mudam o acesso de ninguém: com `scripts/backup/check-acl-efetivo.sql`, que troca cada padrão pelo que ele
   concede de fato, as permissões efetivas ficaram **idênticas** (veja abaixo).
2. **O pooler ignora opções de conexão.** `session_replication_role=replica` passado por `PGOPTIONS` não vale; na
   1ª tentativa os gatilhos rodaram na carga e duplicaram linhas. O script põe o `set local` dentro de cada arquivo.
3. **O schema `storage` não está no pacote.** Os dois buckets privados (`proposal-documents`, `case-documents`)
   são recriados no preparo, com as mesmas configurações das migrations; não há policy em `storage.objects`.

Travas dos scripts (além do ref de confirmação e da recusa do ref de Production):

- banco: limpa as variáveis herdadas que o libpq usaria para desviar a conexão (`PGHOSTADDR`, `PGSERVICE`,
  `PGSERVICEFILE`, `PGSYSCONFDIR`, `PGOPTIONS` e outras); só aceita o endereço exato do pooler
  (`aws-N-<região>.pooler.supabase.com`) ou `db.<ref>.supabase.co`, porta 5432 e banco `postgres`; recusa destino
  com tabelas do app ou usuários. Cada arquivo de dados entra numa transação própria (`--single-transaction -f -`),
  com gatilhos desligados;
- arquivos: antes do primeiro envio, o bucket precisa existir, ser privado e estar vazio em todas as pastas (listagem
  completa, com paginação); envia sem sobrescrever; no fim exige exatamente as chaves do manifesto e confere o
  SHA-256 de cada objeto baixado de volta.

**1ª prova, 28/12/2026** (backup de 27/12, run 52124626640), num projeto Free novo e descartável:

- banco: `restauracao_supabase_validada: tabelas=96 linhas=1761 fks=266 constraints=788`, em 34 s;
- login de uma conta de demonstração no projeto restaurado: mesmas respostas do original (4 workspaces, 69
  contatos; `leads`, `opportunities` e `activities` com "permission denied" para acesso direto; nada sem login);
- arquivos: `storage_supabase_restauracao_validada: bucket=proposal-documents objetos=20 bytes=91569`;
- travas: destino = Production, URL de Production com confirmação de outro ref, sem `PRAXIS_PRODUCTION_REF`,
  destino fora do Supabase, banco com dados e bucket com arquivos — todos recusados.

**2ª prova, 28/12/2026, depois da revisão** (backup manual do mesmo dia, run 52338802552), noutro projeto descartável:

- banco: a mesma linha de sucesso, em 33 s, com `PGHOSTADDR=127.0.0.1`, `PGSERVICE` inexistente e `PGOPTIONS`
  hostis no ambiente (sem a limpeza, a conexão teria falhado); porta 6543, outro banco, host parecido
  (`….pooler.supabase.com.evil.io`), dois hosts e o ref de Production: todos recusados antes de conectar;
- carga (Postgres 17 local, mesmo comando do script): erro no meio de um arquivo desfaz o arquivo inteiro (0 linhas)
  e os gatilhos não rodam na carga (no controle sem o modo réplica, rodam);
- permissões efetivas (`check-acl-efetivo.sql`, só leitura nos dois lados): **2.478 linhas idênticas** entre
  Production e o restaurado, incluindo donos, `anon`, `authenticated`, `service_role`, `PUBLIC` e os 64 privilégios
  padrão;
- arquivos: com páginas de 3 itens (paginação exercitada), `objetos=20 bytes=91569`; arquivo intruso numa pasta funda
  → `bucket_destino_nao_vazio` **sem enviar nada**; repetir por cima → `bucket_destino_nao_vazio`; bucket público →
  `bucket_destino_publico`; numa cópia do script sem a conferência prévia, o intruso em outra pasta foi pego no fim
  (`validacao_conjunto`).

Os dois projetos descartáveis foram apagados depois das provas, junto com os arquivos decifrados e as chaves
temporárias.
