const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ModalBuilder,
  LabelBuilder,
  TextDisplayBuilder,
  TextInputBuilder,
  TextInputStyle,
} = require('discord.js');
const { requireRoleManager } = require('../utils/permissions');
const { sendEphemeral } = require('../utils/interactionReply');
const { getRpHouseById, listPlayableHouses } = require('../services/rpHouses');
const { buildPersonalPetitionSelectorPayload } = require('../services/rpVacancyBoard');
const { getGuildRpConfig, hasSheetApproverPermission } = require('../services/rpConfigService');
const {
  getActiveSheetByUser,
  getSheetById,
  listPendingQueue,
  getBlessingOccupancyMap,
  isNameEditable,
  isSecretsEditable,
  buildSheetSummaryEmbed,
  openPetition,
  saveSingleAttributeGrade,
  saveAttributesModalStep,
  saveSkillsForAttribute,
  saveBlessingStep,
  saveNameStep,
  saveSecretsStep,
  toggleSovereignChoice,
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
  BLESSING_CATEGORIES,
  BLESSINGS_BY_CATEGORY,
  INITIAL_BLESSINGS,
  normalizeAttributeGrades,
  getWeakAttributeKey,
  validateAttributeGrades,
  formatAttributesMultiline,
  formatSkillsInline,
  formatBlessingsInline,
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

async function buildBlessingEditorPayload(guildId, sheet, feedback = '') {
  if (INITIAL_BLESSINGS.length === 0) {
    return {
      content:
        '### Bênção Inicial\nAinda não há bênçãos iniciais cadastradas no sistema.',
      components: [],
    };
  }

  const [config, occupancy] = await Promise.all([
    getGuildRpConfig(guildId),
    getBlessingOccupancyMap(guildId, { excludeSheetId: sheet.id }),
  ]);

  const current = sheet.blessings?.[0] || '';
  const rows = BLESSING_CATEGORIES.slice(0, 5).map((cat) => {
    const items = BLESSINGS_BY_CATEGORY[cat.id] || [];
    const selectedInCat = items.find((b) => b.id === current);
    const select = new StringSelectMenuBuilder()
      .setCustomId(`rp:wiz:blessing-set:${sheet.id}:${cat.id}`)
      .setPlaceholder(
        selectedInCat
          ? `${cat.label}: ${selectedInCat.label}`.slice(0, 150)
          : `${cat.label} — escolher bênção...`.slice(0, 150),
      )
      .setMinValues(0)
      .setMaxValues(1)
      .addOptions(
        items.slice(0, 25).map((item) => {
          const limit = config.blessingSlots?.[item.id];
          const used = occupancy[item.id] || 0;
          const isCurrent = current === item.id;
          let slotDesc = 'Vagas: Ilimitadas';
          let suffix = '';
          if (typeof limit === 'number') {
            if (limit === 0) {
              slotDesc = 'Fechada (0 vagas)';
              if (!isCurrent) suffix = ' (Fechada)';
            } else {
              const totalWithSelf = isCurrent ? used + 1 : used;
              slotDesc =
                used >= limit && !isCurrent
                  ? `Lotada (${used}/${limit})`
                  : `Vagas: ${totalWithSelf}/${limit}`;
              if (used >= limit && !isCurrent) suffix = ' (Lotada)';
            }
          }
          return {
            label: `${item.label}${suffix}`.slice(0, 100),
            value: item.id,
            description: slotDesc.slice(0, 100),
            default: isCurrent,
          };
        }),
      );
    return new ActionRowBuilder().addComponents(select);
  });

  const lines = [
    '### Bênção Inicial',
    `Escolha **1 bênção** em qualquer uma das 5 categorias abaixo (para remover, desmarque a opção atual).`,
    `**Atual:** ${formatBlessingsInline(sheet.blessings)}`,
  ];
  if (feedback) {
    lines.push('', `_${feedback}_`);
  }

  return {
    content: lines.join('\n').slice(0, 2000),
    components: rows,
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
    label: `Jogador ${sheet.userId} — ${sheet.houseName}`.slice(0, 100),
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
    .setDescription('Selecione uma ficha abaixo ou use `/aprovado` e `/reprovado` diretamente no tópico privado da ficha.')
    .setTimestamp();

  return {
    embeds: [embed],
    components: [
      new ActionRowBuilder().addComponents(select),
      new ActionRowBuilder().addComponents(refreshBtn),
    ],
  };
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

function buildNameModal(sheet) {
  const nameInput = new TextInputBuilder()
    .setCustomId('name')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('Ex.: Daemon Targaryen, Eddard Stark...')
    .setRequired(false)
    .setMaxLength(80);

  if (sheet.identity?.name) {
    nameInput.setValue(String(sheet.identity.name).slice(0, 80));
  }

  return new ModalBuilder()
    .setCustomId(`rp:wiz:name-modal:${sheet.id}`)
    .setTitle('Nome do Personagem')
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        'Informe o nome completo do seu personagem. Ele será exibido na página da Casa e em campos como **Lorde Atual** caso você assuma a liderança.',
      ),
    )
    .addLabelComponents(
      new LabelBuilder()
        .setLabel('Nome do personagem')
        .setDescription('Pode ser editado enquanto a ficha não for aprovada.')
        .setTextInputComponent(nameInput),
    );
}

function buildSecretsModal(sheet) {
  const secretsInput = new TextInputBuilder()
    .setCustomId('secrets')
    .setStyle(TextInputStyle.Paragraph)
    .setPlaceholder('Ex.: bastardia oculta, crimes anteriores, dívidas ou contatos discretos...')
    .setRequired(false)
    .setMaxLength(2000);

  if (sheet.secrets) {
    secretsInput.setValue(String(sheet.secrets).slice(0, 2000));
  }

  return new ModalBuilder()
    .setCustomId(`rp:wiz:secrets-modal:${sheet.id}`)
    .setTitle('Segredos do Personagem')
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        'Aqui devem estar informações as quais você queira que outros jogadores não vejam — seja bastardia oculta, crimes anteriores ou talvez contatos, nada surreal.\n*Você pode editar este campo enquanto sua ficha não for aprovada.*',
      ),
    )
    .addLabelComponents(
      new LabelBuilder()
        .setLabel('Segredos do personagem')
        .setDescription('Visível apenas neste tópico privado e para a equipe de avaliação.')
        .setTextInputComponent(secretsInput),
    );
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

  if (scope === 'wiz' && (action === 'name' || action === 'attr-modal-btn' || action === 'secrets')) {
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
    if (action === 'name') {
      if (!isNameEditable(sheet)) {
        return {
          type: 'ephemeral',
          payload: '### Ficha travada\nO nome do personagem não pode mais ser alterado após a aprovação da ficha.',
        };
      }
      return { type: 'modal', modal: buildNameModal(sheet) };
    }
    if (action === 'secrets') {
      if (!isSecretsEditable(sheet)) {
        return {
          type: 'ephemeral',
          payload: '### Ficha travada\nOs segredos não podem mais ser alterados após a aprovação da ficha.',
        };
      }
      return { type: 'modal', modal: buildSecretsModal(sheet) };
    }
    return {
      type: 'modal',
      modal: buildAttributesModal(sheet),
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
  const guildId = interaction.guildId;
  const userId = interaction.user.id;
  const guild = interaction.guild || (await interaction.client.guilds.fetch(guildId));

  const existing = await getActiveSheetByUser(guildId, userId);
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
    await sendEphemeral(interaction, {
      content: `### Cadastro já existente\n<@${userId}>, você já possui um vínculo ativo na **${existing.houseName}** (${STATUS_LABELS[existing.status] || existing.status}).`,
      components,
    });
    return;
  }

  const { house, thread, threadError, registrationChannelId } = await openPetition({
    client: interaction.client,
    guild,
    userId,
    houseId,
  });

  const components = thread
    ? [
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setStyle(ButtonStyle.Link)
            .setLabel('Abrir tópico privado da ficha')
            .setURL(`https://discord.com/channels/${guildId}/${thread.id}`),
        ),
      ]
    : registrationChannelId
      ? [
          new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setStyle(ButtonStyle.Link)
              .setLabel('Ir para canal de registro')
              .setURL(`https://discord.com/channels/${guildId}/${registrationChannelId}`),
          ),
        ]
      : [];

  const threadNote = thread
    ? `Seu **tópico privado** foi aberto em <#${thread.id}> com o painel de atributos, habilidades, bênção e segredos.\n\n*Caso a ficha não seja concluída em 24 horas, você receberá um aviso no privado.*`
    : threadError
      ? `Vaga reservada, mas não foi possível abrir o tópico privado automaticamente (${threadError}).`
      : 'Vaga reservada, mas `chat_registro` ainda não foi configurado em `/configurar-fichas sistema`.';

  await sendEphemeral(interaction, {
    content: `### Vaga preenchida em ${house.name}!\n<@${userId}>, sua vaga foi reservada.\n${threadNote}`,
    components,
  });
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
    const payload = await buildBlessingEditorPayload(guildId, sheet);
    await sendEphemeral(interaction, payload);
    return;
  }

  if (action === 'name') {
    if (!isNameEditable(sheet)) {
      await sendEphemeral(
        interaction,
        '### Ficha travada\nO nome do personagem não pode mais ser alterado após a aprovação da ficha.',
      );
      return;
    }
    await interaction.showModal(buildNameModal(sheet));
    return;
  }

  if (action === 'secrets') {
    if (!isSecretsEditable(sheet)) {
      await sendEphemeral(
        interaction,
        '### Ficha travada\nOs segredos não podem mais ser alterados após a aprovação da ficha.',
      );
      return;
    }
    await interaction.showModal(buildSecretsModal(sheet));
    return;
  }

  if (action === 'lord-toggle') {
    const guild = interaction.guild || (await interaction.client.guilds.fetch(guildId));
    await toggleSovereignChoice({
      client: interaction.client,
      guild,
      userId,
      sheetId,
    });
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
      `### Ficha concluída!\n**Protocolo:** \`${updated.protocol}\`\nO cargo aprovador foi marcado neste tópico privado. Você ainda pode editar **Segredos** enquanto aguarda \`/aprovado\` ou \`/reprovado\`.`,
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
      `### Ficha aprovada!\n<@${sheet.userId}> agora está ativo na **${sheet.houseName}**.`,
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
      `### Cadastro resetado\nO vínculo de <@${targetUserId}> na **${updated.houseName}** foi encerrado e a vaga foi liberada.`,
    );
  }
}

