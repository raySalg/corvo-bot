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

    const { sheet: updated, house, houseRoleId, sovereignRoleId, roleSync } = await approveSheet({
      client: interaction.client,
      guild,
      actorId: interaction.user.id,
      sheetId: sheet.id,
      lockThread: false,
      announceInThread: Boolean(sheet.threadId && interaction.channelId !== sheet.threadId),
    });

    const roleStatus = houseRoleId
      ? roleSync.failed.includes(houseRoleId)
        ? `<@&${houseRoleId}> (não atribuído — verifique a hierarquia do cargo do bot)`
        : `<@&${houseRoleId}>`
      : 'Nenhum cargo configurado para esta casa (configure em Configurar Casas ou `/configurar-fichas cargo-casa`)';
    const leaderTitleLabel = house?.isRoyal ? 'Rei/Rainha' : 'Soberano/Soberana';
    const sovereignRoleStatus = updated.wantsSovereign
      ? sovereignRoleId
        ? roleSync.failed.includes(sovereignRoleId)
          ? `<@&${sovereignRoleId}> (não atribuído — verifique a hierarquia do cargo do bot)`
          : `<@&${sovereignRoleId}>`
        : `Nenhum cargo vinculado a ${leaderTitleLabel} (configure em Configurações de RP → Cargos)`
      : null;
    const regMention = config.registrationChannelId ? `<#${config.registrationChannelId}>` : 'o canal de **registro**';

    const embed = new EmbedBuilder()
      .setColor(0x2e8b57)
      .setTitle('Ficha Aprovada')
      .setDescription(
        [
          `Parabéns <@${updated.userId}>! Sua ficha foi **aprovada** por <@${interaction.user.id}>.`,
          '',
          `• **Jogador:** <@${updated.userId}>`,
          `• **Casa:** ${house?.name || updated.houseName}`,
          `• **Cargo da Casa:** ${roleStatus}`,
          sovereignRoleStatus ? `• **Cargo de ${leaderTitleLabel}:** ${sovereignRoleStatus}` : null,
          updated.protocol ? `• **Protocolo:** \`${updated.protocol}\`` : null,
          '',
          `📌 **Próximo passo:** Crie agora a sua **ficha pública** em ${regMention}.`,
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
      content: `<@${updated.userId}> sua ficha foi aprovada! Agora crie a sua **ficha pública** em ${regMention}.`,
      embeds: [embed],
    });

    if (updated.threadId) {
      await lockApprovedThread(guild, updated.threadId);
    }
  },
};
