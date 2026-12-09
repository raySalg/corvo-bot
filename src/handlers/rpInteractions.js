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
const { listPlayableHouses, getRpHouseById, hasAvailableSlot } = require('../services/rpHouses');
const { getGuildRpConfig } = require('../services/rpConfigService');
const {
  getActiveSheetByUser,
  getSheetById,
  listPendingQueue,
  buildSheetSummaryEmbed,
  buildCharacterPanelPayload,
  openPetition,
  saveIdentityStep,
  saveClassificationField,
  saveAttributesStep,
  previewStoryCapture,
  confirmStorySnapshot,
  submitSheetForReview,
  approveSheet,
  requestSheetChanges,
  rejectSheet,
  requestPlayerRevision,
  resetPlayerSheet,
} = require('../services/rpSheetService');
const {
  SHEET_STATUSES,
  STATUS_LABELS,
  WIZARD_STEPS,
  STEP_LABELS,
  PLAYER_TITLES,
  RANKS,
  ARCHETYPES,
  getRegionLabel,
  getTitleSpec,
  encodeStepsToShortCsv,
  decodeShortCsvToSteps,
  parseAttributesInputLine,
} = require('../constants/rpRules');

function buildHouseSelectPayload(houses, mode, regionFilter = null) {
  const filtered = regionFilter
    ? houses.filter((h) => h.regionId === regionFilter)
    : houses;

  if (filtered.length === 0) {
    return {
      content: '### Nenhuma casa disponível\nNão há casas jogáveis com vagas abertas nesta seleção.',
    };
  }

  if (!regionFilter && filtered.length > 25) {
    const regionCounts = new Map();
    for (const house of filtered) {
      regionCounts.set(house.regionId, (regionCounts.get(house.regionId) || 0) + 1);
    }
    const regionOptions = [...regionCounts.entries()].slice(0, 25).map(([regionId, count]) => ({
      label: getRegionLabel(regionId).slice(0, 100),
      value: regionId,
      description: `${count} casa(s) jogável(is) com vaga aberta`.slice(0, 100),
    }));

    const select = new StringSelectMenuBuilder()
      .setCustomId(`rp:pet:region:${mode}`)
      .setPlaceholder('1/2 — Selecione a região do mapa...')
      .addOptions(regionOptions);

    return {
      content:
        mode === 'import'
          ? '### Importar Ficha Antiga\nEscolha primeiro a **região** da sua Casa jogável:'
          : '### Abrir Petição\nEscolha primeiro a **região** da Casa jogável desejada:',
      components: [new ActionRowBuilder().addComponents(select)],
    };
  }

  const options = filtered.slice(0, 25).map((house) => {
    const slotsLabel = house.maxSlots > 0 ? `${house.occupiedCount}/${house.maxSlots} vagas` : 'Vagas abertas';
    const approval = house.requiresApproval ? ' • Requer aprovação' : ' • Aprovação imediata';
    return {
      label: house.name.slice(0, 100),
      value: house.id,
      description: `${getRegionLabel(house.regionId)} • ${slotsLabel}${approval}`.slice(0, 100),
    };
  });

  const select = new StringSelectMenuBuilder()
    .setCustomId(`rp:pet:house:${mode}`)
    .setPlaceholder('Selecione uma Casa jogável...')
    .addOptions(options);

  return {
    content:
      mode === 'import'
        ? '### Importar Ficha Antiga\nSelecione a Casa jogável para migrar seu personagem:'
        : '### Abrir Petição\nSelecione uma Casa jogável com vaga disponível:',
    components: [new ActionRowBuilder().addComponents(select)],
  };
}

