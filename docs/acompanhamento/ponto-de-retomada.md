# Praxis — ponto de retomada

Atualizado em 01/12/2026 (horário de Brasília), na branch `feat/conversas-extrator` (#366: uma chamada ao modelo por
lote, resultado guardado só com campos do CRM e evidência possível antes da chamada).

Registro de onde cada frente parou. **Não é consulta em tempo real**: antes de qualquer ação externa, reconferir a
`main`, os HEADs das PRs, o histórico de migrations do banco hospedado e as travas. Ao retomar uma frente pausada,
continuar deste ponto; não reiniciar nem apagar o trabalho anterior. Não dizer que algo foi ativado, testado com
provedor real ou publicado quando só foi implementado, simulado ou relatado.

Este repositório é público: aqui não entram credenciais, dados de clientes nem caminhos de máquinas pessoais.

## Frentes

| Frente | Situação |
| --- | --- |
| Tráfego Pago — parte visual | **publicada em Production** (#367), com dados fictícios |
| Tráfego Pago — integrações Meta Ads e Google Ads | **não existem** |
| Financeiro e Central de Integrações | **publicados em Production** (#368): o Financeiro como demonstração; a central só informa a situação |
| Visão geral — período personalizado | **publicado em Production** (#369), com a migration aplicada no hospedado |
| Visão geral — menus de Responsável e Área jurídica | **publicado em Production** (#370) |
| Assistente (primeira versão) | **publicado em Production** (#371), com a migration aplicada no hospedado; interpretação **simulada** |
| IA / extrator (#366) | **PAUSADA**; PR aberta, sem merge, sincronizada com a `main` e migrations renumeradas |
| Validação real do WhatsApp (YCloud) | **PAUSADA** |

Prazo de entrega informado: 05/12/2026. Ajustes cosméticos e melhorias não bloqueantes vão para a lista posterior.
Segurança, isolamento, integridade e envio indevido continuam sendo condições antes de ativar recursos.

## Projeto

- App publicado: https://praxis-crm-eight.vercel.app
- Supabase hospedado: `rgoeppjwnltcbeqipovh`. No estado conhecido, Preview e Production usam esse mesmo banco.
- Escritório demonstrativo: `d10a0000-0000-4000-8000-000000000001` (`is_demo = true`). O nome do escritório não
  basta para autorizar escrita: conferir UUID, projeto e escopo.
- `main`: `12200306ee5ba0b4882fd958f5431833b722f44c` (merge da #371).

## Publicado

| PR | O que é | HEAD aprovado → merge | Migration (aplicada) | Histórico |
| --- | --- | --- | --- | --- |
| #364 | documentos por caso | `6c1d08e` → `32b19c1` | `20261123120000` | 124 |
| #358 | horário de origem das mensagens | `b6caca2` → `17af640` | `20261124120000` | 125 |
| #365 | aplicador de status | `d6a9993` → `f2e51aa` | `20261125120000` | 126 |
| #367 | Tráfego Pago (visual, dados fictícios) | `61689ff` → `5c29fdb` | nenhuma | sem mudança |
| #368 | Financeiro (demonstração) e Central de Integrações | `d25b943` → `153286c` | nenhuma | sem mudança |
| #369 | Visão geral: período personalizado | `fbc6bcc` → `39bcf92` | `20261127120000` | 127 |
| #370 | Visão geral: menus de Responsável e Área jurídica | `de8e83f` → `09848a8` | nenhuma | sem mudança |
| #371 | Assistente (interpretação simulada) | `13ce456` → `1220030` | `20261128120000` | 128 |

- **Documentos**: recebimento FECHADO nas duas travas (`CASE_DOCUMENTS_UPLOAD_ENABLED` ausente e portão do banco
  falso). Não liberar upload real antes de: backup ativo com recuperação testada; limpeza que não dependa do uso do
  app; solução comprovada para envio que termine depois da validade do token; conferência dos prazos efetivos do
  Storage (a folga de uma hora sozinha não é garantia). Não criar arquivo sintético no hospedado sem nova
  autorização.
- **Horário de origem**: chegada ao CRM não é o horário de origem. Nenhum preenchimento presumido; as 18 mensagens
  antigas seguem sem horário de origem. No CI da `main` houve uma falha ao buscar fonte do Google no Build; a única
  reexecução passou.
- **Aplicador**: `status_track_automation_gate` FECHADO; nenhuma decisão ou evento automático registrado no
  hospedado. Não há geração nem execução automática em operação. Atendimento, andamento do serviço e etapa
  comercial são trilhas diferentes; ganho, perda, etapa comercial, conclusão de etapa e de serviço seguem manuais.

## Tráfego Pago

- **Publicado** em 26/11 (#367): CI da `main` verde na primeira tentativa (run `45802886535`) e verificação de
  Production só com leitura.
- Só a parte visual, com dados fictícios no escritório demonstrativo. **Não há** integração, OAuth, token, conta,
  sincronização ou tabela. Antes de dado real, ver a lista em `docs/decisoes/trafego-pago.md` (inclui quem pode ver
  investimento e a regra de lead qualificado e de contrato).

## Financeiro e Central de Integrações (publicados)

- **Publicado** em 26/11 (#368, merge `153286c`, HEAD aprovado `d25b943`): CI da `main` verde na primeira tentativa
  (run `45837370543`) e verificação de Production só com leitura (87/87), incluindo advogado, atendimento e
  visualizador sem acesso ao Financeiro. Dos papéis com acesso, só o proprietário foi usado em Production.
- O Financeiro está publicado como **demonstração**, não como registro financeiro. A central **não criou** as
  integrações futuras.

Decisões: `docs/decisoes/financeiro.md` e `docs/decisoes/central-integracoes.md`. Sem migration, escrita no banco,
variável, credencial ou configuração externa.

**Implementado**
- `/financeiro` (proprietário, administrador e gestor, conferido no servidor): seletor de mês, quatro cartões,
  fluxo de caixa diário, rosca de honorários a receber, lançamentos com busca e ordenação.
- `/integracoes`: seis cartões com categoria e estado comprovável, só leitura; leva à configuração já existente do
  Google Agenda, que não mudou.

**Continua demonstrativo**
- Todo o Financeiro: lançamentos fictícios só no escritório demonstrativo; "Novo lançamento" é **simulação** em
  memória, que some ao recarregar. Nos demais escritórios, "Ainda não há lançamentos neste módulo".
- Os lançamentos fictícios são **estáveis por mês**: a data atual só corta o realizado, classifica vencimentos e
  define a comparação; não muda datas, valores nem identificadores.
- **Não é um Financeiro completo.**

**Falta implementar ou ativar** (cada item com ordem própria)
- Financeiro real: modelo de dados, permissões de escrita, parcelas e recebimento parcial, conciliação, cobrança,
  documentos fiscais, importação e retenção.
- Meta Ads, Google Ads e assinatura digital: não existem (assinatura sem fornecedor definido; o ícone segue a
  referência visual e não indica contratação).
- Google Agenda em Production: ativação pendente. WhatsApp real: validação pausada.
- **As integrações não estão prontas**: a central só informa a situação.

## Visão geral — período personalizado (publicado)

- **Publicado** em 26/11 (#369, merge `39bcf92`, HEAD aprovado `fbc6bcc`). A migration
  `20261127120000_dashboard_periodo_personalizado.sql` foi aplicada no hospedado, inteira e numa única transação,
  **antes** do merge; histórico 127. Os atalhos de 7, 30 e 90 dias foram conferidos na versão antiga já com a
  migration, sem diferença.
- CI da `main` verde na primeira tentativa (run `45895358322`). Verificação no navegador em Preview e em Production,
  no computador e no celular emulado: 88/88 em cada, só como proprietário.
- O escritório demonstrativo não tem registros depois de 17/11: períodos mais recentes aparecem zerados.
- Definições: `docs/decisoes/a10-dashboard.md`, seção "Período". Não foi iniciado o Financeiro real.

## Visão geral — menus dos filtros (publicado)

- **Publicado** em 26/11 (#370, merge `09848a8`, HEAD aprovado `de8e83f`), depois da revisão visual aprovada.
  CI do HEAD e da `main` verdes na primeira tentativa; verificação em Production 76/76, só como proprietário.
- Escolher uma opção continua aplicando na hora; "Aplicar" foi mantido. Sem migration.
- Definições: `docs/decisoes/a10-dashboard.md`, seção "Filtros de Responsável e Área jurídica".

## Assistente — primeira versão (publicado)

Frente independente do extrator de Conversas (#366). Definições: `docs/decisoes/assistente.md`.

- **Publicado** em 28/11 (#371, merge `1220030`, HEAD aprovado `13ce456`, árvore idêntica), depois da revisão
  visual aprovada. A migration `20261128120000_assistente_cadastro.sql` foi aplicada no hospedado **uma vez**,
  inteira, **antes** do merge; histórico 128. Depois da aplicação: nenhuma execução anônima, tabela
  `public.assistant_requests` com RLS e sem policy, **0 confirmações gravadas**.
- CI do HEAD (run `46156383589`) e da `main` (run `46169412445`) verdes na primeira tentativa. Production
  `dpl_EuA5u2NWb9k2C1KDgfNZE8UiCmeS`.
- Verificação sem gravar em Preview e em Production (52/52 em cada), só como proprietário do escritório
  demonstrativo, no computador e no celular emulado; todos os cartões foram cancelados na tela. A gravação real
  (confirmar o cartão) **não foi feita no hospedado**: o primeiro cadastro real será também a primeira gravação do
  Assistente em Production. A gravação foi validada só no ambiente local, com dados fictícios.

**Publicado**
- Item Assistente no menu e chat em `/assistente`, com duas sugestões iniciais.
- Diagnóstico "O que precisa da minha atenção hoje?" com `list_activities` e `get_dashboard`, por papel e no fuso
  do escritório; consulta que falha aparece como indisponível.
- Cadastro por conversa pelo fluxo oficial (contato + lead), com pergunta só do que falta, aviso de possível
  duplicidade, cartão para corrigir, cancelar ou confirmar, e uma gravação só por confirmação.
- Migration **nova** `20261128120000_assistente_cadastro.sql`: `assistant_find_contact_matches` (leitura, sem
  contagem de leads), `assistant_find_registration` (leitura do resultado já gravado), `assistant_register_client`
  e a tabela trancada `public.assistant_requests`. Não altera tabela, dado nem migration anterior.
- Correções da 1ª revisão (26/11): cartão ligado à pessoa e ao escritório que o abriram (troca de escritório,
  mesmo em outra aba, encerra o cartão sem gravar); resposta perdida recupera o mesmo cadastro antes de conferir
  duplicidade; resultado incerto dito como incerto; contagem de leads retirada da busca de duplicidade.

**Simulado**: só a interpretação do texto (regras fixas, sem provedor de IA). Consultas e cadastro foram validados
pelos caminhos reais do CRM, no banco local com dados fictícios.

**Falta** (cada item com ordem própria)
- Provedor de IA real, com custo, dados enviados e retenção definidos antes.

## IA — PAUSADA na #366

- PR: https://github.com/johlll/praxis-crm/pull/366 · branch `feat/conversas-extrator`
- Em 30/11 a `main` `1220030` (merge da #371) foi integrada na branch por merge, sem reescrever o histórico; o
  HEAD atual e o CI dele estão na própria PR. Depois de qualquer novo merge na `main`, reconferir base, conflitos
  e CI.
- **Não mesclada.** Migrations **não aplicadas** no hospedado, renumeradas em 30/11 para depois da última
  publicada (`20261128120000`), na mesma ordem: `20261130120000_conversas_aplicador_alvo_estavel.sql` e
  `20261130130000_conversas_extrator_contexto.sql` (antes `20261126120000` e `20261126130000`). O teste de banco do
  extrator passou a `65_conversas_extrator_contexto`. Em 01/12 entrou a terceira, `20261201120000_conversas_extrator_lote.sql`
  (reserva do lote; pgTAP `66_conversas_extrator_lote` e `scripts/extrator-lote-concurrency-check.sh`), também não
  aplicada. Não modificar migrations já publicadas; se outra migration
  for publicada antes destas, renumerar de novo.
- Entrega: correção do alvo do aplicador (o caso podia mudar enquanto ele esperava a trava; reproduzido por dois
  caminhos reais locais e coberto por regressão); leitura de contexto restrita; instruções e esquema estritos;
  quatro camadas desligadas (`STATUS_EXTRACTOR_ENABLED`, portão do banco, modelo não configurado,
  `STATUS_EXTRACTOR_APPLY_ENABLED`). Só respostas SIMULADAS; nenhum provedor implementado ou chamado. Em 01/12: o
  conteúdo enviado ao modelo é montado no CRM (minimizado, identificadores diretos mascarados, referências
  temporárias, anexos fora), o modo de observação explica cada escolha ou recusa, e o job interno está **proposto e
  testado, mas não registrado em nenhuma rota e sem publicador**. Ainda em 01/12, antes de conectar um provedor:
  **uma chamada ao modelo por lote** (reserva no banco antes da chamada), **resultado guardado pelo Inngest só com
  campos controlados pelo CRM** e **conferência de evidência possível** antes da chamada (ver "Três pontos fechados
  antes do provedor"). **A correção do alvo ainda não está no hospedado.**

### Pendências da revisão, antes de conectar um modelo

1. **Corrigido na #366 em 30/11, aprovado na revisão (commit `c486ad7`)**: a chave determinística usa exatamente os
   campos do fingerprint do aplicador, na mesma ordem, e inclui o caso (`opportunity_id`) nas propostas de
   andamento; atendimento fica no escopo da conversa, sem caso (`-`). Testes: mesma proposta → mesma chave; casos
   diferentes → chaves diferentes; campos, ordem e ausência conferidos contra o fingerprint da migration vigente.
2. **Corrigido na #366 em 30/11, aprovado na revisão (commit `c486ad7`)**: o banco devolve `text_truncated` por
   mensagem (exatamente 1.500 caracteres não é corte), o prompt (`extrator-v2`) recebe o sinal e proíbe citá-lo, e
   o validador recusa evidência cortada (`evidence_truncated`) mesmo classificada como fato. Testado com uma
   negação depois do corte.
3. **Tratado na #366 em 01/12** (falta revisão): o CRM monta o conteúdo enviado ao modelo — só mensagens recentes
   necessárias (citáveis entre as últimas 20, mais até 3 anteriores), autor genérico, tipo de conteúdo, sinal de
   corte, estado atual e etapas relevantes; texto só de mensagem de texto, com links, e-mails, processo, CNPJ, CPF,
   telefone, datas e sequências longas de dígitos mascarados; anexos, legendas, URLs de mídia e histórico integral
   fora; mensagens e etapas citadas por referências temporárias (`m1`, `e1`), resolvidas no CRM. Testado que
   "enviei" em texto e um arquivo recebido de fato chegam diferentes ao modelo e só o arquivo sustenta
   `documentos_recebidos`. Registrado que **mascarar identificadores não torna a conversa anônima**: continua
   sendo dado pessoal.
4. **Proposto na #366 em 01/12** (falta revisão; ativação é etapa separada): job interno
   `conversas-status-extractor` disparado por `praxis/conversas.status-extraction.requested` (só ids), agrupando por
   conversa com 20 s configuráveis, sempre em observação e sem texto em log ou retorno. Validado no servidor local
   do Inngest com dados fictícios: três mensagens próximas → uma execução; outra conversa independente; a
   reentrega gerou nova execução (a deduplicação por id não vale com agrupamento, e o servidor local não aplicou a
   idempotência declarada), com resultado idêntico e nada gravado. Piloto hospedado: portão de leitura próprio,
   separado do portão do aplicador (só documentado; o portão continua fechado).
5. **Corrigido na #366 em 30/11** (falta revisão): depois da validação individual, as propostas válidas são
   agrupadas pelo alvo efetivo da trilha e pela versão (atendimento → conversa; andamento e roteiro → caso, num
   grupo só, porque compartilham a versão no aplicador). Mesma mudança → um encaminhamento, escolhido sem depender
   da ordem da resposta (mensagem mais recente, depois a menor lista de evidências). Mudanças diferentes → o grupo
   inteiro é descartado (`conflicting_proposals`) e o CRM fica como está; outra trilha segue. A mesma seleção vale
   na simulação e antes da aplicação.

### Três pontos fechados antes do provedor (01/12, falta revisão)

1. **Uma chamada por lote.** Lote = conversa + a mensagem mais recente que pode servir de evidência. O extrator
   reserva o lote no banco (`claim_status_extraction_batch`, trava por conversa) antes de chamar; sem reserva, sem
   chamada. Dois jobs concorrentes, reentrega de mensagem já absorvida ou lote mais antigo → não chamam; mensagem nova
   que pode servir de evidência → nova análise. Falha ao reservar → nada é chamado; falha comprovadamente antes do
   processamento pelo provedor → lote liberado e nova tentativa do Inngest com código fixo; resultado incerto depois
   da chamada (tempo esgotado, rede) → o mesmo lote **não** é chamado de novo. Tabela `status_extractor_batches` só
   com ids e códigos, sem acesso direto, fora da exportação do titular (prazo de guarda a decidir).
2. **Resultado guardado.** O que o passo devolve (e o Inngest guarda) passa por um esquema estrito: status só do
   catálogo, referências conferidas, ids e códigos. Testado com um trecho fictício de conversa em `to_status`: a
   proposta é recusada, o trecho fica fora, a proposta válida da outra trilha segue.
3. **Evidência possível.** Sem nenhuma mensagem que o validador aceitaria como evidência numa trilha disponível, zero
   chamadas (lote só de mensagens cortadas não chama); documento recebido com `text: null` continua valendo. A
   conferência coincide com o validador em todas as 41.280 combinações testadas.

Medido com o Inngest local, dois jobs concorrentes e a reserva real no Postgres local: 14 execuções, **3 chamadas ao
modelo** (1 por lote: A, B e a mensagem nova de A); a reentrega gerou 4 execuções e **nenhuma** chamada; o lote só de
mensagens cortadas, nenhuma. Sem a reserva, o mesmo roteiro faria 14 chamadas.

CI do commit `86269c9`: https://github.com/johlll/praxis-crm/actions/runs/46652245197 — verde na 2ª tentativa (a
1ª caiu ao baixar o `age` do GitHub, erro de rede 55, depois de unitários, pgTAP e as duas concorrências passarem;
reexecutada só a parte que falhou). PR #366 aberta para revisão; job sem rota e sem publicador.

### Autorização registrada para quando a frente for retomada (NÃO é ordem para executar agora)

- OpenAI, mesma conta/organização da Vitória, modelo de avaliação inicial `gpt-6-luna`, **até US$ 2 no total**, só
  com dados **fictícios**, sem renovação automática.
- Credencial própria do extrator, de preferência em projeto separado. Não copiar a chave da Vitória nem alterar o
  projeto, a cobrança, a configuração ou o funcionamento dela.
- **Não** autoriza: dados reais de clientes no modelo, mudança automática em Production, número oficial do
  WhatsApp ou upload de documentos.
- O teto de US$ 10 por mês foi só sugestão: **não** foi aprovado como gasto recorrente. A assinatura do ChatGPT
  não paga a API.

### Como retomar, quando houver ordem

1. Reconferir #366, `main`, histórico de migrations e travas.
2. Revisar as pendências 3, 4 e 5 e os três pontos de 01/12 (lote, resultado guardado, evidência possível); todos
   com regressão.
3. Adaptador para `gpt-6-luna` (conforme disponibilidade na conta): credencial exclusiva, resposta estruturada,
   sem ferramentas ou navegação, com limites de entrada, saída, tempo e custo.
4. Testar com conversas fictícias e aplicação desligada, dentro dos US$ 2.
5. Ativar o job proposto (etapa separada, com ordem): app, publicador depois da gravação da mensagem, variável
   própria e consumo do plano do Inngest (inclusive as execuções que param na reserva do lote).
6. Piloto hospedado em observação: migration do portão de leitura separado do aplicador, com autorização.
7. Guardar só metadados mínimos de custo e resultado; não registrar conversas em log. `store: false` não é
   retenção zero. Conferir contrato, retenção, região e aprovação do responsável antes de dados reais.
8. Só então discutir publicação, teste real e ativação limitada. Migrations no hospedado, merge, variáveis e
   abertura de portões continuam exigindo ordem explícita.

## WhatsApp / YCloud — PAUSADA

- Depende de conta isolada e número de teste. Não conectar o número oficial do escritório por inferência.
- Testes anteriores do chatbot **não** comprovam o caminho novo do CRM e do extrator. Não refazer o bot.
- A Vitória não foi modificada: atendimento, chaves e integrações preservados.
- Falta comprovar com eventos reais: classificação cliente/escritório; tipo de arquivo; significado e estabilidade
  de `sendTime`; entrega, reentrega e duplicatas; convivência com o WhatsApp Business App; ausência de resposta
  dupla; transferência ou pausa para atendimento humano.
- Testar primeiro com conta e número isolados, lista autorizada, observação e critérios de parada. Não enviar a
  clientes reais.
- Antes de alterar, reler `docs/decisoes/b3-whatsapp-real.md` e relacionados.

## Outras frentes abertas

- Google Agenda: teste controlado em Preview feito; ativação em Production pendente. Conectar o Google não
  substitui a Agenda do Praxis.
- Documentos reais: bloqueados pelas condições acima.
- Fechamento geral: validação integrada, separação de ambientes antes de dados reais, entrega e aceite, pendências
  de formulário e site. CI verde sozinho não é produto operacional.
- Backups, retratos de publicação e capturas ficam em pastas locais, fora do repositório; para revisão externa,
  precisam ser anexados.
