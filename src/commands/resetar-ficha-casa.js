const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');
const { sendEphemeral } = require('../utils/interactionReply');
const { listRpHouses } = require('../services/rpHouses');
const { getGuildRpConfig, hasSheetApproverPermission } = require('../services/rpConfigService');
const {
  getHouseManagementRecord,
  resetHouseManagementSheet,
} = require('../services/rpHouseManagement');
const { computeHouseMetrics, formatGold, formatInt } = require('../constants/houseManagementRules');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('resetar-ficha-casa')
    .setDescription('Staff: reseta completamente a ficha de gestão de uma Casa para a etapa inicial.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addStringOption((opt) =>
      opt
        .setName('casa')
        .setDescription('Casa cuja ficha de gestão será resetada')
        .setRequired(true)
        .setAutocomplete(true),
    )
    .addBooleanOption((opt) =>
      opt
        .setName('fechar_topico')
        .setDescription('Arquivar e desvincular o tópico privado atual? (Padrão: Não — reutiliza o tópico)')
        .setRequired(false),
    ),

  async autocomplete(interaction) {
    const guildId = interaction.guildId;
    if (!guildId) {
      await interaction.respond([]).catch(() => {});
      return;
    }
    const focused = String(interaction.options.getFocused() || '').trim().toLowerCase();
    const houses = await listRpHouses(guildId);
    const filtered = houses
      .filter((h) => !focused || h.name.toLowerCase().includes(focused) || (h.seat || '').toLowerCase().includes(focused))
      .slice(0, 25)
      .map((h) => ({
        name: `${h.name}${h.seat ? ` — ${h.seat}` : ''}`.slice(0, 100),
        value: String(h.id),
      }));
    await interaction.respond(filtered).catch(() => {});
  },

  async execute(interaction) {
    const guild =
      interaction.guild ||
      (interaction.guildId ? await interaction.client.guilds.fetch(interaction.guildId).catch(() => null) : null);
    if (!guild) {
      await sendEphemeral(interaction, '### Erro\nEste comando só funciona em um servidor.');
      return;
    }

    const config = await getGuildRpConfig(guild.id);
    if (!hasSheetApproverPermission(interaction, config)) {
      await sendEphemeral(interaction, '### Acesso negado\nApenas a Staff ou aprovadores configurados podem resetar fichas de Casa.');
      return;
    }

    const requestedHouseId = interaction.options.getString('casa', true);
    const fecharTopico = interaction.options.getBoolean('fechar_topico') === true;

    const allHouses = await listRpHouses(guild.id);
    const house =
      allHouses.find((h) => String(h.id) === String(requestedHouseId)) ||
      allHouses.find((h) => h.name.toLowerCase() === String(requestedHouseId).trim().toLowerCase()) ||
      null;
    if (!house) {
      await sendEphemeral(interaction, '### Erro\nCasa não encontrada. Selecione uma opção da lista.');
      return;
    }

    const record = await getHouseManagementRecord(guild.id, house.id);
    const metrics = computeHouseMetrics(record, house);

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`resetar-ficha-casa:btn:confirm:${house.id}:${fecharTopico ? '1' : '0'}`)
        .setLabel('⚠️ Confirmar Reset da Ficha')
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId(`resetar-ficha-casa:btn:cancel:${house.id}`)
        .setLabel('Cancelar')
        .setStyle(ButtonStyle.Secondary),
    );

    const lines = [
      `### ⚠️ Confirmar Reset da Ficha — ${house.name}`,
      'Esta ação zera **todos os atributos, tropas, navios, tesouro, histórico de semanas** e retorna a Casa para a **Etapa 1/4 (Ficha Inicial)**.',
      '',
      `• **Fase atual:** ${record.initialValidated ? `Atualização Semanal (${record.weekNumber || 1}ª Semana)` : 'Ficha Inicial'}`,
      `• **Atributos alocados:** ${metrics.totalAtributos} pts`,
      `• **Tropas / Navios:** ${formatInt(metrics.totalTropas)} soldados • ${formatInt(record.navios)} navios`,
      `• **Tesouro atual:** ${formatGold(record.tesouro)}`,
      `• **Tópico privado:** ${fecharTopico ? 'Será arquivado e desvinculado' : 'Será mantido e atualizado para a Etapa 1/4'}`,
    ];

    await sendEphemeral(interaction, {
      content: lines.join('\n'),
      components: [row],
    });
  },

  async handleButton(interaction) {
    const [, kind, action, houseId, closeFlag] = interaction.customId.split(':');
    if (kind !== 'btn' || !action || !houseId) {
      await interaction.editReply({ content: 'Botão inválido ou expirado.', components: [] });
      return;
    }

    if (action === 'cancel') {
      await interaction.editReply({ content: 'Reset cancelado. Nenhuma alteração foi feita.', components: [] });
      return;
    }

    if (action !== 'confirm') {
      await interaction.editReply({ content: 'Ação desconhecida.', components: [] });
      return;
    }

    const guild =
      interaction.guild ||
      (interaction.guildId ? await interaction.client.guilds.fetch(interaction.guildId).catch(() => null) : null);
    if (!guild) {
      await interaction.editReply({ content: 'Este botão só funciona em um servidor.', components: [] });
      return;
    }

    const config = await getGuildRpConfig(guild.id);
    if (!hasSheetApproverPermission(interaction, config)) {
      await interaction.editReply({
        content: '### Acesso negado\nApenas a Staff ou aprovadores configurados podem confirmar o reset.',
        components: [],
      });
      return;
    }

    const allHouses = await listRpHouses(guild.id);
    const house = allHouses.find((h) => String(h.id) === String(houseId));
    if (!house) {
      await interaction.editReply({ content: 'Casa não encontrada.', components: [] });
      return;
    }

    const keepThread = closeFlag !== '1';
    const result = await resetHouseManagementSheet({
      client: interaction.client,
      guildId: guild.id,
      house,
      staffActorId: interaction.user.id,
      keepThread,
      allHouses,
    });

    const threadNote = keepThread
      ? result.board?.channelId
        ? ` O painel fixado em <#${result.board.channelId}> foi reiniciado para a **Etapa 1/4**.`
        : ''
      : ' O tópico anterior foi arquivado e desvinculado; o próximo `/gestao-casa` abrirá um novo tópico privado.';

    await interaction.editReply({
      content: `✅ **Ficha de gestão de ${house.name} resetada com sucesso** por <@${interaction.user.id}>.${threadNote}`,
      components: [],
    });
  },
};
