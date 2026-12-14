const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} = require('discord.js');
const { requireRoleManager } = require('../utils/permissions');
const { sendEphemeral } = require('../utils/interactionReply');
const { getRpHouseById, hasAvailableSlot } = require('../services/rpHouses');
const { getGuildRpConfig, hasSheetApproverPermission } = require('../services/rpConfigService');
const {
  getActiveSheetByUser,
  getSheetById,
  listPendingQueue,
  buildSheetSummaryEmbed,
  openPetition,
  saveIdentityStep,
  saveSingleAttributeGrade,
  saveAttributesModalStep,
  saveSkillsForAttribute,
  saveBlessingStep,
  submitSheetForReview,
  approveSheet,
  rejectSheet,
  resetPlayerSheet,
} = require('../services/rpSheetService');
const {
  STATUS_LABELS,
  ATTRIBUTE_SPECS,
  ATTRIBUTE_MAP,
  ATTRIBUTE_GRADES,
  REQUIRED_SKILLS_COUNT,
  SKILLS_BY_ATTRIBUTE,
  INITIAL_BLESSINGS,
  normalizeAttributeGrades,
  getWeakAttributeKey,
  validateAttributeGrades,
  formatAttributesMultiline,
  formatSkillsInline,
} = require('../constants/rpRules');

function buildAttributesEditorPayload(sheet, feedback = '') {
  const normalized = normalizeAttributeGrades(sheet.attributes);
  const check = validateAttributeGrades(normalized);

  const rows = ATTRIBUTE_SPECS.map((spec) => {
    const current = normalized[spec.key];
    const select = new StringSelectMenuBuilder()
      .setCustomId(`rp:wiz:attr-set:${sheet.id}:${spec.key}`)
      .setPlaceholder(`${spec.label}: ${current || 'Escolher classificação...'}`)
      .addOptions(
        ATTRIBUTE_GRADES.map((grade) => ({
          label: `${spec.label} — ${grade.label}`,
          value: grade.id,
          description: `${grade.specialty} • Potencial: ${grade.potential}`.slice(0, 100),
          default: current === grade.id,
        })),
      );
    return new ActionRowBuilder().addComponents(select);
  });

  const lines = [
    '### Classificação dos Atributos',
    'Atribua **uma classificação única** para cada um dos 5 atributos (`Excelente`, `Ótimo`, `Bom`, `Mediano` e `Péssimo`). Ao escolher uma classificação já usada em outro atributo, elas são trocadas automaticamente.',
    '',
    formatAttributesMultiline(normalized),
    '',
    check.valid
      ? 'Todos os 5 atributos estão classificados corretamente.'
      : `Pendente: ${check.errors.join(' ')}`,
  ];

  if (feedback) {
    lines.push('', `_${feedback}_`);
  }

  return {
    content: lines.join('\n').slice(0, 2000),
    components: rows,
  };
}

function buildSkillsEditorPayload(sheet, feedback = '') {
  const attrCheck = validateAttributeGrades(sheet.attributes);
  if (!attrCheck.valid) {
    return {
      content:
        '### Classifique os Atributos primeiro\nDefina a classificação dos 5 atributos antes de escolher suas 5 habilidades iniciais (o atributo marcado como **Péssimo** não pode ter habilidades selecionadas na criação).',
      components: [],
    };
  }

  const weakKey = getWeakAttributeKey(sheet.attributes);
  const weakLabel = ATTRIBUTE_MAP.get(weakKey)?.label || weakKey;
  const selectedIds = new Set((sheet.skills || []).map((s) => s.id));

  const eligibleSpecs = ATTRIBUTE_SPECS.filter((spec) => spec.key !== weakKey);
  const rows = eligibleSpecs.map((spec) => {
    const catalog = SKILLS_BY_ATTRIBUTE[spec.key] || [];
    const currentCount = catalog.filter((s) => selectedIds.has(s.id)).length;
    const select = new StringSelectMenuBuilder()
      .setCustomId(`rp:wiz:skills-set:${sheet.id}:${spec.key}`)
      .setPlaceholder(`${spec.label} (${currentCount} selecionada${currentCount === 1 ? '' : 's'})`)
      .setMinValues(0)
      .setMaxValues(REQUIRED_SKILLS_COUNT)
      .addOptions(
        catalog.map((skill) => ({
          label: `${skill.name} (${skill.bonus})`.slice(0, 100),
          value: skill.id,
          description: skill.test.slice(0, 100),
          default: selectedIds.has(skill.id),
        })),
      );
    return new ActionRowBuilder().addComponents(select);
  });

  const lines = [
    `### Habilidades Iniciais (${sheet.skills.length}/${REQUIRED_SKILLS_COUNT})`,
    `Escolha exatamente **${REQUIRED_SKILLS_COUNT} habilidades** entre os 4 atributos disponíveis. Habilidades de **${weakLabel}** (Péssimo) ficam fora da seleção inicial.`,
    '',
    formatSkillsInline(sheet.skills),
  ];
  if (feedback) {
    lines.push('', `_${feedback}_`);
  }

  return {
    content: lines.join('\n').slice(0, 2000),
    components: rows,
  };
}

