const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { requireRoleManager } = require('../utils/permissions');
const { sendEphemeral } = require('../utils/interactionReply');
const { buildQueuePanelPayload } = require('../handlers/rpInteractions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('fila-pendente')
    .setDescription('Abre o painel efêmero de triagem de petições restritas, fichas entregues e revisões.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

  async execute(interaction) {
    if (!(await requireRoleManager(interaction))) return;
    if (!interaction.guild) {
      await sendEphemeral(interaction, '### Erro\nEste comando só funciona em um servidor.');
      return;
    }

    const payload = await buildQueuePanelPayload(interaction.guildId);
    await sendEphemeral(interaction, payload);
  },
};