function buildClassificationSelectorsPayload(sheet) {
  const titleSelect = new StringSelectMenuBuilder()
    .setCustomId(`rp:wiz:cls-title:${sheet.id}`)
    .setPlaceholder('Selecione o Título do personagem...')
    .addOptions(
      PLAYER_TITLES.map((t) => ({
        label: t.label,
        value: t.id,
        description: `Teto ${t.pointCap} pts • máx. ${t.maxPerAttr} por atributo`,
        default: sheet.classification?.title === t.id,
      })),
    );

  const rankSelect = new StringSelectMenuBuilder()
    .setCustomId(`rp:wiz:cls-rank:${sheet.id}`)
    .setPlaceholder('Selecione o Rank...')
    .addOptions(
      RANKS.map((r) => ({
        label: r,
        value: r,
        default: sheet.classification?.rank === r,
      })),
    );

  const archSelect = new StringSelectMenuBuilder()
    .setCustomId(`rp:wiz:cls-arch:${sheet.id}`)
    .setPlaceholder('Selecione o Arquétipo...')
    .addOptions(
      ARCHETYPES.map((a) => ({
        label: a,
        value: a,
        default: sheet.classification?.archetype === a,
      })),
    );

  return {
    content: [
      '### 2. Classificação do Personagem',
      `• **Título atual:** ${sheet.classification?.title || '—'}`,
      `• **Rank atual:** ${sheet.classification?.rank || '—'}`,
      `• **Arquétipo atual:** ${sheet.classification?.archetype || '—'}`,
      '',
      '_Cada seleção salva automaticamente. Títulos reais/soberanos são atribuídos exclusivamente pela Staff._',
    ].join('\n'),
    components: [
      new ActionRowBuilder().addComponents(titleSelect),
      new ActionRowBuilder().addComponents(rankSelect),
      new ActionRowBuilder().addComponents(archSelect),
    ],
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
      .setTitle('📋 Fila de Triagem RP')
      .setDescription('Nenhuma pendência no momento. Todas as petições, fichas e revisões estão em dia!')
      .setTimestamp();
    return { embeds: [embed], components: [new ActionRowBuilder().addComponents(refreshBtn)] };
  }

  const counts = {
    petitions: queue.filter((s) => s.status === SHEET_STATUSES.PETICAO_PENDENTE).length,
    sheets: queue.filter((s) => s.status === SHEET_STATUSES.EM_ANALISE).length,
    revisions: queue.filter((s) => s.status === SHEET_STATUSES.EM_REVISAO).length,
  };

  const tagFor = (status) => {
    if (status === SHEET_STATUSES.PETICAO_PENDENTE) return '[PETIÇÃO]';
    if (status === SHEET_STATUSES.EM_REVISAO) return '[REVISÃO]';
    return '[FICHA]';
  };

  const options = queue.slice(0, 25).map((sheet) => ({
    label: `${tagFor(sheet.status)} ${sheet.identity?.name || 'Sem nome'}`.slice(0, 100),
    value: sheet.id,
    description: `${sheet.houseName}${sheet.protocol ? ` • ${sheet.protocol}` : ''}`.slice(0, 100),
  }));

  const select = new StringSelectMenuBuilder()
    .setCustomId('rp:triage:select')
    .setPlaceholder('Selecione uma pendência para analisar...')
    .addOptions(options);

  const embed = new EmbedBuilder()
    .setColor(0xd99b26)
    .setTitle(`📋 Fila de Triagem RP (${queue.length} pendente${queue.length === 1 ? '' : 's'})`)
    .setDescription(
      [
        `• **Petições Restritas:** ${counts.petitions}`,
        `• **Fichas para Análise:** ${counts.sheets}`,
        `• **Revisões Pós-Aprovação:** ${counts.revisions}`,
        '',
        'Selecione um item abaixo para visualizar a ficha completa e decidir em 1 clique.',
      ].join('\n'),
    )
    .setTimestamp();

  return {
    embeds: [embed],
    components: [
      new ActionRowBuilder().addComponents(select),
      new ActionRowBuilder().addComponents(refreshBtn),
    ],
  };
}

function buildTriageActionRow(sheet) {
  const canRequestChanges = sheet.status === SHEET_STATUSES.EM_ANALISE;
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`rp:triage:approve:${sheet.id}`)
      .setLabel('Aprovar')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`rp:triage:changes:${sheet.id}`)
      .setLabel('Pedir Alterações')
      .setStyle(ButtonStyle.Primary)
      .setDisabled(!canRequestChanges),
    new ButtonBuilder()
      .setCustomId(`rp:triage:reject:${sheet.id}`)
      .setLabel('Reprovar')
      .setStyle(ButtonStyle.Danger),
  );
}

