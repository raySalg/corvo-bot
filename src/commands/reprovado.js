const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { sendEphemeral } = require('../utils/interactionReply');
const { getGuildRpConfig, hasSheetApproverPermission } = require('../services/rpConfigService');
const {
  getSheetByThreadId,
  getActiveSheetByUser,
  rejectSheet,
  closeRejectedThread,
} = require('../services/rpSheetService');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('reprovado')
    .setDescription('Reprova a ficha do tópico atual, libera a vaga da Casa na petição e fecha o tópico.')
    .addStringOption((opt) =>
      opt
        .setName('motivo')
        .setDescription('Motivo da reprovação (opcional)')
        .setMaxLength(1000),
    )
    .addUserOption((opt) =>
      opt
        .setName('jogador')
        .setDescription('Jogador (opcional — se omitido, detecta automaticamente pelo tópico atual)'),
    ),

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
      await sendEphemeral(
        interaction,
        '### Acesso negado\nApenas membros com o **Cargo Aprovador** (definido em `/configurar-fichas sistema`) ou permissão de **Gerenciar Cargos** podem reprovar fichas.',
      );
      return;
    }

    const targetUser = interaction.options.getUser('jogador');
    const reason = interaction.options.getString('motivo') || '';

    let sheet = null;
    if (targetUser) {
      sheet = await getActiveSheetByUser(guild.id, targetUser.id);
    } else {
      sheet = await getSheetByThreadId(guild.id, interaction.channelId);
    }

    if (!sheet) {
      await sendEphemeral(
        interaction,
        '### Ficha não encontrada\nExecute `/reprovado` dentro do tópico privado da ficha do jogador ou informe o parâmetro `jogador`.',
      );
      return;
    }

    const { sheet: updated, reason: finalReason } = await rejectSheet({
      client: interaction.client,
      guild,
      actorId: interaction.user.id,
      sheetId: sheet.id,
      reason,
      closeThread: false,
    });

    const embed = new EmbedBuilder()
      .setColor(0xd9534f)
      .setTitle('Ficha Reprovada')
      .setDescription(
        [
          `A ficha de <@${updated.userId}> (**${updated.identity?.name || 'Sem nome'}**) na **${updated.houseName}** foi **reprovada** por <@${interaction.user.id}>.`,
          '',
          `**Motivo:** ${finalReason}`,
          '',
          'A vaga na Casa foi liberada no servidor e no site, e este tópico será fechado.',
        ].join('\n'),
      )
      .setTimestamp();

    await interaction.reply({
      content: `<@${updated.userId}> sua ficha foi reprovada e a vaga na **${updated.houseName}** foi liberada.`,
      embeds: [embed],
    });

    if (updated.threadId) {
      await closeRejectedThread(guild, updated.threadId);
    }
  },
};
