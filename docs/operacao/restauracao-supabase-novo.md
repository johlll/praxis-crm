# Emergência: restaurar o Praxis num projeto Supabase novo

Use quando o projeto de Production do Supabase foi perdido, apagado ou corrompido e não volta. Testado de ponta a
ponta em 28/12/2026 (veja `docs/decisoes/b6c-backup-restauracao.md`, "Restauração num projeto Supabase novo").
Tempo total esperado: cerca de 30 minutos, quase tudo espera.

O que se perde: o que foi feito depois do último backup completo; a perda corresponde à idade desse pacote (normalmente menos de 24 h, mais se o GitHub deixou de disparar as janelas). Os documentos por caso
(`case-documents`) ainda não entram no backup.

## Antes de começar

- Computador com `bash`, `psql` 17, `age`, `jq`, `curl`, `sha256sum` e a CLI do Supabase.
- A chave privada do backup (`praxis-backup-age-identity.txt`), guardada fora do repositório.
- Acesso ao repositório privado `johlll/praxis-crm-backups`, à conta do Supabase e à Vercel.
- O ref do projeto de Production que se perdeu (vai em `PRAXIS_PRODUCTION_REF`; é a trava que impede restaurar por
  cima dele por engano).

## 1. Baixar e conferir o backup mais recente

1. Liste os pacotes: `gh api "repos/johlll/praxis-crm-backups/actions/artifacts?per_page=5"`. A janela de backup só
   gera pacote uma vez por dia; as outras execuções do dia aparecem sem artefato.
2. Baixe numa pasta FORA dos repositórios: `gh run download <run> -R johlll/praxis-crm-backups -D <pasta>`.
   Chegam `backup-out/` (banco) e `storage-out/` (arquivos), cada um com o `.age` e o `.sha256`.
3. Em cada pasta: `sha256sum --check <arquivo>.sha256` precisa dizer `OK`.

## 2. Criar o projeto novo

1. No Supabase, crie um projeto novo na **mesma região** (sa-east-1) e anote o ref e a senha do banco.
2. Espere ele ficar `ACTIVE_HEALTHY` (`supabase projects list`).
3. Descubra o pooler: teste `psql` em `aws-0-sa-east-1.pooler.supabase.com` e `aws-1-sa-east-1.pooler.supabase.com`
   (porta 5432, usuário `postgres.<ref-novo>`); use o que conectar.

## 3. Restaurar o banco

```bash
RESTORE_SUPABASE_DATABASE_URL='postgresql://postgres.<ref-novo>:<senha>@<pooler>:5432/postgres' \
RESTORE_SUPABASE_CONFIRM_REF=<ref-novo> \
PRAXIS_PRODUCTION_REF=<ref-perdido> \
  bash scripts/backup/restore-supabase.sh \
    --package <pasta>/backup-out/praxis-crm-backup-<UTC>.tar.gz.age \
    --identity <caminho>/praxis-backup-age-identity.txt
```

Sucesso = uma linha `restauracao_supabase_validada: tabelas=… linhas=… fks=… constraints=…`. Qualquer `ERRO:` para
tudo sem apagar nada; leia o código (por exemplo `destino_recusado:nao_vazio` = o projeto não está vazio).

**Se falhar no meio (aqui ou no passo 4):** cada arquivo entra numa transação própria, mas os arquivos anteriores já
ficaram gravados. **Não tente consertar esse projeto** nem rodar de novo por cima: os scripts recusam destino com
dados. Pause ou apague o projeto com falha (confira o nome e o ref antes), crie outro projeto novo e vazio e
recomece do passo 2. Nunca aponte o app para um projeto cuja restauração não terminou com as duas linhas de sucesso.

## 4. Restaurar os arquivos

1. Pegue a chave secreta do projeto novo: `supabase projects api-keys --project-ref <ref-novo> --reveal`
   (a do tipo `secret`). Não cole em lugar nenhum além do comando.
2. Rode:

```bash
RESTORE_SUPABASE_CONFIRM_REF=<ref-novo> \
PRAXIS_PRODUCTION_REF=<ref-perdido> \
RESTORE_SUPABASE_SECRET_KEY=<chave secreta do projeto novo> \
  bash scripts/backup/restore-storage-supabase.sh \
    --package <pasta>/storage-out/praxis-storage-backup-<UTC>.tar.gz.age \
    --identity <caminho>/praxis-backup-age-identity.txt
```

Sucesso = `storage_supabase_restauracao_validada: bucket=proposal-documents objetos=… bytes=…`. Antes de enviar o
primeiro arquivo o script exige que o bucket exista, seja privado e esteja vazio em todas as pastas; no fim, exige
exatamente as chaves do pacote (nenhuma a mais, nenhuma a menos) e confere o SHA-256 de cada arquivo.

## 5. Conferir permissões e uma conta conhecida

Se o projeto original ainda responder (sempre, no ensaio), compare as permissões efetivas dos dois: rode
`scripts/backup/check-acl-efetivo.sql` em cada um (`supabase db query --project-ref <ref> -f … --output-format json`,
só leitura) e compare as linhas ordenadas. Precisam ser **idênticas**: mesmos donos e o mesmo acesso para `anon`,
`authenticated`, `service_role` e `PUBLIC`.


Entre com uma conta de teste pela API de login do projeto novo (`/auth/v1/token?grant_type=password`, chave
`publishable`) e confira: as áreas e contatos aparecem; `leads`, `opportunities` e `activities` respondem
"permission denied" para leitura direta (é o esperado: o app lê por funções); sem login, nada aparece.

## 6. Ligar o app ao projeto novo

1. Na Vercel (Production), troque `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e
   `SUPABASE_SECRET_KEY` pelos do projeto novo.
2. No Supabase novo, configure a autenticação como no original: URL do site e URLs de retorno (o domínio de
   Production), provedores de login e o envio de e-mail.
3. Republique Production e entre no Praxis com uma conta real para conferir.
4. Os segredos que o app guarda cifrados no banco (Google Agenda, WhatsApp) dependem das chaves de cifra das
   variáveis da Vercel, que não mudam: continuam válidos.
5. Os agendadores (Inngest) e o webhook do WhatsApp apontam para o app, não para o banco: não mudam.
6. Atualize os secrets do repositório privado de backups para o projeto novo: `BACKUP_DATABASE_URL` (Session
   pooler do projeto novo) e, com uma chave S3 nova e dedicada criada no painel do projeto novo,
   `BACKUP_STORAGE_S3_ENDPOINT`, `BACKUP_STORAGE_S3_REGION`, `BACKUP_STORAGE_S3_ACCESS_KEY_ID` e
   `BACKUP_STORAGE_S3_SECRET_ACCESS_KEY`. Quem cadastra é o João, pelo prompt oculto do `gh secret set`.
7. Dispare o backup à mão e confirme que a execução ficou verde e anexou os **dois** pacotes. Restaure esse pacote
   localmente (`restore-db.sh` e `restore-storage.sh`): as contagens precisam bater com o projeto novo. Só então o
   backup conta como protegendo o projeto novo.

## Ensaio periódico (todo mês)

Repita os passos 1 a 5 num projeto descartável, incluindo a comparação de permissões com Production, e apague o
projeto no fim (confira o nome e o ref antes). Registre a data e as duas linhas de sucesso em
`docs/decisoes/b6c-backup-restauracao.md`. No plano Free só cabem dois projetos ativos: se não houver vaga, pause o
projeto de teste durante o ensaio. Apague também todo arquivo decifrado; os pacotes cifrados podem ficar.
