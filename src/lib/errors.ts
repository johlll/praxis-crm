/**
 * Nenhum erro interno, de rede ou SQL cru chega à interface (checklist
 * §8). As funções RPC do banco levantam códigos curtos e simbólicos
 * (`insufficient_permission`, `invitation_expired`...) de propósito, para
 * serem mapeados aqui — o que não estiver mapeado cai num texto genérico,
 * nunca no texto original do erro.
 */
const KNOWN_ERROR_MESSAGES: Record<string, string> = {
  authentication_required: "Sua sessão expirou. Entre novamente.",
  workspace_creation_requires_authentication: "Sua sessão expirou. Entre novamente.",
  insufficient_permission: "Você não tem permissão para fazer isso.",
  // A11 — formulários próprios e atribuição.
  form_endpoint_not_found: "Formulário não encontrado.",
  link_version_conflict:
    "Alguém corrigiu esta atribuição enquanto você editava. Recarregue e tente de novo.",
  opportunity_other_contact:
    "Só é possível vincular a interação a uma oportunidade do mesmo contato.",
  opportunity_required: "Escolha a oportunidade para vincular.",
  opportunity_not_allowed_on_unassign:
    "Para desvincular, não escolha oportunidade.",
  touchpoint_not_found: "Interação não encontrada.",
  invalid_attribution_model: "Modelo de atribuição inválido.",
  invalid_email: "Informe um e-mail válido.",
  already_a_member: "Essa pessoa já é membro deste workspace.",
  invitation_not_found: "Convite não encontrado ou link inválido.",
  invitation_not_pending: "Este convite não está mais disponível.",
  invitation_expired: "Este convite expirou. Peça um novo.",
  invitation_email_mismatch:
    "Entre com o mesmo e-mail para o qual este convite foi enviado.",
  cannot_demote_last_owner:
    "Não é possível rebaixar o único proprietário do workspace.",
  cannot_remove_last_owner:
    "Não é possível remover o único proprietário do workspace.",
  membership_not_found: "Membro não encontrado.",
  // A3 — contatos, identidade e deduplicação.
  contact_not_found: "Contato não encontrado.",
  phone_not_found: "Telefone não encontrado.",
  email_not_found: "E-mail não encontrado.",
  cannot_merge_contact_with_itself: "Não é possível mesclar um contato com ele mesmo.",
  cross_workspace_merge_denied: "Não é possível mesclar contatos de workspaces diferentes.",
  contact_already_merged: "Um dos contatos já foi mesclado anteriormente.",
  no_sensitive_data: "Este contato não tem CPF/CNPJ cadastrado.",
  reason_required: "Informe o motivo da consulta para revelar este dado.",
  candidate_not_found: "Sugestão de duplicidade não encontrada.",
  candidate_not_pending: "Esta sugestão já foi decidida.",
  merge_not_found: "Mesclagem não encontrada.",
  merge_already_undone: "Esta mesclagem já foi desfeita.",
  // A4 — leads.
  lead_not_found: "Lead não encontrado.",
  assignee_not_a_member: "Essa pessoa não é membro ativo deste workspace.",
  invalid_value: "Valor inválido.",
  expected_version_required: "Não foi possível confirmar a versão do lead. Recarregue a página e tente de novo.",
  // A5 — pipeline e oportunidades.
  opportunity_not_found: "Oportunidade não encontrada.",
  pipeline_not_found: "Pipeline não encontrado.",
  pipeline_has_no_stages: "Este pipeline não tem nenhuma etapa configurada.",
  stage_not_found: "Etapa não encontrada.",
  stage_not_in_pipeline: "Esta etapa não pertence a este pipeline.",
  stage_unchanged: "A oportunidade já está nesta etapa.",
  stage_mismatch: "A etapa mudou desde que a página carregou. Recarregue e tente de novo.",
  stage_is_terminal: "Esta etapa é marcada como ganho/perda — use os botões \"Ganhou\"/\"Perdeu\" em vez de mover para ela.",
  stage_requirements_pending: "Preencha os requisitos pendentes antes de avançar.",
  win_requirements_pending: "Preencha os requisitos obrigatórios para ganhar antes de concluir.",
  stage_has_open_opportunities: "Mova as oportunidades abertas desta etapa antes de marcá-la como ganho/perda.",
  stage_cannot_be_won_and_lost: "Uma etapa não pode ser de ganho e de perda ao mesmo tempo.",
  stage_occupied: "Esta etapa tem oportunidades vinculadas e não pode ser excluída.",
  stage_set_mismatch: "A lista de etapas mudou. Recarregue a página e tente de novo.",
  requirement_not_found: "Requisito não encontrado.",
  opportunity_closed: "Esta oportunidade já foi encerrada (ganha ou perdida).",
  invalid_lost_reason: "Selecione um motivo de perda válido.",
  fee_model_required: "Selecione o modelo de honorários.",
  lost_reason_not_found: "Motivo de perda não encontrado.",
  // A6 — atividades e agenda interna. stage_not_found já existe acima
  // (A5) — a mesma regra de negócio (etapa inexistente) vale para
  // set_stage_auto_activity_rule()/delete_stage_auto_activity_rule().
  activity_not_found: "Atividade não encontrada.",
  due_date_required: "Informe a data.",
  activity_assignee_no_access: "Essa pessoa não tem acesso a este lead — só quem já acessa o lead pode ficar responsável pela atividade.",
  // A7 — conversas + simulador de WhatsApp.
  channel_not_found: "Canal de WhatsApp não encontrado.",
  channel_disabled: "Este canal de WhatsApp está desativado.",
  channel_phone_number_id_taken: "Já existe um canal com este identificador de número.",
  conversation_not_found: "Conversa não encontrada.",
  conversation_not_linked: "Vincule esta conversa a um contato antes de enviar uma mensagem.",
  message_not_found: "Mensagem não encontrada.",
  invalid_status_event: "Evento de status inválido.",
  consent_required: "Sem consentimento vigente para enviar mensagem por este canal — registre o consentimento do contato primeiro.",
  contact_required: "Selecione um contato para vincular a esta conversa.",
  lead_contact_mismatch: "Este lead não pertence ao contato selecionado.",
  lead_required_for_opportunity: "Selecione o lead antes de escolher a oportunidade.",
  opportunity_lead_mismatch: "Esta oportunidade não pertence ao lead selecionado.",
  purpose_required: "Informe a finalidade do consentimento.",
  purpose_code_required: "Selecione a finalidade técnica do consentimento.",
  consent_not_found: "Registro de consentimento não encontrado.",
  consent_already_revoked: "Este consentimento já foi revogado.",
  invalid_cursor: "Não foi possível continuar a paginação — recarregue a conversa e tente de novo.",
  // A8 — clientes e handoff.
  client_not_found: "Cliente não encontrado.",
  active_client_conflict:
    "Já existe um cliente ativo para este contato. Encerre ou suspenda o outro cadastro antes de reativar este.",
  client_merge_conflict_active_client:
    "Não é possível mesclar: os dois contatos têm cliente ativo. Encerre ou suspenda um deles antes de mesclar.",
  // B1 — geração de PDF e envio real de proposta.
  proposal_decided_no_new_document:
    "Esta proposta já foi decidida. Para uma revisão comercial, crie uma nova proposta.",
  document_not_ready: "O PDF ainda não terminou de ser gerado. Aguarde e tente novamente.",
  workspace_profile_incomplete:
    "Preencha a razão social do escritório em Configurações antes de enviar por e-mail.",
  recipient_email_not_found: "Esse e-mail não está cadastrado para este contato.",
  resend_not_configured: "Envio real por e-mail não está habilitado neste ambiente.",
  // B2 — Google Agenda.
  calendar_environment_mismatch:
    "Este registro está vinculado a uma agenda de outro ambiente e não pode ser alterado aqui.",
  environment_required: "Não foi possível identificar o ambiente. Tente novamente.",
  connection_not_found: "Conexão de agenda não encontrada.",
  connection_not_active: "A conexão com a agenda precisa ser reautorizada.",
  calendar_reauth_required:
    "A autorização do Google Agenda deixou de valer (foi revogada ou expirou). Abra Configurações → Integrações e use “Autorizar novamente”.",
  calendar_refresh_unavailable:
    "Não foi possível renovar o acesso ao Google Agenda agora. Tente de novo em instantes.",
  calendar_oauth_misconfigured:
    "A integração com o Google Agenda está com a configuração inválida neste ambiente. Avise o administrador do sistema; sua conexão não precisa ser refeita.",
  calendar_id_required: "Escolha uma agenda.",
  calendar_not_owned: "Só podem ser usadas agendas de que a sua conta Google é dona. Agendas compartilhadas por outras pessoas ainda não são aceitas.",
  calendar_not_selected: "Escolha a agenda da conexão antes de vincular compromissos.",
  activity_not_appointment: "Só compromissos com horário (reuniões) podem ser vinculados à agenda.",
  invites_require_confirmation: "Confirme explicitamente o envio dos convites antes de convidar alguém.",
  invalid_duration: "Informe uma duração entre 15 e 480 minutos.",
  not_linked: "Este compromisso ainda não está vinculado à agenda.",
  link_not_found: "Vínculo com a agenda não encontrado.",
  conflict_not_found: "Conflito de agenda não encontrado.",
  link_connection_mismatch:
    "Este compromisso foi criado na agenda de outra conexão. Use a conexão que o criou para alterá-lo.",
  calendar_link_mismatch: "Este compromisso está vinculado à conexão de outra pessoa e não pode ser alterado por esta.",
  calendar_access_lost:
    "Não foi possível acessar a agenda deste compromisso. Reautorize a conexão ou o acesso à agenda; o compromisso ficou marcado como pendente.",
  activity_version_conflict: "A atividade foi alterada por outra pessoa. Recarregue e tente de novo.",
  intent_not_found: "Operação de agenda não encontrada.",
  create_outcome_uncertain:
    "A inclusão anterior deste compromisso no Google Agenda ainda não foi confirmada. Use “Verificar inclusão” antes de adicionar de novo — o evento pode já existir.",
  calendar_selection_changed: "A agenda selecionada mudou durante a operação. Nada foi criado; tente de novo.",
  calendar_target_required: "Não foi possível registrar a agenda da operação. Nada foi criado; tente de novo.",
  calendar_target_mismatch: "A operação não corresponde à agenda deste compromisso. Nada foi alterado.",
  intent_target_unknown: "Esta inclusão não registrou a agenda usada; não é possível concluí-la.",
  intent_target_mismatch: "O evento encontrado não corresponde à inclusão registrada. Nada foi vinculado.",
  key_version_mismatch: "Não foi possível renovar a autorização desta conexão. Reconecte a agenda.",
  calendar_provider_not_configured: "A integração com o Google Agenda não está configurada neste ambiente.",
  // B3.1 — fundação do canal de WhatsApp.
  whatsapp_environment_required: "A integração de WhatsApp não está configurada neste ambiente.",
  whatsapp_not_configured: "A integração de WhatsApp não está configurada neste ambiente.",
  whatsapp_provider_unavailable: "O provedor de WhatsApp não está disponível neste ambiente.",
  channel_routing_key_taken: "Já existe um canal com este identificador de roteamento.",
  invalid_channel_state: "O canal não está num estado que permita esta operação.",
  invalid_channel_label: "Informe um nome para o canal (até 120 caracteres).",
  invalid_routing_key: "Informe o identificador de roteamento do canal (até 128 caracteres).",
  invalid_display_phone_number: "Informe o número exibido do canal.",
  invalid_channel_data: "Os dados do canal não são válidos.",
  invalid_credential: "Não foi possível guardar a credencial do canal.",
  credential_purpose_not_allowed: "Este tipo de credencial não é aceito para este canal.",
  channel_environment_mismatch: "Este canal pertence a outro ambiente e não pode ser usado aqui.",
  // B3.3 — saída humana pelo CRM.
  channel_not_active: "O canal de WhatsApp está pausado ou desativado — reative-o antes de enviar.",
  send_disabled: "O envio está desligado neste canal. Peça a um administrador para ligá-lo.",
  recipient_unavailable: "Esta conversa não tem um número de telefone para receber a mensagem.",
  recipient_not_allowed: "Envio bloqueado: por enquanto o Praxis só envia mensagens para os números liberados para teste. Nada foi enviado.",
  window_closed: "A janela de 24 horas desta conversa está fechada. Só é possível enviar um template aprovado.",
  invalid_message_body: "Digite uma mensagem (até 4.096 caracteres).",
  invalid_message_kind: "Só é possível enviar texto ou template.",
  template_not_found: "Template não encontrado neste canal.",
  template_not_approved: "Este template ainda não foi aprovado e não pode ser enviado.",
  template_category_not_allowed: "Este template não pode ser enviado: no piloto só são aceitos templates de utilidade já aprovados.",
  template_requires_case: "Este template exige que a conversa esteja vinculada a um caso (lead).",
  invalid_template_params: "Preencha todos os campos do template com texto simples (até 128 caracteres, sem quebras de linha).",
  invalid_template: "Os dados do template não são válidos.",
  provider_send_not_available: "O envio por este provedor ainda não está disponível.",
  channel_uses_whatsapp_outbox: "Esta conversa pertence a um canal real: o envio passa pela fila do WhatsApp e não está disponível por este caminho.",
  send_result_unconfirmed: "Não foi possível confirmar o resultado do envio. Confira a conversa antes de tentar novamente.",
  send_uncertain: "O resultado do envio é incerto. A mensagem não será reenviada sozinha — confira no WhatsApp antes de enviar de novo.",
  send_rejected: "O WhatsApp recusou a mensagem.",
  send_unsupported: "Este provedor não aceita este tipo de envio.",
  send_in_progress: "O envio desta mensagem ainda está em andamento.",
  credential_unavailable: "A credencial de envio deste canal não está disponível. Fale com um administrador.",
  // B3.2d-2b1 — identidades internas do WhatsApp.
  invalid_internal_identity: "Informe um nome e um telefone (formato internacional) ou um BSUID válidos.",
  internal_identity_taken: "Este número ou BSUID já está cadastrado como interno neste canal.",
  internal_identity_not_found: "Identidade interna não encontrada.",
  // B5 — transferência de posse. membership_not_found e insufficient_permission
  // já existem acima (A2) e servem aqui também: um destinatário de outro
  // workspace e um inexistente são o mesmo caso.
  cannot_transfer_to_self: "Escolha outra pessoa: a posse não pode ser transferida para você mesmo.",
  membership_not_active: "Só é possível transferir a posse para um membro ativo da equipe.",
  ownership_transfer_failed: "Não foi possível transferir a posse. Nada foi alterado.",
  // C1 — automações internas. automation_rule_not_found cobre regra inexistente
  // e regra de outro workspace (o banco não distingue).
  automation_rule_not_found: "Regra não encontrada.",
  automation_rule_archived: "Esta regra está arquivada e não pode mais ser alterada.",
  automation_simulation_required: "Simule a regra (versão atual) antes de ativá-la.",
  invalid_automation_transition: "Esta mudança de estado não é permitida para a regra.",
  invalid_automation_rule: "A regra está incompleta ou tem valores fora do permitido. Confira os campos.",
  invalid_automation_stage: "Escolha uma etapa válida deste workspace (não vale etapa de ganho ou perda).",
  invalid_automation_assignee: "Escolha uma pessoa ativa deste workspace como responsável.",
  // C3a — exportação de dados do titular. contact_not_found e insufficient_permission já existem.
  privacy_export_not_found: "Exportação não encontrada ou já encerrada. Gere uma nova.",
  privacy_export_failure_invalid: "Não foi possível concluir a exportação.",
  // C3b — retenção, preservação legal e anonimização. contact_not_found e insufficient_permission já existem.
  legal_hold_not_found: "Preservação legal não encontrada.",
  invalid_legal_hold_reason: "Escolha um motivo de preservação válido.",
  contact_already_anonymized: "Este contato já foi anonimizado.",
  contact_anonymized:
    "Este registro pertence a um contato anonimizado e não pode ser alterado nem reaproveitado. Para um novo atendimento, cadastre um contato novo.",
  // C4 — campos personalizados. custom_field_not_found e custom_field_record_not_found
  // cobrem também definição/registro de outro workspace (nunca se distingue).
  custom_field_not_found: "Campo não encontrado.",
  custom_field_record_not_found: "Registro não encontrado.",
  custom_field_invalid_entity: "Entidade inválida para campos personalizados.",
  custom_field_invalid_type: "Tipo de campo inválido.",
  custom_field_invalid_name: "Informe um nome de 1 a 80 caracteres.",
  custom_field_invalid_position: "A posição precisa ser um número entre 0 e 1000.",
  custom_field_invalid_options: "Confira as opções: de 1 a 30, sem repetir e com até 80 caracteres cada.",
  custom_field_name_taken: "Já existe um campo ativo com esse nome nesta entidade.",
  custom_field_limit_reached: "Esta entidade já tem 50 campos ativos. Arquive algum para criar outro.",
  custom_field_archived: "Este campo está arquivado e não pode ser alterado.",
  custom_field_immutable: "O tipo e a entidade de um campo não podem ser alterados.",
  custom_field_option_in_use: "Há registros usando uma das opções que você tirou da lista. Mantenha essas opções.",
  custom_field_invalid_value: "Algum valor não é válido para o tipo do campo. Confira os campos.",
  custom_field_invalid_option: "Escolha uma das opções disponíveis para o campo.",
  // Conversas + IA (PR 1) — trilhas de status. conversation_not_found, opportunity_not_found,
  // opportunity_closed, insufficient_permission e contact_anonymized já existem.
  track_conflict: "Esta informação foi alterada por outra pessoa enquanto você editava. Recarregue e tente de novo.",
  status_unchanged: "Esse já é o valor atual.",
  invalid_status: "Escolha um dos valores disponíveis.",
  invalid_version: "Recarregue a página e tente de novo.",
  invalid_evidence: "Alguma mensagem escolhida como evidência não pode ser usada aqui.",
  idempotency_conflict: "Este pedido já foi registrado com outro conteúdo. Recarregue e tente de novo.",
  opportunity_not_won: "O andamento só existe para oportunidades ganhas.",
  automation_already_paused: "As alterações automáticas já estão pausadas aqui.",
  automation_not_paused: "As alterações automáticas não estão pausadas aqui.",
  case_not_selectable: "Este caso não pode ser selecionado nesta conversa.",
  status_track_unavailable: "Não foi possível carregar esta informação agora. Tente novamente.",
  invalid_request: "Pedido inválido. Recarregue a página e tente de novo.",
  // Painel do caso, etapa B — número interno, catálogo e roteiro do serviço.
  case_number_immutable: "O número interno de um caso não muda depois de atribuído.",
  service_type_not_found: "Tipo de serviço não encontrado.",
  service_type_invalid_name: "Informe um nome de 1 a 80 caracteres.",
  service_type_invalid_steps: "Confira as etapas: de 1 a 30, cada uma com até 80 caracteres e sem repetir.",
  service_type_name_taken: "Já existe um tipo de serviço ativo com esse nome.",
  service_type_limit_reached: "O escritório já tem 100 tipos de serviço ativos. Arquive algum para criar outro.",
  service_type_archived: "Este tipo de serviço está arquivado. Restaure-o ou escolha outro.",
  service_type_conflict: "Este tipo de serviço foi alterado por outra pessoa. Recarregue a página e tente de novo.",
  service_plan_exists: "Este caso já tem um roteiro. Use “Trocar roteiro”.",
  service_plan_missing: "Este caso não tem roteiro ativo. Recarregue a página.",
  service_plan_has_records:
    "Este roteiro já tem etapas concluídas. Confirme que entende que as conclusões ficam no histórico e não passam para o roteiro novo.",
  service_plan_immutable: "Este roteiro já foi encerrado e faz parte do histórico.",
  service_history_immutable: "O histórico do roteiro não pode ser alterado.",
  service_step_not_found: "Etapa não encontrada neste caso. Recarregue a página.",
  service_step_already_completed: "Esta etapa já está concluída.",
  service_step_not_completed: "Esta etapa não está concluída.",
  service_step_completed: "Etapa concluída não pode ser a etapa atual. Reabra a etapa primeiro.",
  service_step_unchanged: "Essa já é a etapa atual.",
  service_steps_pending: "Ainda há etapas do roteiro sem conclusão. Conclua todas as etapas antes de dar o serviço como concluído.",
  service_reopen_status_required: "O serviço está concluído: escolha o novo andamento para reabrir a etapa.",
  case_concluded: "O serviço está concluído. Reabra o andamento antes de aplicar ou trocar o roteiro.",
  service_state_invalid: "Não foi possível registrar: a etapa e o andamento ficariam contraditórios.",
  // Observações por caso.
  case_note_body_required: "Escreva a observação antes de registrar.",
  case_note_too_long: "A observação tem até 4.000 caracteres.",
  case_note_immutable: "Observações registradas não mudam. Para corrigir, registre uma nova observação.",
};

