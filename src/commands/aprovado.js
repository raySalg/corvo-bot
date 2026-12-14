const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { sendEphemeral } = require('../utils/interactionReply');
const { getGuildRpConfig, hasSheetApproverPermission } = require('../services/rpConfigService');
const {
  getSheetByThreadId,
  getActiveSheetByUser,
  approveSheet,
  lockApprovedThread,
} = require('../services/rpSheetService');
const {
  formatAttributesMultiline,
  formatSkillsInline,
  REQUIRED_SKILLS_COUNT,
} = require('../constants/rpRules');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('aprovado')
    .setDescription('Aprova a ficha do tópico atual, entrega o cargo da Casa e trava o tópico aberto para leitura.')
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
        '### Acesso negado\nApenas membros com o **Cargo Aprovador** (definido em `/configurar-fichas sistema`) ou permissão de **Gerenciar Cargos** podem aprovar fichas.',
      );
      return;
    }

    const targetUser = interaction.options.getUser('jogador');
    let sheet = null;
    if (targetUser) {
      sheet = await getActiveSheetByUser(guild.id, targetUser.id);
    } else {
      sheet = await getSheetByThreadId(guild.id, interaction.channelId);
    }

    if (!sheet) {
      await sendEphemeral(
        interaction,
        '### Ficha não encontrada\nExecute `/aprovado` dentro do tópico privado da ficha do jogador ou informe o parâmetro `jogador`.',
      );
      return;
    }

    const { sheet: updated, house, houseRoleId, roleSync } = await approveSheet({
      client: interaction.client,
      guild,
      actorId: interaction.user.id,
      sheetId: sheet.id,
      lockThread: false,
    });

    const roleStatus = houseRoleId
      ? roleSync.failed.includes(houseRoleId)
        ? `<@&${houseRoleId}> (não atribuído — verifique a hierarquia do cargo do bot)`
        : `<@&${houseRoleId}>`
      : 'Nenhum cargo configurado para esta casa (use `/configurar-fichas cargo-casa`)';

    const embed = new EmbedBuilder()
      .setColor(0x2e8b57)
      .setTitle('Ficha Aprovada')
      .setDescription(
        [
          `Parabéns <@${updated.userId}>! Sua ficha foi **aprovada** por <@${interaction.user.id}>.`,
          '',
          `• **Personagem:** ${updated.identity?.name || 'Sem nome'}`,
          `• **Casa:** ${house?.name || updated.houseName}`,
          `• **Cargo da Casa:** ${roleStatus}`,
          updated.protocol ? `• **Protocolo:** \`${updated.protocol}\`` : null,
        ]
          .filter(Boolean)
          .join('\n'),
      )
      .addFields(
        { name: 'Atributos', value: formatAttributesMultiline(updated.attributes).slice(0, 1024) },
        {
          name: `Habilidades (${updated.skills.length}/${REQUIRED_SKILLS_COUNT})`,
          value: formatSkillsInline(updated.skills).slice(0, 1024),
        },
      )
      .setFooter({ text: 'Tópico mantido aberto para leitura e travado contra edições.' })
      .setTimestamp();

    await interaction.reply({
      content: `<@${updated.userId}> sua ficha foi aprovada!`,
      embeds: [embed],
    });

    if (updated.threadId) {
      await lockApprovedThread(guild, updated.threadId);
    }
  },
};
