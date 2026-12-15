const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { requireRoleManager } = require('../utils/permissions');
const { sendEphemeral } = require('../utils/interactionReply');
const { repairGuildRpSystem } = require('../services/rpSheetService');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('reparar-sistema')
    .setDescription('Reconstrói o quadro de vagas, ressincroniza cargos e recria tópicos privados órfãos.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

  async execute(interaction) {
    if (!(await requireRoleManager(interaction))) return;
    if (!interaction.guild) {
      await sendEphemeral(interaction, '### Erro\nEste comando só funciona em um servidor.');
      return;
    }

    const report = await repairGuildRpSystem(interaction.client, interaction.guild);
    const lines = [
      '### Auto-Reparo Concluído',
      `• **Casas reconciliadas:** ${report.reconciledHouses}`,
      `• **Páginas no quadro de vagas:** ${report.boardPages}`,
      `• **Jogadores com cargos ressincronizados:** ${report.syncedRoles}`,
      `• **Tópicos privados órfãos recriados:** ${report.recreatedThreads}`,
    ];

    if (report.warnings.length > 0) {
      lines.push('', '⚠️ **Avisos:**', ...report.warnings.map((w) => `• ${w}`));
    }

    await sendEphemeral(interaction, lines.join('\n'));
  },
};