async function handleStartPanelButton(interaction, action) {
  const guildId = interaction.guildId;
  const userId = interaction.user.id;

  if (action === 'petition' || action === 'import') {
    const existing = await getActiveSheetByUser(guildId, userId);
    if (existing) {
      const components = existing.threadId
        ? [
            new ActionRowBuilder().addComponents(
              new ButtonBuilder()
                .setStyle(ButtonStyle.Link)
                .setLabel('Ir para meu tópico')
                .setURL(`https://discord.com/channels/${guildId}/${existing.threadId}`),
            ),
          ]
        : [];
      await sendEphemeral(interaction, {
        content: `### Cadastro já existente\nVocê já possui **${existing.identity?.name || 'um cadastro'}** na **${existing.houseName}** (${STATUS_LABELS[existing.status] || existing.status}).`,
        components,
      });
      return;
    }

    const playable = await listPlayableHouses(guildId);
    const available = playable.filter(hasAvailableSlot);
    const payload = buildHouseSelectPayload(available, action === 'import' ? 'import' : 'new');
    await sendEphemeral(interaction, payload);
    return;
  }

  if (action === 'status') {
    const sheet = await getActiveSheetByUser(guildId, userId);
    if (!sheet) {
      await sendEphemeral(
        interaction,
        '### Sem cadastro ativo\nVocê ainda não possui nenhuma petição ou ficha ativa. Clique em **Abrir Petição** para começar.',
      );
      return;
    }

    const lines = [
      `**Personagem:** ${sheet.identity?.name || '—'}`,
      `**Casa:** ${sheet.houseName}`,
      `**Status:** ${STATUS_LABELS[sheet.status] || sheet.status}`,
      sheet.protocol ? `**Protocolo:** \`${sheet.protocol}\`` : null,
      sheet.reservationExpiresAt
        ? `**Prazo (TTL):** <t:${Math.floor(sheet.reservationExpiresAt.getTime() / 1000)}:R>`
        : null,
    ].filter(Boolean);

    const components = sheet.threadId
      ? [
          new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setStyle(ButtonStyle.Link)
              .setLabel('Abrir meu tópico privado')
              .setURL(`https://discord.com/channels/${guildId}/${sheet.threadId}`),
          ),
        ]
      : [];

    await sendEphemeral(interaction, {
      embeds: [
        new EmbedBuilder()
          .setColor(0x5865f2)
          .setTitle('📌 Meu Cadastro')
          .setDescription(lines.join('\n'))
          .setTimestamp(),
      ],
      components,
    });
    return;
  }

  if (action === 'character') {
    const sheet = await getActiveSheetByUser(guildId, userId);
    if (!sheet) {
      await sendEphemeral(interaction, '### Sem personagem\nVocê ainda não possui uma ficha cadastrada.');
      return;
    }
    const [house, config] = await Promise.all([
      getRpHouseById(guildId, sheet.houseId),
      getGuildRpConfig(guildId),
    ]);
    await sendEphemeral(interaction, buildCharacterPanelPayload(sheet, house, config));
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
    const modal = new ModalBuilder()
      .setCustomId(`rp:wiz:id-modal:${sheet.id}`)
      .setTitle('1. Identidade do Personagem');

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
          .setLabel('Idade (12 a 120)')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(3)
          .setValue(sheet.identity?.age ? String(sheet.identity.age) : ''),
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('region')
          .setLabel('Região de origem')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(80)
          .setValue(sheet.identity?.region || ''),
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('religion')
          .setLabel('Religião')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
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

    await interaction.showModal(modal);
    return;
  }

  if (action === 'cls') {
    await sendEphemeral(interaction, buildClassificationSelectorsPayload(sheet));
    return;
  }

  if (action === 'attr') {
    const titleSpec = getTitleSpec(sheet.classification?.title);
    if (!titleSpec) {
      await sendEphemeral(
        interaction,
        '### Defina seu Título primeiro\nAbra a etapa **2. Classificação** e selecione seu **Título** antes de distribuir os atributos.',
      );
      return;
    }

    const modal = new ModalBuilder()
      .setCustomId(`rp:wiz:attr-modal:${sheet.id}`)
      .setTitle(`3. Atributos (${titleSpec.pointCap} pts • máx ${titleSpec.maxPerAttr})`.slice(0, 45));

    const buildAttrInput = (id, label, value) =>
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId(id)
          .setLabel(`${label} (1 a ${titleSpec.maxPerAttr})`)
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(2)
          .setValue(value > 0 ? String(value) : ''),
      );

    modal.addComponents(
      buildAttrInput('martial', 'Marcialidade', sheet.attributes?.martial || 0),
      buildAttrInput('intrigue', 'Intriga', sheet.attributes?.intrigue || 0),
      buildAttrInput('diplomacy', 'Diplomacia', sheet.attributes?.diplomacy || 0),
      buildAttrInput('vigor', 'Vigor', sheet.attributes?.vigor || 0),
      buildAttrInput('erudition', 'Erudição', sheet.attributes?.erudition || 0),
    );

    await interaction.showModal(modal);
    return;
  }

  if (action === 'story') {
    const capture = await previewStoryCapture({ guild: interaction.guild, userId, sheetId });
    const excerpt =
      capture.text.length > 1500
        ? `${capture.text.slice(0, 1500)}...\n\n_(prévia truncada — ${capture.charCount} caracteres capturados de ${capture.messageIds.length} mensagem(ns))_`
        : capture.text || '_Nenhuma mensagem narrativa sua encontrada no tópico._';

    const embed = new EmbedBuilder()
      .setColor(capture.valid ? 0x2e8b57 : 0xd9534f)
      .setTitle('📖 Prévia da História Capturada do Tópico')
      .setDescription(excerpt.slice(0, 4096))
      .addFields({
        name: 'Validação',
        value: capture.valid
          ? `✅ Válida (${capture.charCount} caracteres • ${capture.messageIds.length} mensagem(ns)). Clique abaixo para salvar o snapshot imutável.`
          : `❌ ${capture.errors.join('\n')}`,
      });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`rp:wiz:story-confirm:${sheet.id}`)
        .setLabel('Confirmar e Salvar História')
        .setStyle(ButtonStyle.Success)
        .setDisabled(!capture.valid),
    );

    await sendEphemeral(interaction, { embeds: [embed], components: [row] });
    return;
  }

  if (action === 'story-confirm') {
    const { capture } = await confirmStorySnapshot({
      client: interaction.client,
      guild: interaction.guild,
      userId,
      sheetId,
    });
    await sendEphemeral(
      interaction,
      `### História salva\nSnapshot imutável salvo com **${capture.charCount} caracteres** (${capture.messageIds.length} mensagem(ns)).`,
    );
    return;
  }

  if (action === 'submit') {
    const updated = await submitSheetForReview({
      client: interaction.client,
      guild: interaction.guild,
      userId,
      sheetId,
    });
    await sendEphemeral(
      interaction,
      `### Ficha entregue com sucesso!\n**Protocolo:** \`${updated.protocol}\`\nSeu tópico foi colocado em modo somente leitura enquanto a Staff realiza a análise.`,
    );
  }
}

