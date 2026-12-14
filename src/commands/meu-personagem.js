const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { sendEphemeral } = require('../utils/interactionReply');
const { getRpHouseById } = require('../services/rpHouses');
const { getGuildRpConfig } = require('../services/rpConfigService');
const { getActiveSheetByUser, buildCharacterPanelPayload } = require('../services/rpSheetService');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('meu-personagem')
    .setDescription('Exibe a sua ficha atual e o link para o tópico público de registro.'),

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
            .setLabel('Abrir tópico público da ficha')
            .setURL(`https://discord.com/channels/${guildId}/${sheet.threadId}`),
        ),
      );
    } else if (!sheet.threadId && config.registrationChannelId && payload.components.length < 5) {
      payload.content = `Você ainda não abriu seu tópico público de ficha. Acesse <#${config.registrationChannelId}> e crie um tópico público para receber o painel de atributos e habilidades.`;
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
