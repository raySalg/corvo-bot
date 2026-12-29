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
const {
  checkSovereignAuthorization,
  resolveHouseForMember,
  getHouseManagementRecord,
  buildFormattedSheetForHouse,
  ensureHouseManagementThread,
  updateHouseAttributes,
  investHouseAttribute,
  updateHouseTroops,
  updateHouseEconomy,
  closeHouseWeek,
} = require('../services/rpHouseManagement');
const {
  HOUSE_INITIAL_POINTS_BUDGET,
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
      `Tópico da gestão criado automaticamente em <#${board.channelId}>${guildId ? ` (https://discord.com/channels/${guildId}/${board.channelId})` : ''}.`,
    );
  } else if (board?.updated && board?.channelId) {
    notes.push(`Tópico de gestão atualizado automaticamente em <#${board.channelId}>.`);
  } else if (board?.error) {
    notes.push(board.error);
  } else if (board?.missingChannel) {
    notes.push(
      'Canal de tópicos de gestão não definido ainda (peça à Staff para configurar `chat_gestao_casas` em `/configurar-fichas sistema`).',
    );
  }
  return notes.length ? `\n\n> ${notes.join('\n> ')}` : '';
}

function buildManagementActionRows(houseId) {
  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`gestao-casa:btn:attrs1:${houseId}`)
      .setLabel('📊 Atributos (1/2)')
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(`gestao-casa:btn:attrs2:${houseId}`)
      .setLabel('📊 Atributos (2/2)')
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(`gestao-casa:btn:mob:${houseId}`)
      .setLabel('⚔️ Mobilizadas & Navios')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`gestao-casa:btn:naomob:${houseId}`)
      .setLabel('🛡️ Não Mobilizadas')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`gestao-casa:btn:eco:${houseId}`)
      .setLabel('💰 Economia')
      .setStyle(ButtonStyle.Secondary),
  );

  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`gestao-casa:btn:invest:${houseId}`)
      .setLabel('📈 Investir Semanal (+1/+2)')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`gestao-casa:btn:close-week:${houseId}`)
      .setLabel('📅 Fechar Semana')
      .setStyle(ButtonStyle.Success),
  );

  return [row1, row2];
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
      .setTitle(`Atributos 1/2 — ${titlePrefix}`.slice(0, 45))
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
      .setTitle(`Atributos 2/2 — ${titlePrefix}`.slice(0, 45))
      .addComponents(
        shortInput('populacao', 'População (0 a 100)', record.populacao, { maxLength: 5 }),
        shortInput('poder', 'Poder (0 a 100 | máximo = População)', record.poder, { maxLength: 5 }),
        shortInput('riqueza', 'Riqueza (0 a 100)', record.riqueza, { maxLength: 5 }),
      );
  }

  if (section === 'mob') {
    return new ModalBuilder()
      .setCustomId(`gestao-casa:modal:mob:${house.id}`)
      .setTitle(`Mobilizadas — ${titlePrefix}`.slice(0, 45))
      .addComponents(
        shortInput('infantariaMob', 'Infantaria mobilizada', record.infantariaMob, { maxLength: 10 }),
        shortInput('arqueirosMob', 'Arqueiros mobilizados', record.arqueirosMob, { maxLength: 10 }),
        shortInput('cavalariaMob', 'Cavalaria mobilizada', record.cavalariaMob, { maxLength: 10 }),
        shortInput('marinheirosMob', 'Marinheiros mobilizados', record.marinheirosMob, { maxLength: 10 }),
        shortInput('navios', 'Navios (500 dragões/semana cada)', record.navios, { maxLength: 8 }),
      );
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
      .setTitle(`Economia — ${titlePrefix}`.slice(0, 45))
      .addComponents(
        shortInput('tesouro', 'Tesouro (dragões de ouro)', record.tesouro, { maxLength: 16 }),
        shortInput('tributosRecebidos', 'Tributos recebidos dos vassalos', record.tributosRecebidos, { maxLength: 16 }),
        shortInput(
          'tributosPagosManual',
          'Tributos pagos (vazio = auto 20% / isento)',
          record.tributosPagosManual === null ? '' : record.tributosPagosManual,
          { required: false, maxLength: 16, placeholder: 'Deixe vazio para cálculo automático' },
        ),
        shortInput('bloqueioNaval', 'Bloqueio naval ≥3 dias? (Sim ou Não)', record.bloqueioNaval ? 'Sim' : 'Não', {
          maxLength: 10,
        }),
      );
  }

  if (section === 'invest') {
    return new ModalBuilder()
      .setCustomId(`gestao-casa:modal:invest:${house.id}`)
      .setTitle(`Investir — ${titlePrefix}`.slice(0, 45))
      .addComponents(
        shortInput('atributo', 'Atributo (Defesa, Lei, Poder, Pop, Riqueza)', '', {
          maxLength: 20,
          placeholder: 'Ex.: Defesa, Lei, Poder, População ou Riqueza',
        }),
        shortInput('pontos', 'Quantidade de pontos (1 ou 2)', '1', { maxLength: 3 }),
        shortInput('descontar', 'Descontar do Tesouro? (Sim ou Não)', 'Sim', { maxLength: 10 }),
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

module.exports = {
  data: new SlashCommandBuilder()
    .setName('gestao-casa')
    .setDescription('Abre o painel de gestão da Casa (edição restrita ao Soberano/Rei da respectiva Casa).')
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

    const { content } = await buildFormattedSheetForHouse(guild.id, house, allHouses, interaction.user.id);

    if (publico && interaction.channel?.isTextBased?.()) {
      await interaction.channel.send({ content: content.slice(0, 2000) });
      await sendEphemeral(interaction, {
        content: `Ficha de gestão de **${house.name}** exibida no chat.${buildFooterNote({ board, guildId: guild.id })}`.slice(0, 2000),
        components: isSovereign ? buildManagementActionRows(house.id) : [],
      });
      return;
    }

    const extraNotes = isSovereign
      ? ['Use os botões abaixo para editar cada seção (cada tópico possui seu próprio campo).']
      : [];
    await sendEphemeral(interaction, {
      content: `${content}${buildFooterNote({ board: board?.created || board?.missingChannel || board?.error ? board : null, guildId: guild.id, extraNotes })}`.slice(0, 2000),
      components: isSovereign ? buildManagementActionRows(house.id) : [],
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

    const { house, allHouses } = await resolveHouseForMember({
      guildId: guild.id,
      userId: interaction.user.id,
      member: interaction.member,
      requestedHouseId: houseId,
      requireEdit: true,
    });

    if (section === 'close-week') {
      const result = await closeHouseWeek({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        applyDebtPenalty: true,
        allHouses,
      });

      const notes = [
        `Fechamento semanal aplicado: ${formatGold(result.saldoAplicado, { signed: true })} ao Tesouro.`,
      ];
      if (result.lostInfluence > 0) {
        notes.push(
          `Penalidade de endividamento (${result.semanasNegativas}ª semana negativa): **−${result.lostInfluence} Influência**.`,
        );
      } else if (result.semanasNegativas === 1) {
        notes.push('Atenção: 1ª semana com tesouro negativo (2 semanas negativas causam −5 INF/semana).');
      }

      await interaction.editReply({
        content: `${result.content}${buildFooterNote({ board: result.board, guildId: guild.id, extraNotes: notes })}`.slice(0, 2000),
        components: buildManagementActionRows(house.id),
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
    if (kind !== 'modal' || !section || !houseId) return;

    const guild =
      interaction.guild ||
      (interaction.guildId ? await interaction.client.guilds.fetch(interaction.guildId).catch(() => null) : null);
    if (!guild) {
      await sendEphemeral(interaction, '### Erro\nEste formulário só funciona em um servidor.');
      return;
    }

    const { house, allHouses } = await resolveHouseForMember({
      guildId: guild.id,
      userId: interaction.user.id,
      member: interaction.member,
      requestedHouseId: houseId,
      requireEdit: true,
    });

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
      notes.push(`Soma dos atributos: **${result.metrics.totalAtributos}** pontos (inicial padrão: ${HOUSE_INITIAL_POINTS_BUDGET} pts).`);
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
      notes.push(`Soma dos atributos: **${result.metrics.totalAtributos}** pontos (inicial padrão: ${HOUSE_INITIAL_POINTS_BUDGET} pts).`);
    } else if (section === 'mob') {
      const patch = {
        infantariaMob: parseIntField(interaction.fields.getTextInputValue('infantariaMob'), 'Infantaria mobilizada', { min: 0, max: 100000 }),
        arqueirosMob: parseIntField(interaction.fields.getTextInputValue('arqueirosMob'), 'Arqueiros mobilizados', { min: 0, max: 100000 }),
        cavalariaMob: parseIntField(interaction.fields.getTextInputValue('cavalariaMob'), 'Cavalaria mobilizada', { min: 0, max: 100000 }),
        marinheirosMob: parseIntField(interaction.fields.getTextInputValue('marinheirosMob'), 'Marinheiros mobilizados', { min: 0, max: 100000 }),
        navios: parseIntField(interaction.fields.getTextInputValue('navios'), 'Navios', { min: 0, max: 10000 }),
      };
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
      const tributosRecebidos = parseIntField(interaction.fields.getTextInputValue('tributosRecebidos'), 'Tributos recebidos', { min: 0 });
      const rawManual = interaction.fields.getTextInputValue('tributosPagosManual').trim();
      let tributosPagosManual = -1;
      if (rawManual && !['auto', 'automático', 'automatico'].includes(rawManual.toLowerCase())) {
        tributosPagosManual = parseIntField(rawManual, 'Tributos pagos', { min: 0 });
      }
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
        tributosRecebidos,
        tributosPagosManual,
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
      const deductTreasury = parsePtBoolean(interaction.fields.getTextInputValue('descontar'));
      if (deductTreasury === null) {
        throw Object.assign(new Error('Em **Descontar do Tesouro**, informe `Sim` ou `Não`.'), { status: 400 });
      }
      result = await investHouseAttribute({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        attributeKey,
        points,
        deductTreasury,
        allHouses,
      });
      notes.push(
        `Investido +${points} em **${ATTRIBUTE_LABELS[attributeKey]}** (${result.investment.start} → ${result.investment.end}) • Custo: **${formatGold(result.investment.totalCost)}**${deductTreasury ? ' (descontado do Tesouro)' : ''}.`,
      );
    } else {
      await sendEphemeral(interaction, '### Erro\nFormulário desconhecido.');
      return;
    }

    await sendEphemeral(interaction, {
      content: `${result.content}${buildFooterNote({ board: result.board, guildId: guild.id, extraNotes: notes })}`.slice(0, 2000),
      components: buildManagementActionRows(house.id),
    });
  },

  buildSectionModal,
  buildManagementActionRows,
};