async function handleTriageButton(interaction, action, sheetId) {
  if (!(await requireRoleManager(interaction))) return;

  if (action === 'refresh') {
    const payload = await buildQueuePanelPayload(interaction.guildId);
    await sendEphemeral(interaction, payload);
    return;
  }

  if (action === 'approve') {
    const { sheet } = await approveSheet({
      client: interaction.client,
      guild: interaction.guild,
      actorId: interaction.user.id,
      sheetId,
    });
    await sendEphemeral(
      interaction,
      `### Aprovado!\n**${sheet.identity?.name || 'Personagem'}** (<@${sheet.userId}>) atualizado para **${STATUS_LABELS[sheet.status] || sheet.status}**.`,
    );
    return;
  }

  if (action === 'changes') {
    const select = new StringSelectMenuBuilder()
      .setCustomId(`rp:triage:changes-steps:${sheetId}`)
      .setPlaceholder('Selecione quais etapas precisam de ajustes...')
      .setMinValues(1)
      .setMaxValues(WIZARD_STEPS.length)
      .addOptions(
        WIZARD_STEPS.map((step) => ({
          label: STEP_LABELS[step],
          value: step,
        })),
      );

    await sendEphemeral(interaction, {
      content: '### Pedir Alterações\nSelecione **apenas as etapas com pendências** (somente elas serão destravadas para o jogador):',
      components: [new ActionRowBuilder().addComponents(select)],
    });
    return;
  }

  if (action === 'reject') {
    const modal = new ModalBuilder()
      .setCustomId(`rp:triage:reject-modal:${sheetId}`)
      .setTitle('Reprovar Ficha / Petição');

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('reason')
          .setLabel('Justificativa da reprovação')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
          .setMinLength(5)
          .setMaxLength(1000),
      ),
    );

    await interaction.showModal(modal);
  }
}

