# WhatsApp em modo de observação

Estado (28/12/2026): **implementado no código, NÃO aplicado no banco hospedado e nenhum canal em observação.**
Migration `20261228120000_whatsapp_modo_observacao.sql`. Ligar o número oficial continua exigindo aprovação
específica.

## Por que existe

A decisão de 15/12/2026 é: **ler e analisar todas as conversas** do número oficial do escritório (para a análise
mudar os estados dos casos), mas **enviar só para o número de teste** do João (lista de permitidos, PR #374). Ler o
número oficial não pode, por si só, criar contatos, leads, oportunidades ou atividades, nem vincular conversas a
casos por coincidência de telefone: quem decide isso depois é a análise (proposta) e o aplicador (com o portão
próprio dele).

O modo de observação é essa leitura sem efeito comercial, garantida no banco.

## O que o modo faz

`whatsapp_channels.ingest_mode`: `full` (padrão, comportamento de sempre) ou `observation`.

1. **Filtro de número, nos dois modos.** Antes de cifrar, a aplicação lê só a conta (WABA) e o número do escritório
   do evento (`inspectRouting` do adaptador, no lugar fixo de cada tipo) e compara com a routing key do canal.
   Evento de **outro número**, ou evento da conta de **outra WABA**, não é guardado: só soma um contador
   (`whatsapp_webhook_discards`, motivo `other_number`) e o webhook responde 200. É a mesma comparação que o
   consumidor já fazia (`routing_mismatch`), agora antes de guardar. Todo tipo que carrega mensagem — inclusive
   grupo, histórico, mensagem de sistema e status de outro produto — **exige** conta e número válidos, em qualquer
   modo: a assinatura prova que veio da YCloud, mas não o destino. Sem eles, nada é guardado: contador
   `routing_unverified` e 200 (a YCloud reenvia até 7 vezes quando a resposta não é 2xx).
   **Lista fechada**: só são guardados os tipos que o adaptador declara, cada um com o destino exigido — mensagem
   recebida (`to`), eco e mensagem criada no aparelho (`from`), status (`from`), histórico com mensagem, eventos da
   conta (WABA) e do número (número + WABA). Qualquer outro tipo — grupo no formato próprio
   (`whatsapp.group.inbound_message.received`), eco de agente (`whatsapp.echo_message.created`), modelos, chamadas,
   contatos, desconhecidos — não é guardado em nenhum modo: contador `type_not_allowed` e 200. Isso troca a regra
   da B3.2b, que guardava tipo desconhecido com envelope válido.
2. **Escopo da observação, no banco.** Em `observation`, `whatsapp_inbox_store` aceita só eventos de conversa —
   mensagem recebida de texto ou mídia fora de grupo, eco do aparelho, mensagem criada no aparelho e status do
   WhatsApp — e só quando a aplicação os marca como de conversa (`p_conversation_event = true`). Mensagem de
   **sistema** (troca de número do cliente) não é de conversa. Conta, número, histórico, grupo, modelo, tipo
   desconhecido ou chamada sem a marcação: descartado sem guardar nada, contador `out_of_scope`.
3. **Efeitos sem nada comercial.** Em observação, os efeitos de mensagem recebida e de eco criam só a identidade
   técnica do remetente, a conversa e a mensagem. Não procuram, não vinculam e não criam contato, telefone,
   identificador, lead, oportunidade ou atividade; conversa nova fica **sem vínculo e sem revisão pendente**.
   Conversa **já vinculada** antes mantém os vínculos. A **troca de número** (efeito de mudança de identidade) em
   observação não muda telefone, vínculo nem revisão: a entrada é concluída com `observation_skipped`.
4. **Vale o mais restritivo.** Cada entrada da inbox guarda o modo de quando chegou. O efeito aplica observação se a
   entrada OU o canal (agora) estiverem em observação: evento guardado no completo e processado depois da troca, e
   evento guardado em observação e processado depois da volta, ficam ambos sem efeito comercial.
5. **Envio desligado.** A troca para `observation` desliga o envio na mesma transação; a regra da tabela
   (`whatsapp_channels_observation_no_send`) impede envio ligado em observação; `whatsapp_enable_channel_send`
   recusa com `observation_mode`; a reserva é recusada (`send_disabled`) e uma reserva feita **antes** da troca é
   rejeitada no início do envio (`send_disabled`, mensagem falha, nada chega ao provedor). Voltar para `full` **não**
   religa o envio.

## Quem troca

`whatsapp_set_channel_ingest_mode` (só `service_role`; ator owner/admin do workspace, como o resto da gestão do
canal), auditado em `whatsapp.channel.ingest_mode_changed` com ambiente, provedor, de, para e se o envio foi
desligado — sem conteúdo. Na aplicação: `adminSetWhatsAppChannelIngestMode`. Repetir o mesmo modo não muda nada nem
audita.

## O que o contador guarda

Só canal, workspace, ambiente, provedor, dia (UTC), motivo, quantidade e o último horário. Nenhum id de evento,
telefone, texto ou corpo. RLS forçada; ninguém além do banco escreve; ninguém do app lê.

## Provas

- pgTAP `69_whatsapp_modo_observacao` (84 verificações): estrutura e permissões; troca (papéis, modo inválido,
  ambiente, auditoria, repetição); envio (não liga, não reserva, reserva anterior rejeitada); gravação (conversa
  guardada com o modo, grupo/sem marcação/conta/histórico descartados sem linha, contador, reentrega duplicada e em
  conflito, canal completo sem filtro); descarte por outro número; efeitos sem nada comercial (remetente novo,
  telefone de contato existente, eco); vínculo existente preservado; troca com evento pendente nos dois sentidos;
  volta ao completo; troca de número guardada no completo ou em observação e processada em observação, com a conversa
  vinculada intacta (telefone, vínculos, revisão) e nenhuma identidade nova; descartes `routing_unverified` e
  `type_not_allowed`. Provas
  reversas: sem as guardas dos efeitos de mensagem, 13 verificações falham; sem a guarda da troca de número, 5.
- Vitest `whatsapp-modo-observacao` (29) e a seção 7 de `b3-2c-rota-webhook` (pela rota, com eventos fictícios
  assinados do simulador e da YCloud: outro número, roteamento incompleto, grupo no formato próprio e eco de agente →
  200, zero gravação, zero evento interno; descarte do banco → 200, zero evento; o próprio número como controle): roteamento do YCloud por tipo e do simulador; descarte de outro número
  (mensagem, eco, status, conta de outra WABA, simulador) sem nenhum conteúdo enviado ao banco; marcação de
  conversa; resposta `discarded` do banco; falhas fechadas; troca de modo pela aplicação.
- Suítes existentes ajustadas só no necessário (assinatura nova da gravação, modo na linha segura do canal).

## O que NÃO faz

- Não liga nenhum canal nem muda o modo de nenhum canal existente (todos ficam `full`).
- Não separa ainda a leitura da IA do aplicador (#366): é o próximo passo, provando que o extrator propõe com o
  aplicador fechado.
- Não decide retenção nem o uso de conversas reais pela IA: decisões do João.