/** update_lead_basic_fields()/assign_lead()/set_lead_status()/set_lead_value()
 * levantam "lead_conflict" quando `updated_at` não bate com o que o
 * formulário carregou — outra pessoa editou entre a abertura da tela e o
 * envio. Nunca sobrescreve silenciosamente. */
const LEAD_CONFLICT_MESSAGE =
  "Este lead foi alterado por outra pessoa enquanto você editava. Recarregue a página e tente de novo.";

/** move_opportunity_stage()/win_opportunity()/lose_opportunity() levantam
 * "opportunity_conflict" tanto para lock_version divergente quanto para
 * status já não ser 'open' (fechada, ou já processada por outra
 * chamada) — em ambos os casos o servidor tem o estado confirmado mais
 * recente; a interface deve recarregar, nunca sobrescrever. */
const OPPORTUNITY_CONFLICT_MESSAGE =
  "Esta oportunidade foi alterada por outra pessoa (ou já foi encerrada). Recarregue a página para ver o estado atual.";

/** update_client_status()/transfer_client_owner() levantam
 * "client_conflict" quando lock_version não bate — mesmo princípio de
 * opportunity_conflict/activity_conflict acima. */
const CLIENT_CONFLICT_MESSAGE =
  "Este cliente foi alterado por outra pessoa. Recarregue a página para ver o estado atual.";