async function handleRevisionButton(interaction, sheetId) {
  const sheet = await getSheetById(interaction.guildId, sheetId);
  if (!sheet || sheet.userId !== interaction.user.id) {
    await sendEphemeral(interaction, '### Acesso negado\nVocê só pode revisar o seu próprio personagem.');
    return;
  }
  if (sheet.status !== SHEET_STATUSES.ATIVA) {
    await sendEphemeral(interaction, '### Indisponível\nApenas fichas ATIVAS podem abrir solicitação de revisão.');
    return;
  }

  const titleSpec = getTitleSpec(sheet.classification?.title);
  const currentAttrLine = [
    sheet.attributes.martial,
    sheet.attributes.intrigue,
    sheet.attributes.diplomacy,
    sheet.attributes.vigor,
    sheet.attributes.erudition,
  ].join('/');

  const modal = new ModalBuilder()
    .setCustomId(`rp:rev:modal:${sheet.id}`)
    .setTitle('Solicitar Revisão de Ficha');

  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('name')
        .setLabel('Nome (deixe igual para manter)')
        .setStyle(TextInputStyle.Short)
        .setRequired(false)
        .setMaxLength(80)
        .setValue(sheet.identity?.name || ''),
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
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('attributes')
        .setLabel(`Atributos M/I/D/V/E (teto ${titleSpec?.pointCap || 0})`)
        .setStyle(TextInputStyle.Short)
        .setRequired(false)
        .setMaxLength(20)
        .setValue(currentAttrLine),
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('storyAddendum')
        .setLabel('Adendo de história (opcional)')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(false)
        .setMaxLength(1500),
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('reason')
        .setLabel('Motivo da revisão')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(300),
    ),
  );

  await interaction.showModal(modal);
}

