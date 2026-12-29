# Central de Integrações

Página `/integracoes`: seis ferramentas, o que o Praxis faz hoje com cada uma e o estado que dá para **comprovar**.
**Nada é conectado, ativado ou sincronizado por ela.** A configuração do Google Agenda continua em
`/configuracoes/integracoes`, com a mesma rota, parâmetros, retornos de autorização e controles.

## Acesso

Todo membro vê a central. Estado e ações seguem o papel da sessão; nenhuma permissão existente mudou.

## Leituras

Só três, com a sessão da pessoa:

1. `list_calendar_connections` (RPC existente, sem token; já devolve a própria conexão e, para proprietário e
   administrador, as do escritório) — só quando há provedor configurado e o papel pode conectar;
2. `get_calendar_sync_overview` (migration `20261209120000`), nas mesmas condições: só **datas e contagens** da
   sincronização da própria conexão — última leitura completa Google → CRM concluída, se a última tentativa falhou
   depois dela, quantos compromissos precisam de atenção e, para proprietário e administrador, quantas **outras**
   conexões estão com falha. Sem e-mail, título ou texto de erro. Mesmo ambiente autenticado da lista;
3. canais do **simulador** de WhatsApp, pela RLS.

A central não chama Google nem Meta, não renova autorização, não lista agendas, não sincroniza, não cria evento,
não usa chave de serviço e não lê credencial. Falha de leitura vira **erro no cartão** com "Tentar novamente" —
nunca "não conectado" — e o outro cartão continua. No log entram só o cartão e o tipo do erro.

## Estados

| Cartão | O que pode dizer | Ação |
| --- | --- | --- |
| WhatsApp | "Canal real não validado" + quantos canais **fictícios** ativos; testes reais pausados | Ver detalhes (Conversas; simulador para quem tem `conversation.simulate`) |
| Google Agenda | configuração pendente (ambiente sem integração, ou falta escolher a agenda) · conexão exige ação (autorizar de novo) · falha na sincronização · sua conta: conectada / não conectada · sem acesso para conectar · erro de consulta | Abrir configuração, Configurar ou Gerenciar, só com `calendar.connect_own` |
| Meta Ads, Google Ads | "Ainda não disponível" | Ver detalhes (Tráfego Pago) |
| Assinatura Digital | "Funcionalidade futura", sem fornecedor | Ver detalhes |
| Automações | "Recurso interno do Praxis" | Abrir automações, só com `automation.view` |

- **WhatsApp:** a sessão só enxerga canais do simulador; canais reais só são alcançados com a chave de serviço, que
  a central não usa. Por isso ela não afirma que há conexão real **nem que não há**.
- **Google Agenda:** "conectada" é o último registro no Praxis, não uma consulta ao Google. Conexão **pessoal** é o
  estado do cartão; as das outras pessoas aparecem só para `calendar.manage`, em **contagens**, sem nome ou e-mail.
- **Google Agenda — três situações distintas:**
  - *Configuração pendente* (cinza ou amarelo): o ambiente não tem a integração, ou a pessoa conectou e ainda não
    escolheu a agenda.
  - *Conexão exige ação* (amarelo): o Google recusou a renovação; é preciso "Autorizar novamente". Prevalece sobre a
    sincronização.
  - *Falha na sincronização* (vermelho, sem o aviso de erro de consulta): a última tentativa falhou depois do último
    sucesso, ou há compromissos com envio ao Google falho, incerto ou pedindo atenção.
  - Owner/admin também vê "Equipe: N conexões com falha na sincronização", contadas pelo **mesmo critério** do
    cartão pessoal (falha de leitura ou de envio ao Google), só o número, sem nomes.
- **Última sincronização** só aparece quando há registro confiável: `calendar_sync_state.last_run_at`, gravado
  pelo Praxis apenas no fim de uma leitura completa bem-sucedida (o sucesso também apaga o erro anterior). Sem
  registro, o cartão diz "Ainda não há sincronização concluída registrada" e não inventa data.
- Se a situação da sincronização não puder ser lida (por exemplo, migration ainda não aplicada), o cartão mostra a
  conexão **sem verde** e avisa que não deu para consultar a sincronização; o resto do cartão continua.
- **Automações** não é a IA de atualização de status, que segue pausada.
- Sem menu "⋮" e sem botão "Conectar" que não faz nada. Categorias e contagens saem dos próprios cartões.

## Ícones