function buildBlessingEditorPayload(sheet) {
  if (INITIAL_BLESSINGS.length === 0) {
    return {
      content:
        '### Bênção Inicial\nAinda não há bênçãos iniciais cadastradas no sistema. Quando a Staff publicar a lista oficial, você poderá escolher sua bênção aqui. Isso **não impede** o envio da sua ficha.',
      components: [],
    };
  }

  const current = sheet.blessings?.[0] || '';
  const select = new StringSelectMenuBuilder()
    .setCustomId(`rp:wiz:blessing-set:${sheet.id}`)
    .setPlaceholder('Escolha sua bênção inicial...')
    .addOptions(
      INITIAL_BLESSINGS.slice(0, 25).map((item) => {
        const id = typeof item === 'string' ? item : item.id;
        const label = typeof item === 'string' ? item : item.label || item.name;
        const desc = typeof item === 'string' ? '' : item.description || '';
        return {
          label: String(label).slice(0, 100),
          value: String(id).slice(0, 100),
          ...(desc ? { description: String(desc).slice(0, 100) } : {}),
          default: current === id,
        };
      }),
    );

  return {
    content: `### Bênção Inicial\n**Atual:** ${current || 'Nenhuma selecionada'}`,
    components: [new ActionRowBuilder().addComponents(select)],
  };
}

async function buildQueuePanelPayload(guildId) {
  const queue = await listPendingQueue(guildId);
  const refreshBtn = new ButtonBuilder()
    .setCustomId('rp:triage:refresh')
    .setLabel('Atualizar Fila')
    .setStyle(ButtonStyle.Secondary);

  if (queue.length === 0) {
    const embed = new EmbedBuilder()
      .setColor(0x2e8b57)
      .setTitle('Fila de Fichas Pendentes')
      .setDescription('Nenhuma ficha aguardando avaliação no momento.')
      .setTimestamp();
    return { embeds: [embed], components: [new ActionRowBuilder().addComponents(refreshBtn)] };
  }

  const options = queue.slice(0, 25).map((sheet) => ({
    label: `${sheet.identity?.name || 'Sem nome'} — ${sheet.houseName}`.slice(0, 100),
    value: sheet.id,
    description: `${STATUS_LABELS[sheet.status] || sheet.status}${sheet.protocol ? ` • ${sheet.protocol}` : ''}`.slice(0, 100),
  }));

  const select = new StringSelectMenuBuilder()
    .setCustomId('rp:triage:select')
    .setPlaceholder('Selecione uma ficha para visualizar...')
    .addOptions(options);

  const embed = new EmbedBuilder()
    .setColor(0xd99b26)
    .setTitle(`Fila de Avaliação (${queue.length} pendente${queue.length === 1 ? '' : 's'})`)
    .setDescription('Selecione uma ficha abaixo ou use `/aprovado` e `/reprovado` diretamente no tópico público da ficha.')
    .setTimestamp();

  return {
    embeds: [embed],
    components: [
      new ActionRowBuilder().addComponents(select),
      new ActionRowBuilder().addComponents(refreshBtn),
    ],
  };
}