async function handleAdminButton(interaction, action, targetUserId, archiveFlag) {
  if (!(await requireRoleManager(interaction))) return;

  if (action === 'reset-cancel') {
    await sendEphemeral(interaction, '### Reset cancelado\nNenhuma alteração foi feita.');
    return;
  }

  if (action === 'reset-confirm') {
    const archiveToPast = archiveFlag !== '0';
    const updated = await resetPlayerSheet({
      client: interaction.client,
      guild: interaction.guild,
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

  if (scope === 'start') {
    await handleStartPanelButton(interaction, action);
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
  if (scope === 'rev' && action === 'open') {
    await handleRevisionButton(interaction, arg1);
    return;
  }
  if (scope === 'admin') {
    await handleAdminButton(interaction, action, arg1, arg2);
    return;
  }

  await sendEphemeral(interaction, '### Ação desconhecida\nEste botão não é mais reconhecido.');
}

async function handleRpSelectMenu(interaction) {
  const parts = interaction.customId.split(':');
  const [, scope, action, arg1] = parts;
  const guildId = interaction.guildId;
  const selected = interaction.values?.[0];

  if (scope === 'pet' && action === 'region') {
    const mode = arg1 || 'new';
    const playable = await listPlayableHouses(guildId);
    const available = playable.filter(hasAvailableSlot);
    await sendEphemeral(interaction, buildHouseSelectPayload(available, mode, selected));
    return;
  }

  if (scope === 'pet' && action === 'house') {
    const mode = arg1 || 'new';
    const house = await getRpHouseById(guildId, selected);
    if (!house || !house.playable || !hasAvailableSlot(house)) {
      await sendEphemeral(
        interaction,
        '### Casa indisponível\nEsta casa não está mais disponível ou teve sua última vaga preenchida.',
      );
      return;
    }

    const modal = new ModalBuilder()
      .setCustomId(`rp:pet:modal:${mode}:${house.id}`)
      .setTitle(`Petição — ${house.name}`.slice(0, 45));

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('characterName')
          .setLabel('Nome do Personagem')
          .setStyle(TextInputStyle.Short)
          .setPlaceholder('Ex.: Daemon Plumm')
          .setRequired(true)
          .setMinLength(2)
          .setMaxLength(80),
      ),
    );

    await interaction.showModal(modal);
    return;
  }

  if (scope === 'wiz' && (action === 'cls-title' || action === 'cls-rank' || action === 'cls-arch')) {
    const fieldMap = {
      'cls-title': 'title',
      'cls-rank': 'rank',
      'cls-arch': 'archetype',
    };
    const updated = await saveClassificationField({
      client: interaction.client,
      guild: interaction.guild,
      userId: interaction.user.id,
      sheetId: arg1,
      field: fieldMap[action],
      value: selected,
      allowStaffOnly: false,
    });
    await sendEphemeral(interaction, buildClassificationSelectorsPayload(updated));
    return;
  }

  if (scope === 'triage' && action === 'select') {
    if (!(await requireRoleManager(interaction))) return;
    const sheet = await getSheetById(guildId, selected);
    if (!sheet) {
      await sendEphemeral(interaction, '### Erro\nPendência não encontrada.');
      return;
    }
    const [house, config] = await Promise.all([
      getRpHouseById(guildId, sheet.houseId),
      getGuildRpConfig(guildId),
    ]);
    const embed = buildSheetSummaryEmbed(sheet, house, config, {
      includeStoryPreview: true,
      includeRevisionDiff: true,
    });
    await sendEphemeral(interaction, {
      embeds: [embed],
      components: [buildTriageActionRow(sheet)],
    });
    return;
  }

  if (scope === 'triage' && action === 'changes-steps') {
    if (!(await requireRoleManager(interaction))) return;
    const shortCsv = encodeStepsToShortCsv(interaction.values || []);
    const modal = new ModalBuilder()
      .setCustomId(`rp:triage:changes-feedback:${arg1}:${shortCsv}`)
      .setTitle('Parecer — Pedir Alterações');

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('feedback')
          .setLabel('Descreva o que o jogador precisa corrigir')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
          .setMinLength(5)
          .setMaxLength(1500),
      ),
    );

    await interaction.showModal(modal);
    return;
  }

  await sendEphemeral(interaction, '### Menu desconhecido\nEsta seleção não é mais reconhecida.');
}