async function handlePetitionOpenButton(interaction, initialPage = 0) {
  const guildId = interaction.guildId;
  const userId = interaction.user.id;

  const existing = await getActiveSheetByUser(guildId, userId);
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
    await sendEphemeral(interaction, {
      content: `### Cadastro já existente\n<@${userId}>, você já possui um vínculo ativo na **${existing.houseName}** (${STATUS_LABELS[existing.status] || existing.status}).`,
      components,
    });
    return;
  }

  const playableHouses = await listPlayableHouses(guildId);
  const payload = buildPersonalPetitionSelectorPayload(playableHouses, { page: Number(initialPage) || 0 });
  await sendEphemeral(interaction, payload);
}

async function handlePetitionEphemeralPageButton(interaction, rawPage) {
  const playableHouses = await listPlayableHouses(interaction.guildId);
  const payload = buildPersonalPetitionSelectorPayload(playableHouses, { page: Number(rawPage) || 0 });
  await interaction.editReply(payload);
}

async function handleRpButton(interaction) {
  const parts = interaction.customId.split(':');
  const [, scope, action, arg1, arg2] = parts;

  if (scope === 'pet' && action === 'open') {
    await handlePetitionOpenButton(interaction, 0);
    return;
  }
  if (scope === 'pet' && action === 'epage') {
    await handlePetitionEphemeralPageButton(interaction, arg1);
    return;
  }
  if (scope === 'pet' && action === 'pick') {
    await handlePetitionPickButton(interaction, arg1);
    return;
  }
  if (scope === 'pet' && action === 'page') {
    await handlePetitionOpenButton(interaction, arg1);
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

  if (scope === 'pet' && action === 'select') {
    const selectedHouseId = interaction.values?.[0];
    if (!selectedHouseId) return;
    await handlePetitionPickButton(interaction, selectedHouseId);
    return;
  }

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
    try {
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
    } catch (error) {
      const current = await getSheetById(guildId, sheetId);
      if (current) {
        await sendEphemeral(interaction, buildSkillsEditorPayload(current, error.message));
      } else {
        throw error;
      }
    }
    return;
  }

  if (scope === 'wiz' && action === 'blessing-set') {
    const sheetId = arg1;
    const chosenId = interaction.values?.[0] || '__clear__';
    try {
      const updated = await saveBlessingStep({
        client: interaction.client,
        guild,
        userId: interaction.user.id,
        sheetId,
        blessingId: chosenId,
      });
      const payload = await buildBlessingEditorPayload(
        guildId,
        updated,
        updated.blessings.length > 0 ? 'Bênção inicial salva!' : 'Bênção removida.',
      );
      await sendEphemeral(interaction, payload);
    } catch (error) {
      const current = await getSheetById(guildId, sheetId);
      if (current) {
        const payload = await buildBlessingEditorPayload(guildId, current, error.message);
        await sendEphemeral(interaction, payload);
      } else {
        throw error;
      }
    }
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
  const [, scope, action, arg1] = parts;
  const guildId = interaction.guildId;
  const guild = interaction.guild || (await interaction.client.guilds.fetch(guildId));

  if (scope === 'wiz' && action === 'name-modal') {
    const characterName = interaction.fields.getTextInputValue('name');
    const updated = await saveNameStep({
      client: interaction.client,
      guild,
      userId: interaction.user.id,
      sheetId: arg1,
      characterName,
    });
    await sendEphemeral(
      interaction,
      updated.identity?.name
        ? `### Nome salvo!\nPersonagem definido como **${updated.identity.name}**.`
        : '### Nome limpo!\nO nome do personagem foi removido da ficha.',
    );
    return;
  }

  if (scope === 'wiz' && action === 'secrets-modal') {
    const secretsText = interaction.fields.getTextInputValue('secrets');
    const updated = await saveSecretsStep({
      client: interaction.client,
      guild,
      userId: interaction.user.id,
      sheetId: arg1,
      secretsText,
    });
    await sendEphemeral(
      interaction,
      updated.secrets
        ? '### Segredos salvos!\nSeus segredos foram atualizados na ficha (você ainda pode editá-los até a aprovação).'
        : '### Segredos limpos!\nO campo de segredos foi esvaziado na sua ficha.',
    );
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
