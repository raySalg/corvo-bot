const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { sendEphemeral } = require('../utils/interactionReply');
const { getRpHouseById } = require('../services/rpHouses');
const { getGuildRpConfig } = require('../services/rpConfigService');
const { getActiveSheetByUser, buildCharacterPanelPayload } = require('../services/rpSheetService');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('meu-personagem')
    .setDescription('Exibe a sua ficha atual e o link para o seu tópico privado de registro.'),

  async execute(interaction) {
    const guildId = interaction.guildId;
    if (!guildId) {
      await sendEphemeral(interaction, '### Erro\nEste comando só funciona em um servidor.');
      return;
    }

    const sheet = await getActiveSheetByUser(guildId, interaction.user.id);
    if (!sheet) {
      await sendEphemeral(
        interaction,
        '### Sem personagem cadastrado\nVocê ainda não possui nenhuma petição ou ficha ativa. Escolha uma Casa disponível no canal de petições para começar.',
      );
      return;
    }

    const [house, config] = await Promise.all([
      getRpHouseById(guildId, sheet.houseId),
      getGuildRpConfig(guildId),
    ]);
    const payload = buildCharacterPanelPayload(sheet, house);

    if (sheet.threadId && payload.components.length < 5) {
      payload.components.push(
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setStyle(ButtonStyle.Link)
            .setLabel('Abrir tópico privado da ficha')
            .setURL(`https://discord.com/channels/${guildId}/${sheet.threadId}`),
        ),
      );
    } else if (!sheet.threadId && config.registrationChannelId && payload.components.length < 5) {
      payload.content = `Seu tópico privado ainda não foi criado. Peça a um admin para rodar \`/reparar-sistema\` após configurar <#${config.registrationChannelId}>.`;
      payload.components.push(
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setStyle(ButtonStyle.Link)
            .setLabel('Ir para canal de registro')
            .setURL(`https://discord.com/channels/${guildId}/${config.registrationChannelId}`),
        ),
      );
    }

    await sendEphemeral(interaction, payload);
  },
};