async function buildPetitionPickResponse({ guildId, userId, houseId }) {
  const [existing, house] = await Promise.all([
    getActiveSheetByUser(guildId, userId),
    getRpHouseById(guildId, houseId),
  ]);

  if (existing) {
    const components = existing.threadId
      ? [
          new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setStyle(ButtonStyle.Link)
              .setLabel('Abrir meu tópico de ficha')
              .setURL(`https://discord.com/channels/${guildId}/${existing.threadId}`),
          ),
        ]
      : [];
    return {
      type: 'ephemeral',
      payload: {
        content: `### Cadastro já existente\nVocê já possui **${existing.identity?.name || 'um cadastro'}** na **${existing.houseName}** (${STATUS_LABELS[existing.status] || existing.status}).`,
        components,
      },
    };
  }

  if (!house || !house.playable || !hasAvailableSlot(house)) {
    return {
      type: 'ephemeral',
      payload:
        '### Casa indisponível\nEsta casa não está mais disponível ou já teve todas as vagas preenchidas.',
    };
  }

  const modal = new ModalBuilder()
    .setCustomId(`rp:pet:modal:new:${house.id}`)
    .setTitle(`Petição — ${house.name}`.slice(0, 45));

  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('name')
        .setLabel('Nome completo do personagem')
        .setStyle(TextInputStyle.Short)
        .setPlaceholder('Ex.: Daemon Plumm')
        .setRequired(true)
        .setMinLength(2)
        .setMaxLength(80),
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('age')
        .setLabel('Idade (opcional)')
        .setStyle(TextInputStyle.Short)
        .setPlaceholder('Ex.: 24')
        .setRequired(false)
        .setMaxLength(3),
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('region')
        .setLabel('Região de origem (opcional)')
        .setStyle(TextInputStyle.Short)
        .setRequired(false)
        .setMaxLength(80),
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('religion')
        .setLabel('Religião (opcional)')
        .setStyle(TextInputStyle.Short)
        .setRequired(false)
        .setMaxLength(80),
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('epithet')
        .setLabel('Alcunha / Epíteto (opcional)')
        .setStyle(TextInputStyle.Short)
        .setRequired(false)
        .setMaxLength(80),
    ),
  );

  return { type: 'modal', modal };
}

function buildIdentityModal(sheet) {
  const modal = new ModalBuilder()
    .setCustomId(`rp:wiz:id-modal:${sheet.id}`)
    .setTitle('Identidade do Personagem');

  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('name')
        .setLabel('Nome completo do personagem')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(80)
        .setValue(sheet.identity?.name || ''),
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('age')
        .setLabel('Idade (opcional)')
        .setStyle(TextInputStyle.Short)
        .setRequired(false)
        .setMaxLength(3)
        .setValue(sheet.identity?.age ? String(sheet.identity.age) : ''),
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('region')
        .setLabel('Região de origem (opcional)')
        .setStyle(TextInputStyle.Short)
        .setRequired(false)
        .setMaxLength(80)
        .setValue(sheet.identity?.region || ''),
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('religion')
        .setLabel('Religião (opcional)')
        .setStyle(TextInputStyle.Short)
        .setRequired(false)
        .setMaxLength(80)
        .setValue(sheet.identity?.religion || ''),
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('epithet')
        .setLabel('Alcunha / Epíteto (opcional)')
        .setStyle(TextInputStyle.Short)
        .setRequired(false)
        .setMaxLength(80)
        .setValue(sheet.identity?.epithet || ''),
    ),
  );

  return modal;
}

function buildAttributesModal(sheet) {
  const normalized = normalizeAttributeGrades(sheet.attributes);
  const modal = new ModalBuilder()
    .setCustomId(`rp:wiz:attr-modal:${sheet.id}`)
    .setTitle('Classificar Atributos (1 por atributo)');

  for (const spec of ATTRIBUTE_SPECS) {
    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId(spec.key)
          .setLabel(`${spec.label} (Excelente/Ótimo/Bom/Mediano/Péssimo)`.slice(0, 45))
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(15)
          .setValue(normalized[spec.key] || ''),
      ),
    );
  }

  return modal;
}

function buildRejectModal(sheetId) {
  const modal = new ModalBuilder()
    .setCustomId(`rp:triage:reject-modal:${sheetId}`)
    .setTitle('Reprovar Ficha');

  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('reason')
        .setLabel('Motivo da reprovação')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(false)
        .setMaxLength(1000),
    ),
  );

  return modal;
}

