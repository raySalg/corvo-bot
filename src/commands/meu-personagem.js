const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { sendEphemeral } = require('../utils/interactionReply');
const { getRpHouseById } = require('../services/rpHouses');
const { getGuildRpConfig } = require('../services/rpConfigService');
const { getActiveSheetByUser, buildCharacterPanelPayload } = require('../services/rpSheetService');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('meu-personagem')
    .setDescription('Exibe a sua ficha atual e permite abrir pedido de revisão à Staff.'),

  async execute(interaction) {
    if (!interaction.guild) {
      await sendEphemeral(interaction, '### Erro\nEste comando só funciona em um servidor.');
      return;
    }

    const sheet = await getActiveSheetByUser(interaction.guildId, interaction.user.id);
    if (!sheet) {
      await sendEphemeral(
        interaction,
        '### Sem personagem cadastrado\nVocê ainda não possui nenhuma petição ou ficha ativa. Acesse `#comece-aqui` para abrir uma petição.',
      );
      return;
    }

    const [house, config] = await Promise.all([
      getRpHouseById(interaction.guildId, sheet.houseId),
      getGuildRpConfig(interaction.guildId),
    ]);
    const payload = buildCharacterPanelPayload(sheet, house, config);

    if (sheet.threadId && payload.components.length < 5) {
      payload.components.push(
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setStyle(ButtonStyle.Link)
            .setLabel('Abrir tópico da ficha')
            .setURL(`https://discord.com/channels/${interaction.guildId}/${sheet.threadId}`),
        ),
      );
    }

    await sendEphemeral(interaction, payload);
  },
};