/** update_activity()/complete_activity()/reschedule_activity()/
 * reassign_activity() levantam "activity_conflict" tanto para
 * lock_version divergente quanto para status incompatível com a
 * operação (ex.: concluir/reagendar uma atividade já concluída) — mesmo
 * princípio de opportunity_conflict acima. */
const ACTIVITY_CONFLICT_MESSAGE =
  "Esta atividade foi alterada por outra pessoa (ou já foi concluída). Recarregue a página para ver o estado atual.";

const GENERIC_MESSAGE = "Não foi possível concluir a operação. Tente novamente.";

/** unmerge_contact() levanta "undo_conflict: <lista dinâmica>" — nunca
 * cabe num match exato do mapa acima. Mensagem fixa, sem repetir o detalhe
 * técnico (nomes de tabela/id) para quem usa a tela. */
const UNDO_CONFLICT_MESSAGE =
  "Não é possível desfazer automaticamente: algo foi alterado depois da mesclagem. Resolva manualmente.";

export function toUserMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    const raw = String((error as { message?: unknown }).message ?? "");
    if (raw.startsWith("undo_conflict")) return UNDO_CONFLICT_MESSAGE;
    // B3.3 — rejeição definitiva da YCloud: só o código simbólico sanitizado chega aqui.
    if (/^ycloud_[a-z0-9_]{1,56}$/.test(raw)) return "O WhatsApp (YCloud) recusou a mensagem.";
    if (raw === "lead_conflict") return LEAD_CONFLICT_MESSAGE;
    if (raw === "opportunity_conflict") return OPPORTUNITY_CONFLICT_MESSAGE;
    if (raw === "activity_conflict") return ACTIVITY_CONFLICT_MESSAGE;
    if (raw === "client_conflict") return CLIENT_CONFLICT_MESSAGE;
    const mapped = KNOWN_ERROR_MESSAGES[raw];
    if (mapped) return mapped;
  }
  return GENERIC_MESSAGE;
}
