const {
  SlashCommandBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
} = require('discord.js');
const { sendEphemeral, deferCommandInteraction } = require('../utils/interactionReply');
const { listRpHouses } = require('../services/rpHouses');
const {
  checkSovereignAuthorization,
  getDefaultHierarchyLabels,
  resolveHouseForMember,
  getHouseManagementRecord,
  buildFormattedSheetForHouse,
  ensureHouseManagementThread,
  applyHouseManagementForm,
  closeHouseWeek,
} = require('../services/rpHouseManagement');
const {
  HOUSE_INITIAL_POINTS_BUDGET,
  formatGold,
  formatInt,
} = require('../constants/houseManagementRules');

const MODAL_PREFIX = 'gestao-casa:form:';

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

function buildHouseManagementModal(house, record, hierarchy = {}) {
  const suseranoVal = record.suserano || hierarchy.defaultSuserano || '';
  const vassalosVal = record.vassalos || hierarchy.defaultVassalos || '';

  const identificacaoDefault = [
    `Sede: ${house.seat || ''}`,
    `Lorde: ${house.noLord ? 'Sem Lorde' : house.lord || ''}`,
    `Suserano: ${suseranoVal}`,
    `Vassalos: ${vassalosVal}`,
    `Isento de tributo: ${record.isentoTributo || house.isRoyal ? 'Sim' : 'Não'}`,
  ].join('\n');

  const atributosDefault = [
    `Defesa: ${record.defesa}`,
    `Influência: ${record.influencia}`,
    `Lei: ${record.lei}`,
    `Poder: ${record.poder}`,
    `População: ${record.populacao}`,
    `Riqueza: ${record.riqueza}`,
    `Terras: ${record.terras}`,
  ].join('\n');

  const militarDefault = [
    `Infantaria: ${record.infantariaMob} / ${record.infantariaNaoMob}`,
    `Arqueiros: ${record.arqueirosMob} / ${record.arqueirosNaoMob}`,
    `Cavalaria: ${record.cavalariaMob} / ${record.cavalariaNaoMob}`,
    `Marinheiros: ${record.marinheirosMob} / ${record.marinheirosNaoMob}`,
    `Navios: ${record.navios}`,
  ].join('\n');

  const economiaDefault = [
    `Tesouro: ${record.tesouro}`,
    `Tributos recebidos: ${record.tributosRecebidos}`,
    `Tributos pagos: ${record.tributosPagosManual === null ? 'Auto' : record.tributosPagosManual}`,
    `Bloqueio naval: ${record.bloqueioNaval ? 'Sim' : 'Não'}`,
  ].join('\n');

  const modal = new ModalBuilder()
    .setCustomId(`${MODAL_PREFIX}${house.id}`)
    .setTitle(`Gestão — ${house.name}`.slice(0, 45));

  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('identificacao')
        .setLabel('👑 Identificação')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true)
        .setMaxLength(700)
        .setValue(identificacaoDefault.slice(0, 700)),
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('atributos')
        .setLabel('📊 Atributos (0–100 | POD ≤ POP | 300 pts)')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true)
        .setMaxLength(300)
        .setValue(atributosDefault.slice(0, 300)),
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('militar')
        .setLabel('⚔️ Força Militar (Mob / Não mob)')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true)
        .setMaxLength(300)
        .setValue(militarDefault.slice(0, 300)),
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('economia')
        .setLabel('💰 Economia (Tributos pagos: Auto/valor)')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true)
        .setMaxLength(300)
        .setValue(economiaDefault.slice(0, 300)),
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('investimento')
        .setLabel('📈 Investimento semanal (até 2 pts)')
        .setStyle(TextInputStyle.Short)
        .setRequired(false)
        .setMaxLength(80)
        .setPlaceholder('Ex.: Defesa +1, Lei +1 (desconta do Tesouro)'),
    ),
  );

  return modal;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('gestao-casa')
    .setDescription('Abre o formulário único de gestão da sua Casa (ou visualiza / fecha a semana).')
    .addStringOption((opt) =>
      opt
        .setName('acao')
        .setDescription('O que deseja fazer? (padrão: abrir o formulário de edição)')
        .addChoices(
          { name: 'Editar Casa (Formulário completo)', value: 'editar' },
          { name: 'Ver ficha da Casa', value: 'ver' },
          { name: 'Ver ficha publicamente no chat', value: 'ver-publico' },
          { name: 'Fechar semana (aplicar saldo ao Tesouro)', value: 'fechar-semana' },
        ),
    )
    .addStringOption((opt) =>
      opt
        .setName('casa')
        .setDescription('Casa (opcional — identifica automaticamente a Casa que você governa)')
        .setAutocomplete(true),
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

    const acao = interaction.options.getString('acao') || 'editar';
    const requestedHouseId = interaction.options.getString('casa') || '';
    const requireEdit = acao === 'editar' || acao === 'fechar-semana';

    if (acao !== 'editar') {
      await deferCommandInteraction(interaction, { ephemeral: true });
    }

    const { house, allHouses, config } = await resolveHouseForMember({
      guildId: guild.id,
      userId: interaction.user.id,
      member: interaction.member,
      requestedHouseId,
      requireEdit,
    });

    if (acao === 'editar') {
      const record = await getHouseManagementRecord(guild.id, house.id);
      const hierarchy = getDefaultHierarchyLabels(house, allHouses);
      const modal = buildHouseManagementModal(house, record, hierarchy);
      await interaction.showModal(modal);
      return;
    }

    if (acao === 'ver' || acao === 'ver-publico') {
      const memberRoleIds = new Set(
        interaction.member?.roles?.cache ? [...interaction.member.roles.cache.keys()] : interaction.member?.roles || [],
      );
      const isSovereign = checkSovereignAuthorization({
        userId: interaction.user.id,
        memberRoleIds,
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

      const { content } = await buildFormattedSheetForHouse(guild.id, house, allHouses);
      if (acao === 'ver-publico' && interaction.channel?.isTextBased?.()) {
        await interaction.channel.send({ content: content.slice(0, 2000) });
        await sendEphemeral(
          interaction,
          `Ficha de gestão de **${house.name}** exibida no chat.${buildFooterNote({ board, guildId: guild.id })}`.slice(0, 2000),
        );
        return;
      }
      await sendEphemeral(
        interaction,
        `${content}${board?.created ? buildFooterNote({ board, guildId: guild.id }) : ''}`.slice(0, 2000),
      );
      return;
    }

    if (acao === 'fechar-semana') {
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

      await sendEphemeral(
        interaction,
        `${result.content}${buildFooterNote({ board: result.board, guildId: guild.id, extraNotes: notes })}`.slice(0, 2000),
      );
    }
  },

  async handleModalSubmit(interaction) {
    if (!interaction.customId.startsWith(MODAL_PREFIX)) return;
    const houseId = interaction.customId.slice(MODAL_PREFIX.length);
    const guild =
      interaction.guild ||
      (interaction.guildId ? await interaction.client.guilds.fetch(interaction.guildId).catch(() => null) : null);
    if (!guild) {
      await sendEphemeral(interaction, '### Erro\nEste comando só funciona em um servidor.');
      return;
    }

    const { house, allHouses, config } = await resolveHouseForMember({
      guildId: guild.id,
      userId: interaction.user.id,
      member: interaction.member,
      requestedHouseId: houseId,
      requireEdit: true,
    });

    const formFields = {
      identificacaoText: interaction.fields.getTextInputValue('identificacao'),
      atributosText: interaction.fields.getTextInputValue('atributos'),
      militarText: interaction.fields.getTextInputValue('militar'),
      economiaText: interaction.fields.getTextInputValue('economia'),
      investimentoText: interaction.fields.getTextInputValue('investimento') || '',
    };

    const result = await applyHouseManagementForm({
      client: interaction.client,
      guildId: guild.id,
      house,
      actorId: interaction.user.id,
      formFields,
      config,
      allHouses,
    });

    const notes = [
      `Soma dos atributos: **${result.metrics.totalAtributos}** pontos (distribuição inicial padrão: ${HOUSE_INITIAL_POINTS_BUDGET} pts).`,
    ];
    if (result.investmentSummary.length > 0) {
      notes.push(`Investimento semanal aplicado: ${result.investmentSummary.join(' · ')}.`);
    }
    const totalSailors = result.record.marinheirosMob + result.record.marinheirosNaoMob;
    const minCrew = result.record.navios * 50;
    if (result.record.navios > 0 && totalSailors < minCrew) {
      notes.push(
        `Aviso de tripulação: ${formatInt(result.record.navios)} navio(s) exigem ao menos ${formatInt(minCrew)} marinheiros não mobilizados (ou ${formatInt(result.record.navios * 100)} mobilizados).`,
      );
    }

    await sendEphemeral(
      interaction,
      `${result.content}${buildFooterNote({ board: result.board, guildId: guild.id, extraNotes: notes })}`.slice(0, 2000),
    );
  },

  buildHouseManagementModal,
};
