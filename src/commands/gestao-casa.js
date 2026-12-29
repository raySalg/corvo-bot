const {
  SlashCommandBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');
const { sendEphemeral } = require('../utils/interactionReply');
const { listRpHouses } = require('../services/rpHouses');
const { hasSheetApproverPermission } = require('../services/rpConfigService');
const {
  checkSovereignAuthorization,
  getExpectedAttributeBudget,
  resolveHouseForMember,
  getHouseManagementRecord,
  buildFormattedSheetForHouse,
  ensureHouseManagementThread,
  updateHouseAttributes,
  submitInitialHouseSheet,
  validateInitialHouseSheet,
  reopenInitialHouseSheet,
  staffAdjustHouseAttributes,
  investHouseAttribute,
  buyHouseShips,
  updateHouseTroops,
  updateHouseEconomy,
  closeHouseWeek,
} = require('../services/rpHouseManagement');
const {
  MAX_WEEKLY_INVESTMENT_POINTS,
  SHIP_ACQUISITION_COST,
  ATTRIBUTE_LABELS,
  ATTR_KEY_ALIASES,
  parsePtNumber,
  parsePtBoolean,
  formatGold,
  formatInt,
} = require('../constants/houseManagementRules');

function buildFooterNote({ board, guildId = '', extraNotes = [] }) {
  const notes = [...extraNotes.filter(Boolean)];
  if (board?.created && board?.channelId) {
    notes.push(
      `Tópico privado da gestão criado automaticamente em <#${board.channelId}>${guildId ? ` (https://discord.com/channels/${guildId}/${board.channelId})` : ''}.`,
    );
  } else if (board?.updated && board?.channelId) {
    notes.push(`Tópico privado de gestão atualizado automaticamente em <#${board.channelId}>.`);
  } else if (board?.error) {
    notes.push(board.error);
  } else if (board?.missingChannel) {
    notes.push(
      'Canal de tópicos de gestão não definido ainda (peça à Staff para configurar `chat_gestao_casas` em `/configurar-fichas sistema`).',
    );
  }
  return notes.length ? `\n\n> ${notes.join('\n> ')}` : '';
}

function buildPanelActionRows(house, record, metrics, { isSovereign = false, isStaff = false } = {}) {
  const rows = [];
  const expectedBudget = getExpectedAttributeBudget(record);
  const exactBudget = metrics.totalAtributos === expectedBudget;

  if (isSovereign) {
    if (!record.initialValidated) {
      // Fase 1: Ficha Inicial da Casa
      rows.push(
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:attrs1:${house.id}`)
            .setLabel('📊 Atributos (1/2)')
            .setStyle(ButtonStyle.Primary),
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:attrs2:${house.id}`)
            .setLabel('📊 Atributos (2/2)')
            .setStyle(ButtonStyle.Primary),
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:mob:${house.id}`)
            .setLabel('⚔️ Mobilizadas & Navios')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:naomob:${house.id}`)
            .setLabel('🛡️ Não Mobilizadas')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:eco:${house.id}`)
            .setLabel('💰 Tesouro Inicial')
            .setStyle(ButtonStyle.Secondary),
        ),
      );

      const submitLabel = exactBudget
        ? record.initialSubmitted
          ? '⏳ Reenviar Ficha Inicial p/ Staff'
          : '✅ Enviar Ficha Inicial p/ Staff'
        : `Complete ${expectedBudget} pts (${metrics.totalAtributos}/${expectedBudget})`;

      rows.push(
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:submit-initial:${house.id}`)
            .setLabel(submitLabel.slice(0, 80))
            .setStyle(ButtonStyle.Success)
            .setDisabled(!exactBudget),
        ),
      );
    } else {
      // Fase 2: Atualização Semanal
      const weeklyUsed = record.weeklyInvestedPoints || 0;
      const canInvest =
        weeklyUsed < MAX_WEEKLY_INVESTMENT_POINTS &&
        record.tesouro >= 0 &&
        metrics.saldoSemanal >= 0;

      rows.push(
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:invest:${house.id}`)
            .setLabel(`📈 Investir (${weeklyUsed}/${MAX_WEEKLY_INVESTMENT_POINTS})`)
            .setStyle(ButtonStyle.Success)
            .setDisabled(!canInvest),
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:ships:${house.id}`)
            .setLabel('🚢 Comprar Navios')
            .setStyle(ButtonStyle.Primary),
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:mob:${house.id}`)
            .setLabel('⚔️ Mobilizadas')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:naomob:${house.id}`)
            .setLabel('🛡️ Não Mobilizadas')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:eco:${house.id}`)
            .setLabel('💰 Economia Semanal')
            .setStyle(ButtonStyle.Secondary),
        ),
      );

      rows.push(
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:close-week:${house.id}`)
            .setLabel('📅 Fechar Semana')
            .setStyle(ButtonStyle.Success),
        ),
      );
    }
  }

  if (isStaff) {
    const staffButtons = [];
    if (!record.initialValidated) {
      staffButtons.push(
        new ButtonBuilder()
          .setCustomId(`gestao-casa:btn:staff-validate:${house.id}`)
          .setLabel('✅ Validar Ficha Inicial (Staff)')
          .setStyle(ButtonStyle.Success)
          .setDisabled(!exactBudget),
      );
    } else {
      staffButtons.push(
        new ButtonBuilder()
          .setCustomId(`gestao-casa:btn:staff-reopen:${house.id}`)
          .setLabel('🔓 Reabrir Ficha Inicial (Staff)')
          .setStyle(ButtonStyle.Secondary),
      );
    }
    staffButtons.push(
      new ButtonBuilder()
        .setCustomId(`gestao-casa:btn:staff-attrs:${house.id}`)
        .setLabel('🛠️ Ajustar INF/TER/Atributos (Staff)')
        .setStyle(ButtonStyle.Danger),
    );
    rows.push(new ActionRowBuilder().addComponents(...staffButtons));
  }

  return rows;
}