async function resolveRpModalInteraction({ customId, guildId, userId, interaction }) {
  const [, scope, action, arg1] = String(customId || '').split(':');

  if (scope === 'pet' && action === 'pick') {
    return buildPetitionPickResponse({ guildId, userId, houseId: arg1 });
  }

  if (scope === 'wiz' && (action === 'id' || action === 'attr-modal-btn')) {
    const sheet = await getSheetById(guildId, arg1);
    if (!sheet) {
      return { type: 'ephemeral', payload: '### Erro\nFicha não encontrada.' };
    }
    if (sheet.userId !== userId) {
      return {
        type: 'ephemeral',
        payload: '### Acesso negado\nApenas o dono da ficha pode editar este cadastro.',
      };
    }
    return {
      type: 'modal',
      modal: action === 'id' ? buildIdentityModal(sheet) : buildAttributesModal(sheet),
    };
  }

  if (scope === 'triage' && action === 'reject') {
    const config = await getGuildRpConfig(guildId);
    if (!hasSheetApproverPermission(interaction, config)) {
      return {
        type: 'ephemeral',
        payload:
          '### Acesso negado\nApenas aprovadores configurados ou gestores de cargos podem usar esta ação.',
      };
    }
    return { type: 'modal', modal: buildRejectModal(arg1) };
  }

  return null;
}

async function handlePetitionPickButton(interaction, houseId) {
  const result = await buildPetitionPickResponse({
    guildId: interaction.guildId,
    userId: interaction.user.id,
    houseId,
  });
  if (result.type === 'modal') {
    await interaction.showModal(result.modal);
  } else {
    await sendEphemeral(interaction, result.payload);
  }
}

async function handleWizardButton(interaction, action, sheetId) {
  const guildId = interaction.guildId;
  const userId = interaction.user.id;
  const sheet = await getSheetById(guildId, sheetId);

  if (!sheet) {
    await sendEphemeral(interaction, '### Erro\nFicha não encontrada.');
    return;
  }
  if (sheet.userId !== userId) {
    await sendEphemeral(interaction, '### Acesso negado\nApenas o dono da ficha pode editar este cadastro.');
    return;
  }

  if (action === 'id') {
    await interaction.showModal(buildIdentityModal(sheet));
    return;
  }

  if (action === 'attr') {
    await sendEphemeral(interaction, buildAttributesEditorPayload(sheet));
    return;
  }

  if (action === 'attr-modal-btn') {
    await interaction.showModal(buildAttributesModal(sheet));
    return;
  }

  if (action === 'skills') {
    await sendEphemeral(interaction, buildSkillsEditorPayload(sheet));
    return;
  }

  if (action === 'blessing') {
    await sendEphemeral(interaction, buildBlessingEditorPayload(sheet));
    return;
  }

  if (action === 'submit') {
    const guild = interaction.guild || (await interaction.client.guilds.fetch(guildId));
    const updated = await submitSheetForReview({
      client: interaction.client,
      guild,
      userId,
      sheetId,
    });
    await sendEphemeral(
      interaction,
      `### Ficha enviada para avaliação!\n**Protocolo:** \`${updated.protocol}\`\nOs aprovadores foram marcados no canal de registro. Aguarde a validação com \`/aprovado\` ou \`/reprovado\`.`,
    );
  }
}

async function handleTriageButton(interaction, action, sheetId) {
  const config = await getGuildRpConfig(interaction.guildId);
  if (!hasSheetApproverPermission(interaction, config)) {
    await sendEphemeral(interaction, '### Acesso negado\nApenas aprovadores configurados ou gestores de cargos podem usar esta ação.');
    return;
  }

  if (action === 'refresh') {
    const payload = await buildQueuePanelPayload(interaction.guildId);
    await sendEphemeral(interaction, payload);
    return;
  }

  if (action === 'approve') {
    const guild = interaction.guild || (await interaction.client.guilds.fetch(interaction.guildId));
    const { sheet } = await approveSheet({
      client: interaction.client,
      guild,
      actorId: interaction.user.id,
      sheetId,
    });
    await sendEphemeral(
      interaction,
      `### Ficha aprovada!\n**${sheet.identity?.name || 'Personagem'}** (<@${sheet.userId}>) agora está ativo na **${sheet.houseName}**.`,
    );
    return;
  }

  if (action === 'reject') {
    await interaction.showModal(buildRejectModal(sheetId));
  }
}

async function handleAdminButton(interaction, action, targetUserId, archiveFlag) {
  if (!(await requireRoleManager(interaction))) return;

  if (action === 'reset-cancel') {
    await sendEphemeral(interaction, '### Reset cancelado\nNenhuma alteração foi feita.');
    return;
  }

  if (action === 'reset-confirm') {
    const guild = interaction.guild || (await interaction.client.guilds.fetch(interaction.guildId));
    const archiveToPast = archiveFlag !== '0';
    const updated = await resetPlayerSheet({
      client: interaction.client,
      guild,
      actorId: interaction.user.id,
      targetUserId,
      archiveToPast,
    });
    await sendEphemeral(
      interaction,
      `### Cadastro resetado\nO vínculo de <@${targetUserId}> (**${updated.identity?.name || 'Sem nome'}** — **${updated.houseName}**) foi encerrado e a vaga foi liberada.`,
    );
  }
}