Arquivos locais em `public/logos/integracoes/`, usados só para identificar cada serviço; as marcas pertencem aos
seus donos e não indicam parceria.

| Arquivo | Origem |
| --- | --- |
| `whatsapp.svg`, `meta-ads.svg`, `google-ads.svg` | coleção pública `gilbarbara/logos` |
| `google-agenda.svg` | ícone de 2020 do Google Agenda (Wikimedia Commons), como na referência |
| `assinatura-d4sign.svg` | composição **como na referência** (marca inclinada roxa sobre o nome), com as letras do logotipo oficial. A marca atual da D4Sign é outra (branca, "by Zucchetti") |

Automações usa o ícone do próprio Praxis, o mesmo do menu.

**Atenção:** o ícone da Assinatura Digital segue a referência a pedido; **nenhum fornecedor foi escolhido ou
contratado**, e o cartão diz isso. Se o fornecedor for outro (ou para não sugerir um), basta trocar o arquivo.

## Pré-requisitos concretos das próximas PRs

Cada serviço tem PR própria. Nada abaixo foi contratado, criado ou pedido a terceiros.

**WhatsApp (YCloud)** — código pronto (B3, `b3-whatsapp-real.md` §28.15 a §28.19); falta só o lado de fora:
1. conta YCloud **isolada**, só para teste (nunca a da Vitória nem o número oficial do escritório);
2. um **número de teste** dedicado, registrado nessa conta; qualquer custo de número ou mensagem passa por
   aprovação específica;
3. chave de API dessa conta, cadastrada pelo painel próprio (nunca no chat);
4. Preview com `WHATSAPP_PROVIDER=ycloud`, cifra e chaves do ambiente, expurgo ligado
   (`WHATSAPP_INBOX_PURGE_ENABLED=true`, retenção de 7 dias) e uma execução do expurgo vista no Inngest;
5. endpoint do webhook criado na YCloud com `/api/webhooks/whatsapp/ycloud/<webhook_route_id>`, segredo gravado e
   só então o canal ativado (ordem do §28.17);
6. recalcular o consumo do Inngest antes de ligar o consumidor e o expurgo.

**Meta Ads** — integração **somente leitura** (`trafego-pago.md`, "Integração futura"):
1. aplicativo do tipo Business na Meta for Developers, do próprio escritório, com a permissão `ads_read`: o acesso
   padrão basta para a conta de anúncios do próprio escritório; acesso avançado, revisão do app e verificação do
   negócio só seriam necessários para contas de terceiros (conferido na documentação oficial em 9/12/2026);
2. a conta de anúncios e o Business Manager do escritório, com quem autoriza (proprietário/administrador);
3. decisões do contrato: frequência de leitura, fuso e moeda da conta, janela de atribuição e como ligar campanha
   a lead sem deduzir;
4. guarda de token cifrado por escritório, revogação e isolamento Preview × Production, como na agenda.

**Google Ads** — também **somente leitura**:
1. projeto Google Cloud com a API do Google Ads ativada (dá acesso de **Teste**, só contas de teste) e pedido de
   acesso **Explorer** na página da API no Console, para ler a conta real (o antigo *developer token* foi
   descontinuado em 9/9/2026; conferido na documentação oficial em 9/12/2026);
2. cliente OAuth com o escopo `https://www.googleapis.com/auth/adwords`;
3. o ID da conta de anúncios do escritório e, se houver, da conta de administrador;
4. as mesmas decisões de contrato e de guarda de token da Meta.

**Assinatura digital** — nenhum fornecedor escolhido:
1. escolher o fornecedor (o ícone atual não é escolha) e conferir o custo por envelope ou plano — contratação só
   com aprovação específica;
2. requisitos jurídicos: tipo de assinatura aceito pelo escritório (eletrônica simples, avançada ou ICP-Brasil) e
   validade para os documentos usados;
3. dados: onde o fornecedor guarda documentos e por quanto tempo, e o contrato de tratamento de dados;
4. conta de teste (sandbox) do fornecedor e o webhook de retorno de status.

## Falta para as integrações (fora desta etapa)

- Google Agenda: ativação em Production (B2), com configuração e conta do escritório.
- WhatsApp: validação real com conta e número isolados (B3), hoje pausada.
- Meta Ads e Google Ads: contrato de integração somente leitura (`trafego-pago.md`).
- Assinatura digital: escolher fornecedor, avaliar requisitos jurídicos e de dados, e então construir.
