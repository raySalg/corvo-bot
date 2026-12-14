const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { sendEphemeral } = require('../utils/interactionReply');
const { getGuildRpConfig, hasSheetApproverPermission } = require('../services/rpConfigService');
const { buildQueuePanelPayload } = require('../handlers/rpInteractions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('fila-pendente')
    .setDescription('Lista as fichas enviadas que aguardam avaliação dos aprovadores.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

  async execute(interaction) {
    if (!interaction.guildId) {
      await sendEphemeral(interaction, '### Erro\nEste comando só funciona em um servidor.');
      return;
    }
    const config = await getGuildRpConfig(interaction.guildId);
    if (!hasSheetApproverPermission(interaction, config)) {
      await sendEphemeral(
        interaction,
        '### Acesso negado\nApenas membros com o **Cargo Aprovador** ou permissão de **Gerenciar Cargos** podem acessar a fila.',
      );
      return;
    }

    const payload = await buildQueuePanelPayload(interaction.guildId);
    await sendEphemeral(interaction, payload);
  },
};
