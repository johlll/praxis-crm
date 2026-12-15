# WhatsApp: lista de permitidos do envio real

Decisão do João em 15/12/2026: o número oficial do escritório será ligado ao Praxis com **leitura e análise de
todas as conversas** (para validar a mudança de estado com casos reais). O **envio** pelo Praxis fica restrito
a uma lista de números liberados, a princípio só o número do João. A Vitória continua atendendo normalmente
(o Praxis recebe as mensagens por um endpoint próprio de webhook na YCloud, que permite até 20 endpoints
por conta; nada na Vitória muda).

## Regra

- Fechada por padrão. Sem configuração, **nenhum** envio real sai.
- `WHATSAPP_SEND_ALLOWLIST`: números E.164 separados por vírgula. Só eles recebem mensagens.
- Item inválido é ignorado e **nunca** alarga a lista (`*`, `all`, número parcial ou formatado não valem).
- Não existe opção de "liberar todos". Abrir o envio a qualquer destinatário será uma mudança de código
  própria, decidida pelo João depois dos testes.
- Vale só para provedores com rede (YCloud). O simulado não envia nada a ninguém.
- A leitura das mensagens que chegam não depende desta lista.

## Onde está

- `src/server/whatsapp/send-allowlist.ts`: leitura da configuração e decisão (sim/não, sem registrar número).
- `src/server/whatsapp/outbound.ts`: a barreira fica na orquestração, **antes** de ler a chave do canal e de
  qualquer chamada de rede. A tentativa fica registrada como recusada com o código `recipient_not_allowed`,
  e a equipe vê "Envio bloqueado: por enquanto o Praxis só envia mensagens para os números liberados para
  teste. Nada foi enviado."
- O adaptador da YCloud (`provider/ycloud-send.ts`) continua sem ler configuração (regra da B3.3); um teste
  estático garante que a orquestração é o único ponto do código que chama o envio do provedor.

## Provas

`tests/unit/b3-3-adaptador-ycloud-envio.test.ts`, bloco "lista de permitidos do envio real":

- sem configuração: recusada sem chave e sem rede;
- número fora da lista (texto e template): recusado sem rede;
- número na lista (com espaços e itens inválidos ao redor): envia uma vez;
- itens parecidos ou curingas não liberam;
- variáveis de abertura (`WHATSAPP_SEND_OPEN` e afins) não alargam a lista;
- a recusa não expõe o número;
- estático: barreira antes da chave e da chamada; nenhum outro chamador.

Prova contrária: com a barreira desligada, 4 desses testes falham.

## O que esta lista NÃO resolve (revisão de 15/12)

- O envio YCloud em Production continua fechado pelo portão do banco (`whatsapp_enable_channel_send`); esta
  lista é uma barreira a mais, não uma liberação.
- A lista não confirma que a Vitória pausou naquela conversa. Enviar pelo número oficial, mesmo só ao João,
  exige uma decisão própria sobre a passagem entre Vitória e Praxis.