async function handleRpButton(interaction) {
  const parts = interaction.customId.split(':');
  const [, scope, action, arg1, arg2] = parts;

  if (scope === 'pet' && action === 'pick') {
    await handlePetitionPickButton(interaction, arg1);
    return;
  }
  if (scope === 'wiz') {
    await handleWizardButton(interaction, action, arg1);
    return;
  }
  if (scope === 'triage') {
    await handleTriageButton(interaction, action, arg1);
    return;
  }
  if (scope === 'admin') {
    await handleAdminButton(interaction, action, arg1, arg2);
    return;
  }

  await sendEphemeral(interaction, '### Ação indisponível\nEste botão pertence a um painel antigo. Use o quadro atualizado em `chat-peticao`.');
}

async function handleRpSelectMenu(interaction) {
  const parts = interaction.customId.split(':');
  const [, scope, action, arg1, arg2] = parts;
  const guildId = interaction.guildId;
  const guild = interaction.guild || (await interaction.client.guilds.fetch(guildId));

  if (scope === 'wiz' && action === 'attr-set') {
    const sheetId = arg1;
    const attrKey = arg2;
    const gradeValue = interaction.values?.[0];
    const { sheet, swappedWith, removedBlockedSkills } = await saveSingleAttributeGrade({
      client: interaction.client,
      guild,
      userId: interaction.user.id,
      sheetId,
      attrKey,
      gradeValue,
    });

    const notes = [];
    if (swappedWith) {
      notes.push(`Classificação trocada automaticamente com ${ATTRIBUTE_MAP.get(swappedWith)?.label || swappedWith}.`);
    }
    if (removedBlockedSkills.length > 0) {
      notes.push(
        `Removidas habilidades do atributo Péssimo: ${removedBlockedSkills.map((s) => s.name).join(', ')}.`,
      );
    }

    await sendEphemeral(interaction, buildAttributesEditorPayload(sheet, notes.join(' ')));
    return;
  }

  if (scope === 'wiz' && action === 'skills-set') {
    const sheetId = arg1;
    const attrKey = arg2;
    const updated = await saveSkillsForAttribute({
      client: interaction.client,
      guild,
      userId: interaction.user.id,
      sheetId,
      attrKey,
      selectedSkillIds: interaction.values || [],
    });
    await sendEphemeral(
      interaction,
      buildSkillsEditorPayload(
        updated,
        updated.skills.length === REQUIRED_SKILLS_COUNT
          ? 'Todas as 5 habilidades iniciais foram salvas!'
          : `Faltam ${REQUIRED_SKILLS_COUNT - updated.skills.length} habilidade(s).`,
      ),
    );
    return;
  }

  if (scope === 'wiz' && action === 'blessing-set') {
    const updated = await saveBlessingStep({
      client: interaction.client,
      guild,
      userId: interaction.user.id,
      sheetId: arg1,
      blessingId: interaction.values?.[0] || '',
    });
    await sendEphemeral(interaction, buildBlessingEditorPayload(updated));
    return;
  }

  if (scope === 'triage' && action === 'select') {
    const config = await getGuildRpConfig(guildId);
    if (!hasSheetApproverPermission(interaction, config)) {
      await sendEphemeral(interaction, '### Acesso negado\nApenas aprovadores podem inspecionar a fila.');
      return;
    }
    const selected = interaction.values?.[0];
    const sheet = await getSheetById(guildId, selected);
    if (!sheet) {
      await sendEphemeral(interaction, '### Erro\nFicha não encontrada.');
      return;
    }
    const house = await getRpHouseById(guildId, sheet.houseId);
    const embed = buildSheetSummaryEmbed(sheet, house, { includeStoryPreview: true });
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`rp:triage:approve:${sheet.id}`)
        .setLabel('Aprovar')
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`rp:triage:reject:${sheet.id}`)
        .setLabel('Reprovar')
        .setStyle(ButtonStyle.Danger),
    );
    await sendEphemeral(interaction, { embeds: [embed], components: [row] });
    return;
  }

  await sendEphemeral(interaction, '### Menu desconhecido\nEsta seleção não é mais reconhecida.');
}