function shortInput(customId, label, value, { required = true, maxLength = 20, placeholder = '' } = {}) {
  const input = new TextInputBuilder()
    .setCustomId(customId)
    .setLabel(label.slice(0, 45))
    .setStyle(TextInputStyle.Short)
    .setRequired(required)
    .setMaxLength(maxLength);
  if (value !== undefined && value !== null && String(value) !== '') {
    input.setValue(String(value).slice(0, maxLength));
  }
  if (placeholder) input.setPlaceholder(placeholder.slice(0, 100));
  return new ActionRowBuilder().addComponents(input);
}

function buildSectionModal(section, house, record) {
  const titlePrefix = house.name.slice(0, 22);

  if (section === 'attrs1') {
    return new ModalBuilder()
      .setCustomId(`gestao-casa:modal:attrs1:${house.id}`)
      .setTitle(`Ficha Inicial 1/2 — ${titlePrefix}`.slice(0, 45))
      .addComponents(
        shortInput('defesa', 'Defesa (0 a 100)', record.defesa, { maxLength: 5 }),
        shortInput('influencia', 'Influência (0 a 100)', record.influencia, { maxLength: 5 }),
        shortInput('lei', 'Lei (0 a 100)', record.lei, { maxLength: 5 }),
        shortInput('terras', 'Terras (0 a 100)', record.terras, { maxLength: 5 }),
      );
  }

  if (section === 'attrs2') {
    return new ModalBuilder()
      .setCustomId(`gestao-casa:modal:attrs2:${house.id}`)
      .setTitle(`Ficha Inicial 2/2 — ${titlePrefix}`.slice(0, 45))
      .addComponents(
        shortInput('populacao', 'População (0 a 100)', record.populacao, { maxLength: 5 }),
        shortInput('poder', 'Poder (0 a 100 | máximo = População)', record.poder, { maxLength: 5 }),
        shortInput('riqueza', 'Riqueza (0 a 100)', record.riqueza, { maxLength: 5 }),
      );
  }

  if (section === 'mob') {
    const components = [
      shortInput('infantariaMob', 'Infantaria mobilizada', record.infantariaMob, { maxLength: 10 }),
      shortInput('arqueirosMob', 'Arqueiros mobilizados', record.arqueirosMob, { maxLength: 10 }),
      shortInput('cavalariaMob', 'Cavalaria mobilizada', record.cavalariaMob, { maxLength: 10 }),
      shortInput('marinheirosMob', 'Marinheiros mobilizados', record.marinheirosMob, { maxLength: 10 }),
    ];
    if (!record.initialValidated) {
      components.push(shortInput('navios', 'Navios iniciais (500 dragões/semana cada)', record.navios, { maxLength: 8 }));
    }
    return new ModalBuilder()
      .setCustomId(`gestao-casa:modal:mob:${house.id}`)
      .setTitle(`Mobilizadas — ${titlePrefix}`.slice(0, 45))
      .addComponents(...components);
  }

  if (section === 'naomob') {
    return new ModalBuilder()
      .setCustomId(`gestao-casa:modal:naomob:${house.id}`)
      .setTitle(`Não Mobilizadas — ${titlePrefix}`.slice(0, 45))
      .addComponents(
        shortInput('infantariaNaoMob', 'Infantaria não mobilizada', record.infantariaNaoMob, { maxLength: 10 }),
        shortInput('arqueirosNaoMob', 'Arqueiros não mobilizados', record.arqueirosNaoMob, { maxLength: 10 }),
        shortInput('cavalariaNaoMob', 'Cavalaria não mobilizada', record.cavalariaNaoMob, { maxLength: 10 }),
        shortInput('marinheirosNaoMob', 'Marinheiros não mobilizados', record.marinheirosNaoMob, { maxLength: 10 }),
      );
  }

  if (section === 'eco') {
    return new ModalBuilder()
      .setCustomId(`gestao-casa:modal:eco:${house.id}`)
      .setTitle(`${record.initialValidated ? 'Economia Semanal' : 'Tesouro Inicial'} — ${titlePrefix}`.slice(0, 45))
      .addComponents(
        shortInput('tesouro', 'Tesouro (dragões de ouro)', record.tesouro, { maxLength: 16 }),
        shortInput('bloqueioNaval', 'Bloqueio naval ≥3 dias? (Sim ou Não)', record.bloqueioNaval ? 'Sim' : 'Não', {
          maxLength: 10,
        }),
      );
  }

  if (section === 'invest') {
    const remaining = Math.max(0, MAX_WEEKLY_INVESTMENT_POINTS - (record.weeklyInvestedPoints || 0));
    return new ModalBuilder()
      .setCustomId(`gestao-casa:modal:invest:${house.id}`)
      .setTitle(`Investir Semanal — ${titlePrefix}`.slice(0, 45))
      .addComponents(
        shortInput('atributo', 'Atributo (Defesa, Lei, Poder, Pop, Riqueza)', '', {
          maxLength: 20,
          placeholder: 'Ex.: Defesa, Lei, Poder, População ou Riqueza',
        }),
        shortInput('pontos', `Pontos a investir (restam ${remaining}/2 esta semana)`, String(Math.min(1, remaining || 1)), {
          maxLength: 3,
        }),
      );
  }

  if (section === 'ships') {
    return new ModalBuilder()
      .setCustomId(`gestao-casa:modal:ships:${house.id}`)
      .setTitle(`Comprar Navios — ${titlePrefix}`.slice(0, 45))
      .addComponents(
        shortInput('quantidade', 'Quantidade de navios (10.000 dragões cada)', '1', {
          maxLength: 5,
          placeholder: 'Ex.: 1, 2, 5...',
        }),
      );
  }

  if (section === 'staff-attrs') {
    return new ModalBuilder()
      .setCustomId(`gestao-casa:modal:staff-attrs:${house.id}`)
      .setTitle(`Ajuste Staff — ${titlePrefix}`.slice(0, 45))
      .addComponents(
        shortInput('influencia', 'Influência (0 a 100 — narrativa Staff)', record.influencia, { maxLength: 5 }),
        shortInput('terras', 'Terras (0 a 100 — conquistas/concessões)', record.terras, { maxLength: 5 }),
        shortInput('defesa', 'Defesa (0 a 100)', record.defesa, { maxLength: 5 }),
        shortInput('lei', 'Lei (0 a 100)', record.lei, { maxLength: 5 }),
        shortInput('riqueza', 'Riqueza (0 a 100)', record.riqueza, { maxLength: 5 }),
      );
  }

  return null;
}