async function handleRpModalSubmit(interaction) {
  const parts = interaction.customId.split(':');
  const [, scope, action, arg1, arg2] = parts;

  if (scope === 'pet' && action === 'modal') {
    const mode = arg1;
    const houseId = arg2;
    const characterName = interaction.fields.getTextInputValue('characterName');
    const { sheet, house, thread } = await openPetition({
      client: interaction.client,
      guild: interaction.guild,
      userId: interaction.user.id,
      houseId,
      characterName,
      isImported: mode === 'import',
    });

    if (sheet.status === SHEET_STATUSES.PETICAO_PENDENTE) {
      await sendEphemeral(
        interaction,
        `### Petição enviada para aprovação!\nA **${house.name}** exige aprovação prévia da Staff. Sua vaga foi reservada e você será avisado assim que a análise for concluída.`,
      );
      return;
    }

    const components = thread
      ? [
          new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setStyle(ButtonStyle.Link)
              .setLabel('Ir para meu tópico de ficha')
              .setURL(`https://discord.com/channels/${interaction.guildId}/${thread.id}`),
          ),
        ]
      : [];

    await sendEphemeral(interaction, {
      content: `### Petição aprovada automaticamente!\nSua vaga na **${house.name}** foi reservada para **${sheet.identity.name}**. Complete as 4 etapas no seu tópico privado.`,
      components,
    });
    return;
  }

  if (scope === 'wiz' && action === 'id-modal') {
    const updated = await saveIdentityStep({
      client: interaction.client,
      guild: interaction.guild,
      userId: interaction.user.id,
      sheetId: arg1,
      identityInput: {
        name: interaction.fields.getTextInputValue('name'),
        age: Number(interaction.fields.getTextInputValue('age')),
        region: interaction.fields.getTextInputValue('region'),
        religion: interaction.fields.getTextInputValue('religion'),
        epithet: interaction.fields.getTextInputValue('epithet'),
      },
    });
    await sendEphemeral(
      interaction,
      `### Identidade salva!\n**${updated.identity.name}** (${updated.identity.age} anos • ${updated.identity.region} • ${updated.identity.religion}).`,
    );
    return;
  }

  if (scope === 'wiz' && action === 'attr-modal') {
    const { total, pointCap } = await saveAttributesStep({
      client: interaction.client,
      guild: interaction.guild,
      userId: interaction.user.id,
      sheetId: arg1,
      attributesInput: {
        martial: Number(interaction.fields.getTextInputValue('martial')),
        intrigue: Number(interaction.fields.getTextInputValue('intrigue')),
        diplomacy: Number(interaction.fields.getTextInputValue('diplomacy')),
        vigor: Number(interaction.fields.getTextInputValue('vigor')),
        erudition: Number(interaction.fields.getTextInputValue('erudition')),
      },
    });
    await sendEphemeral(
      interaction,
      `### Atributos salvos!\nDistribuição validada: **${total}/${pointCap} pontos**.`,
    );
    return;
  }

  if (scope === 'triage' && action === 'changes-feedback') {
    if (!(await requireRoleManager(interaction))) return;
    const errorSteps = decodeShortCsvToSteps(arg2);
    const feedback = interaction.fields.getTextInputValue('feedback');
    const updated = await requestSheetChanges({
      client: interaction.client,
      guild: interaction.guild,
      actorId: interaction.user.id,
      sheetId: arg1,
      errorSteps,
      feedback,
    });
    await sendEphemeral(
      interaction,
      `### Alterações solicitadas\nO jogador <@${updated.userId}> foi notificado e apenas as etapas **${errorSteps.map((s) => STEP_LABELS[s]).join(', ')}** foram destravadas.`,
    );
    return;
  }

  if (scope === 'triage' && action === 'reject-modal') {
    if (!(await requireRoleManager(interaction))) return;
    const reason = interaction.fields.getTextInputValue('reason');
    const updated = await rejectSheet({
      client: interaction.client,
      guild: interaction.guild,
      actorId: interaction.user.id,
      sheetId: arg1,
      reason,
    });
    await sendEphemeral(
      interaction,
      `### Reprovado\nAção concluída para <@${updated.userId}> (**${updated.identity?.name || 'Sem nome'}**). Status atual: **${STATUS_LABELS[updated.status] || updated.status}**.`,
    );
    return;
  }

  if (scope === 'rev' && action === 'modal') {
    const name = interaction.fields.getTextInputValue('name').trim();
    const epithet = interaction.fields.getTextInputValue('epithet').trim();
    const attrRaw = interaction.fields.getTextInputValue('attributes').trim();
    const storyAddendum = interaction.fields.getTextInputValue('storyAddendum').trim();
    const reason = interaction.fields.getTextInputValue('reason').trim();

    let proposedAttributes = null;
    if (attrRaw) {
      proposedAttributes = parseAttributesInputLine(attrRaw);
      if (!proposedAttributes) {
        await sendEphemeral(
          interaction,
          '### Formato inválido\nInforme os 5 atributos separados por `/` (ex.: `6/5/5/4/4` para Marcialidade/Intriga/Diplomacia/Vigor/Erudição).',
        );
        return;
      }
    }

    const updated = await requestPlayerRevision({
      client: interaction.client,
      guild: interaction.guild,
      userId: interaction.user.id,
      sheetId: arg1,
      proposedIdentity: { name: name || undefined, epithet },
      proposedAttributes,
      proposedStoryText: storyAddendum,
      reason,
    });

    await sendEphemeral(
      interaction,
      `### Revisão enviada à Staff!\nSua ficha continua **ativa** enquanto a Staff analisa o *diff*:\n\n${updated.pendingRevision?.diffSummary || ''}`,
    );
    return;
  }

  await sendEphemeral(interaction, '### Formulário desconhecido\nEste formulário não é mais reconhecido.');
}

module.exports = {
  buildQueuePanelPayload,
  handleRpButton,
  handleRpSelectMenu,
  handleRpModalSubmit,
};