async function handleRpModalSubmit(interaction) {
  const parts = interaction.customId.split(':');
  const [, scope, action, arg1, arg2] = parts;
  const guildId = interaction.guildId;
  const guild = interaction.guild || (await interaction.client.guilds.fetch(guildId));

  if (scope === 'pet' && action === 'modal') {
    const houseId = arg2;
    const rawAge = interaction.fields.getTextInputValue('age')?.trim() || '';
    const { sheet, house, registrationChannelId } = await openPetition({
      client: interaction.client,
      guild,
      userId: interaction.user.id,
      houseId,
      identityInput: {
        name: interaction.fields.getTextInputValue('name'),
        age: rawAge ? Number(rawAge) : null,
        region: interaction.fields.getTextInputValue('region'),
        religion: interaction.fields.getTextInputValue('religion'),
        epithet: interaction.fields.getTextInputValue('epithet'),
      },
    });

    const components = registrationChannelId
      ? [
          new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setStyle(ButtonStyle.Link)
              .setLabel('Ir para canal de registro')
              .setURL(`https://discord.com/channels/${guildId}/${registrationChannelId}`),
          ),
        ]
      : [];

    const threadNote = registrationChannelId
      ? `Agora abra um **tópico público** em <#${registrationChannelId}> para iniciar sua ficha. Assim que você criar o tópico, o painel interativo de atributos e habilidades aparecerá automaticamente lá.\n\n*Caso a ficha não seja concluída em 24 horas, você receberá um aviso no privado.*`
      : 'Vaga reservada! Peça a um admin para definir `chat_registro` em `/configurar-fichas sistema` e abra lá um **tópico público** para iniciar sua ficha.';

    await sendEphemeral(interaction, {
      content: `### Vaga preenchida em ${house.name}!\n**Personagem:** ${sheet.identity.name}\n${threadNote}`,
      components,
    });
    return;
  }

  if (scope === 'wiz' && action === 'id-modal') {
    const rawAge = interaction.fields.getTextInputValue('age')?.trim() || '';
    const updated = await saveIdentityStep({
      client: interaction.client,
      guild,
      userId: interaction.user.id,
      sheetId: arg1,
      identityInput: {
        name: interaction.fields.getTextInputValue('name'),
        age: rawAge ? Number(rawAge) : null,
        region: interaction.fields.getTextInputValue('region'),
        religion: interaction.fields.getTextInputValue('religion'),
        epithet: interaction.fields.getTextInputValue('epithet'),
      },
    });
    await sendEphemeral(interaction, `### Identidade salva!\n**${updated.identity.name}** atualizado na sua ficha.`);
    return;
  }

  if (scope === 'wiz' && action === 'attr-modal') {
    const attributesInput = {};
    for (const spec of ATTRIBUTE_SPECS) {
      attributesInput[spec.key] = interaction.fields.getTextInputValue(spec.key);
    }
    const updated = await saveAttributesModalStep({
      client: interaction.client,
      guild,
      userId: interaction.user.id,
      sheetId: arg1,
      attributesInput,
    });
    await sendEphemeral(
      interaction,
      `### Atributos salvos!\n${formatAttributesMultiline(updated.attributes)}`,
    );
    return;
  }

  if (scope === 'triage' && action === 'reject-modal') {
    const config = await getGuildRpConfig(guildId);
    if (!hasSheetApproverPermission(interaction, config)) {
      await sendEphemeral(interaction, '### Acesso negado\nApenas aprovadores podem reprovar fichas.');
      return;
    }
    const reason = interaction.fields.getTextInputValue('reason');
    const { sheet } = await rejectSheet({
      client: interaction.client,
      guild,
      actorId: interaction.user.id,
      sheetId: arg1,
      reason,
    });
    await sendEphemeral(
      interaction,
      `### Ficha reprovada\nVaga de <@${sheet.userId}> na **${sheet.houseName}** liberada e tópico fechado.`,
    );
    return;
  }

  await sendEphemeral(interaction, '### Formulário desconhecido\nEste formulário não é mais reconhecido.');
}

module.exports = {
  buildQueuePanelPayload,
  resolveRpModalInteraction,
  handleRpButton,
  handleRpSelectMenu,
  handleRpModalSubmit,
};