function parseIntField(raw, label, { min = 0, max = Number.MAX_SAFE_INTEGER, allowNegative = false } = {}) {
  const num = parsePtNumber(raw, { allowNegative });
  if (num === null || num < min || num > max) {
    throw Object.assign(
      new Error(`Valor inválido em **${label}**: \`${raw}\`${max < Number.MAX_SAFE_INTEGER ? ` (use entre ${min} e ${max})` : ''}.`),
      { status: 400 },
    );
  }
  return num;
}

function getMemberRoleIdSet(member) {
  return new Set(
    member?.roles?.cache ? [...member.roles.cache.keys()] : Array.isArray(member?.roles) ? member.roles : [],
  );
}

function buildPhaseHint(record, metrics, isSovereign) {
  const expectedBudget = getExpectedAttributeBudget(record);
  const notes = [];
  if (metrics.totalAtributos < expectedBudget) {
    notes.push(
      `⚠️ Cálculo de atributos incompleto: **${metrics.totalAtributos}/${expectedBudget} pontos** (faltam **${expectedBudget - metrics.totalAtributos}**).`,
    );
  } else if (metrics.totalAtributos > expectedBudget) {
    notes.push(
      `⚠️ Cálculo de atributos excedido: **${metrics.totalAtributos}/${expectedBudget} pontos** (+${metrics.totalAtributos - expectedBudget}).`,
    );
  }
  if (isSovereign) {
    if (!record.initialValidated) {
      notes.push('**Modo Ficha Inicial:** distribua 300 pontos, defina forças/tesouro inicial e envie para validação da Staff.');
    } else if (record.tesouro < 0 || metrics.saldoSemanal < 0) {
      notes.push('**Modo Atualização Semanal:** investimentos bloqueados enquanto o saldo semanal ou tesouro estiver negativo.');
    } else {
      notes.push(
        `**Modo Atualização Semanal:** investimentos disponíveis (${record.weeklyInvestedPoints || 0}/${MAX_WEEKLY_INVESTMENT_POINTS} pts usados na semana).`,
      );
    }
  }
  return notes;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('gestao-casa')
    .setDescription('Gestão de Casas: Ficha Inicial e Atualização Semanal (restrito ao Soberano/Rei da Casa).')
    .addStringOption((opt) =>
      opt
        .setName('casa')
        .setDescription('Casa (opcional — identifica automaticamente a Casa que você governa)')
        .setAutocomplete(true),
    )
    .addBooleanOption((opt) =>
      opt.setName('publico').setDescription('Exibir a ficha publicamente neste chat? (padrão: somente você)'),
    ),

  async autocomplete(interaction) {
    const focused = interaction.options.getFocused(true);
    if (focused.name !== 'casa' || !interaction.guildId) {
      await interaction.respond([]);
      return;
    }
    const query = String(focused.value || '').toLowerCase();
    const houses = await listRpHouses(interaction.guildId);
    const filtered = houses
      .filter((h) => h.playable)
      .filter(
        (h) =>
          !query ||
          h.name.toLowerCase().includes(query) ||
          (h.seat && h.seat.toLowerCase().includes(query)),
      )
      .slice(0, 25)
      .map((h) => ({
        name: `${h.name}${h.seat ? ` (${h.seat})` : ''}`.slice(0, 100),
        value: h.id,
      }));
    await interaction.respond(filtered);
  },

  async execute(interaction) {
    const guild =
      interaction.guild ||
      (interaction.guildId ? await interaction.client.guilds.fetch(interaction.guildId).catch(() => null) : null);
    if (!guild) {
      await sendEphemeral(interaction, '### Erro\nEste comando só funciona em um servidor.');
      return;
    }

    const requestedHouseId = interaction.options.getString('casa') || '';
    const publico = interaction.options.getBoolean('publico') === true;

    const { house, allHouses, config } = await resolveHouseForMember({
      guildId: guild.id,
      userId: interaction.user.id,
      member: interaction.member,
      requestedHouseId,
      requireEdit: false,
    });

    const isSovereign = checkSovereignAuthorization({
      userId: interaction.user.id,
      memberRoleIds: getMemberRoleIdSet(interaction.member),
      house,
      config,
    }).ok;
    const isStaff = hasSheetApproverPermission(interaction, config);

    let board = null;
    if (isSovereign) {
      const ensured = await ensureHouseManagementThread({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        config,
        allHouses,
      });
      board = ensured.board;
    }

    const { record, metrics, content } = await buildFormattedSheetForHouse(
      guild.id,
      house,
      allHouses,
      interaction.user.id,
    );
    const components = buildPanelActionRows(house, record, metrics, { isSovereign, isStaff });
    const extraNotes = buildPhaseHint(record, metrics, isSovereign);

    if (publico && interaction.channel?.isTextBased?.()) {
      await interaction.channel.send({ content: content.slice(0, 2000) });
      await sendEphemeral(interaction, {
        content: `Ficha de gestão de **${house.name}** exibida no chat.${buildFooterNote({ board, guildId: guild.id, extraNotes })}`.slice(0, 2000),
        components,
      });
      return;
    }

    await sendEphemeral(interaction, {
      content: `${content}${buildFooterNote({ board: board?.created || board?.missingChannel || board?.error ? board : null, guildId: guild.id, extraNotes })}`.slice(0, 2000),
      components,
    });
  },

  async handleButton(interaction) {
    const [, kind, section, houseId] = interaction.customId.split(':');
    if (kind !== 'btn' || !section || !houseId) return;

    const guild =
      interaction.guild ||
      (interaction.guildId ? await interaction.client.guilds.fetch(interaction.guildId).catch(() => null) : null);
    if (!guild) {
      await sendEphemeral(interaction, '### Erro\nEste botão só funciona em um servidor.');
      return;
    }

    const isStaffAction = section.startsWith('staff-');
    const { house, allHouses, config } = await resolveHouseForMember({
      guildId: guild.id,
      userId: interaction.user.id,
      member: interaction.member,
      requestedHouseId: houseId,
      requireEdit: !isStaffAction,
    });

    const isStaff = hasSheetApproverPermission(interaction, config);
    const isSovereign = checkSovereignAuthorization({
      userId: interaction.user.id,
      memberRoleIds: getMemberRoleIdSet(interaction.member),
      house,
      config,
    }).ok;

    if (isStaffAction && !isStaff) {
      await sendEphemeral(
        interaction,
        '### Acesso negado\nApenas aprovadores configurados ou membros da Staff podem usar esta ação.',
      );
      return;
    }

    if (section === 'submit-initial') {
      const result = await submitInitialHouseSheet({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        config,
        allHouses,
      });
      const built = await buildFormattedSheetForHouse(guild.id, house, allHouses, interaction.user.id);
      await interaction.editReply({
        content: `${built.content}${buildFooterNote({ board: result.board, guildId: guild.id, extraNotes: ['Ficha Inicial enviada para validação da Staff no tópico privado da Casa!'] })}`.slice(0, 2000),
        components: buildPanelActionRows(house, built.record, built.metrics, { isSovereign, isStaff }),
      });
      return;
    }

    if (section === 'staff-validate') {
      const result = await validateInitialHouseSheet({
        client: interaction.client,
        guildId: guild.id,
        house,
        staffActorId: interaction.user.id,
        allHouses,
      });
      const built = await buildFormattedSheetForHouse(guild.id, house, allHouses);
      const isPublicThreadNotice = Boolean(interaction.message && !interaction.message.flags?.has?.(64));
      if (isPublicThreadNotice) {
        await interaction.editReply({
          content: `✅ **Ficha Inicial de ${house.name} validada por <@${interaction.user.id}>!** A Casa já pode usar o modo **Atualização Semanal** via \`/gestao-casa\`.`,
          components: [],
        });
        return;
      }
      await interaction.editReply({
        content: `${built.content}${buildFooterNote({ board: result.board, guildId: guild.id, extraNotes: ['Ficha Inicial validada! Modo Atualização Semanal liberado para o Lorde.'] })}`.slice(0, 2000),
        components: buildPanelActionRows(house, built.record, built.metrics, { isSovereign, isStaff }),
      });
      return;
    }

    if (section === 'staff-reopen') {
      const result = await reopenInitialHouseSheet({
        client: interaction.client,
        guildId: guild.id,
        house,
        staffActorId: interaction.user.id,
        allHouses,
      });
      const built = await buildFormattedSheetForHouse(guild.id, house, allHouses);
      await interaction.editReply({
        content: `${built.content}${buildFooterNote({ board: result.board, guildId: guild.id, extraNotes: ['Ficha Inicial reaberta para edição pelo Lorde.'] })}`.slice(0, 2000),
        components: buildPanelActionRows(house, built.record, built.metrics, { isSovereign, isStaff }),
      });
      return;
    }

    if (section === 'close-week') {
      const result = await closeHouseWeek({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        applyDebtPenalty: true,
        allHouses,
      });
      const built = await buildFormattedSheetForHouse(guild.id, house, allHouses, interaction.user.id);
      const notes = [
        `Fechamento semanal aplicado: ${formatGold(result.saldoAplicado, { signed: true })} ao Tesouro. Investimentos semanais zerados (0/${MAX_WEEKLY_INVESTMENT_POINTS}).`,
      ];
      if (result.lostInfluence > 0) {
        notes.push(
          `Penalidade de endividamento (${result.semanasNegativas}ª semana negativa): **−${result.lostInfluence} Influência**.`,
        );
      } else if (result.semanasNegativas === 1) {
        notes.push('Atenção: 1ª semana com tesouro negativo (2 semanas negativas causam −5 INF/semana).');
      }

      await interaction.editReply({
        content: `${built.content}${buildFooterNote({ board: result.board, guildId: guild.id, extraNotes: notes })}`.slice(0, 2000),
        components: buildPanelActionRows(house, built.record, built.metrics, { isSovereign, isStaff }),
      });
      return;
    }

    const record = await getHouseManagementRecord(guild.id, house.id);
    const modal = buildSectionModal(section, house, record);
    if (!modal) {
      await sendEphemeral(interaction, '### Erro\nSeção de formulário desconhecida.');
      return;
    }
    await interaction.showModal(modal);
  },

  async handleModalSubmit(interaction) {
    const [, kind, section, houseId] = interaction.customId.split(':');
    if (kind !== 'modal' || !section || !houseId) {
      await sendEphemeral(
        interaction,
        '### Formulário desatualizado\nRode `/gestao-casa` novamente para abrir o painel atualizado.',
      );
      return;
    }

    const guild =
      interaction.guild ||
      (interaction.guildId ? await interaction.client.guilds.fetch(interaction.guildId).catch(() => null) : null);
    if (!guild) {
      await sendEphemeral(interaction, '### Erro\nEste formulário só funciona em um servidor.');
      return;
    }

    const isStaffAction = section.startsWith('staff-');
    const { house, allHouses, config } = await resolveHouseForMember({
      guildId: guild.id,
      userId: interaction.user.id,
      member: interaction.member,
      requestedHouseId: houseId,
      requireEdit: !isStaffAction,
    });

    const isStaff = hasSheetApproverPermission(interaction, config);
    const isSovereign = checkSovereignAuthorization({
      userId: interaction.user.id,
      memberRoleIds: getMemberRoleIdSet(interaction.member),
      house,
      config,
    }).ok;

    if (isStaffAction && !isStaff) {
      await sendEphemeral(interaction, '### Acesso negado\nApenas a Staff pode enviar este ajuste.');
      return;
    }

    let result;
    const notes = [];

    if (section === 'attrs1') {
      const patch = {
        defesa: parseIntField(interaction.fields.getTextInputValue('defesa'), 'Defesa', { min: 0, max: 100 }),
        influencia: parseIntField(interaction.fields.getTextInputValue('influencia'), 'Influência', { min: 0, max: 100 }),
        lei: parseIntField(interaction.fields.getTextInputValue('lei'), 'Lei', { min: 0, max: 100 }),
        terras: parseIntField(interaction.fields.getTextInputValue('terras'), 'Terras', { min: 0, max: 100 }),
      };
      result = await updateHouseAttributes({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        patch,
        allHouses,
      });
      notes.push(
        result.missingPoints > 0
          ? `⚠️ Cálculo incompleto: **${result.metrics.totalAtributos}/${result.expectedBudget} pontos** — faltam **${result.missingPoints} ponto${result.missingPoints === 1 ? '' : 's'}** (preencha também **Atributos 2/2**).`
          : `✅ Distribuição validada: **${result.metrics.totalAtributos}/${result.expectedBudget} pontos**. Clique em **✅ Enviar Ficha Inicial p/ Staff** quando terminar.`,
      );
    } else if (section === 'attrs2') {
      const patch = {
        populacao: parseIntField(interaction.fields.getTextInputValue('populacao'), 'População', { min: 0, max: 100 }),
        poder: parseIntField(interaction.fields.getTextInputValue('poder'), 'Poder', { min: 0, max: 100 }),
        riqueza: parseIntField(interaction.fields.getTextInputValue('riqueza'), 'Riqueza', { min: 0, max: 100 }),
      };
      result = await updateHouseAttributes({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        patch,
        allHouses,
      });
      notes.push(
        result.missingPoints > 0
          ? `⚠️ Cálculo incompleto: **${result.metrics.totalAtributos}/${result.expectedBudget} pontos** — faltam **${result.missingPoints} ponto${result.missingPoints === 1 ? '' : 's'}** (verifique **Atributos 1/2** e **2/2**).`
          : `✅ Distribuição validada: **${result.metrics.totalAtributos}/${result.expectedBudget} pontos**. Clique em **✅ Enviar Ficha Inicial p/ Staff** quando terminar.`,
      );
    } else if (section === 'mob') {
      const patch = {
        infantariaMob: parseIntField(interaction.fields.getTextInputValue('infantariaMob'), 'Infantaria mobilizada', { min: 0, max: 100000 }),
        arqueirosMob: parseIntField(interaction.fields.getTextInputValue('arqueirosMob'), 'Arqueiros mobilizados', { min: 0, max: 100000 }),
        cavalariaMob: parseIntField(interaction.fields.getTextInputValue('cavalariaMob'), 'Cavalaria mobilizada', { min: 0, max: 100000 }),
        marinheirosMob: parseIntField(interaction.fields.getTextInputValue('marinheirosMob'), 'Marinheiros mobilizados', { min: 0, max: 100000 }),
      };
      if (interaction.fields.fields.has('navios')) {
        patch.navios = parseIntField(interaction.fields.getTextInputValue('navios'), 'Navios', { min: 0, max: 10000 });
      }
      result = await updateHouseTroops({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        patch,
        allHouses,
      });
      const totalSailors = result.record.marinheirosMob + result.record.marinheirosNaoMob;
      const minCrew = result.record.navios * 50;
      if (result.record.navios > 0 && totalSailors < minCrew) {
        notes.push(
          `Aviso de tripulação: ${formatInt(result.record.navios)} navio(s) exigem ao menos ${formatInt(minCrew)} marinheiros não mobilizados (ou ${formatInt(result.record.navios * 100)} mobilizados).`,
        );
      }
    } else if (section === 'naomob') {
      const patch = {
        infantariaNaoMob: parseIntField(interaction.fields.getTextInputValue('infantariaNaoMob'), 'Infantaria não mobilizada', { min: 0, max: 100000 }),
        arqueirosNaoMob: parseIntField(interaction.fields.getTextInputValue('arqueirosNaoMob'), 'Arqueiros não mobilizados', { min: 0, max: 100000 }),
        cavalariaNaoMob: parseIntField(interaction.fields.getTextInputValue('cavalariaNaoMob'), 'Cavalaria não mobilizada', { min: 0, max: 100000 }),
        marinheirosNaoMob: parseIntField(interaction.fields.getTextInputValue('marinheirosNaoMob'), 'Marinheiros não mobilizados', { min: 0, max: 100000 }),
      };
      result = await updateHouseTroops({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        patch,
        allHouses,
      });
    } else if (section === 'eco') {
      const tesouro = parseIntField(interaction.fields.getTextInputValue('tesouro'), 'Tesouro', {
        min: -1_000_000_000,
        max: 1_000_000_000,
        allowNegative: true,
      });
      const bloqueioNaval = parsePtBoolean(interaction.fields.getTextInputValue('bloqueioNaval'));
      if (bloqueioNaval === null) {
        throw Object.assign(new Error('Em **Bloqueio naval**, informe `Sim` ou `Não`.'), { status: 400 });
      }
      result = await updateHouseEconomy({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        tesouro,
        bloqueioNaval,
        allHouses,
      });
    } else if (section === 'invest') {
      const rawAttr = interaction.fields.getTextInputValue('atributo').trim();
      const normAttr = rawAttr
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z]+/g, ' ')
        .trim();
      const attributeKey = ATTR_KEY_ALIASES[normAttr];
      if (!attributeKey) {
        throw Object.assign(
          new Error(`Atributo desconhecido: \`${rawAttr}\`. Use: Defesa, Lei, Poder, População ou Riqueza.`),
          { status: 400 },
        );
      }
      const points = parseIntField(interaction.fields.getTextInputValue('pontos'), 'Pontos', { min: 1, max: 2 });
      result = await investHouseAttribute({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        attributeKey,
        points,
        allHouses,
      });
      notes.push(
        `Investido +${points} em **${ATTRIBUTE_LABELS[attributeKey]}** (${result.investment.start} → ${result.investment.end}) • Custo: **${formatGold(result.investment.totalCost)}** (${result.record.weeklyInvestedPoints}/${MAX_WEEKLY_INVESTMENT_POINTS} pts usados na semana).`,
      );
    } else if (section === 'ships') {
      const quantity = parseIntField(interaction.fields.getTextInputValue('quantidade'), 'Quantidade de navios', {
        min: 1,
        max: 500,
      });
      result = await buyHouseShips({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        quantity,
        allHouses,
      });
      notes.push(
        `Adquirido(s) **${formatInt(result.quantity)} navio(s)** por **${formatGold(result.totalCost)}** (${formatGold(SHIP_ACQUISITION_COST)} cada). Frota atual: **${formatInt(result.record.navios)}**.`,
      );
    } else if (section === 'staff-attrs') {
      const patch = {
        influencia: parseIntField(interaction.fields.getTextInputValue('influencia'), 'Influência', { min: 0, max: 100 }),
        terras: parseIntField(interaction.fields.getTextInputValue('terras'), 'Terras', { min: 0, max: 100 }),
        defesa: parseIntField(interaction.fields.getTextInputValue('defesa'), 'Defesa', { min: 0, max: 100 }),
        lei: parseIntField(interaction.fields.getTextInputValue('lei'), 'Lei', { min: 0, max: 100 }),
        riqueza: parseIntField(interaction.fields.getTextInputValue('riqueza'), 'Riqueza', { min: 0, max: 100 }),
      };
      result = await staffAdjustHouseAttributes({
        client: interaction.client,
        guildId: guild.id,
        house,
        staffActorId: interaction.user.id,
        patch,
        allHouses,
      });
      notes.push(`Ajuste narrativo da Staff salvo (variação líquida: ${result.delta >= 0 ? `+${result.delta}` : result.delta} pts).`);
    } else {
      await sendEphemeral(interaction, '### Erro\nFormulário desconhecido.');
      return;
    }

    const built = await buildFormattedSheetForHouse(guild.id, house, allHouses, interaction.user.id);
    await sendEphemeral(interaction, {
      content: `${built.content}${buildFooterNote({ board: result.board, guildId: guild.id, extraNotes: notes })}`.slice(0, 2000),
      components: buildPanelActionRows(house, built.record, built.metrics, { isSovereign, isStaff }),
    });
  },

  buildSectionModal,
  buildPanelActionRows,
};
