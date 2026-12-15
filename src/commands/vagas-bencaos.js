const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
} = require('discord.js');
const { requireRoleManager } = require('../utils/permissions');
const { sendEphemeral } = require('../utils/interactionReply');
const { getGuildRpConfig, saveGuildRpConfig } = require('../services/rpConfigService');
const {
  publishBlessingsBoardInForum,
  refreshBlessingsBoard,
} = require('../services/rpBlessingsBoard');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('vagas-bencaos')
    .setDescription('Publica e mantém atualizado o quadro de vagas de bênçãos em uma postagem, tópico ou chat.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addChannelOption((opt) =>
      opt
        .setName('destino')
        .setDescription('Postagem, tópico, canal de fórum ou chat (se omitido, usa o local atual)')
        .addChannelTypes(
          ChannelType.GuildText,
          ChannelType.GuildAnnouncement,
          ChannelType.PublicThread,
          ChannelType.PrivateThread,
          ChannelType.AnnouncementThread,
          ChannelType.GuildForum,
        ),
    )
    .addStringOption((opt) =>
      opt
        .setName('titulo')
        .setDescription('Título da nova postagem (usado quando o destino for um canal de Fórum)')
        .setMaxLength(100),
    ),

  async execute(interaction) {
    if (!(await requireRoleManager(interaction))) return;

    const guild =
      interaction.guild ||
      (interaction.guildId ? await interaction.client.guilds.fetch(interaction.guildId).catch(() => null) : null);
    if (!guild) {
      await sendEphemeral(interaction, '### Erro\nEste comando só funciona em um servidor.');
      return;
    }

    const chosen = interaction.options.getChannel('destino');
    const title = interaction.options.getString('titulo') || 'Vagas de Bênçãos Iniciais';
    const target =
      chosen ||
      interaction.channel ||
      (interaction.channelId ? await interaction.client.channels.fetch(interaction.channelId).catch(() => null) : null);

    if (!target) {
      await sendEphemeral(interaction, '### Erro\nNão foi possível identificar o destino selecionado.');
      return;
    }

    if (target.type === ChannelType.GuildForum) {
      const result = await publishBlessingsBoardInForum({
        client: interaction.client,
        guildId: guild.id,
        forumChannel: target,
        title,
      });

      await sendEphemeral(
        interaction,
        [
          '### Postagem de Vagas de Bênçãos Criada!',
          `• **Fórum:** <#${target.id}>`,
          `• **Postagem:** <#${result.channelId}>`,
          `• **Link:** https://discord.com/channels/${guild.id}/${result.channelId}`,
          '',
          'O quadro será atualizado automaticamente sempre que uma bênção for escolhida, liberada ou tiver suas vagas alteradas.',
        ].join('\n'),
      );
      return;
    }

    if (!target.isTextBased?.()) {
      await sendEphemeral(
        interaction,
        '### Destino inválido\nSelecione um **canal de fórum**, **postagem**, **tópico** ou **chat de texto**.',
      );
      return;
    }

    const current = await getGuildRpConfig(guild.id);
    const patch = { blessingsBoardChannelId: target.id };
    if (target.id !== current.blessingsBoardChannelId) {
      patch.blessingsBoardMessageIds = [];
    }
    await saveGuildRpConfig(guild.id, patch);

    const result = await refreshBlessingsBoard(interaction.client, guild.id);
    if (!result.updated) {
      await sendEphemeral(
        interaction,
        `### Erro ao publicar\n${result.reason || 'Não foi possível enviar o quadro de vagas de bênçãos.'}`,
      );
      return;
    }

    const kindLabel = target.isThread?.() ? 'Postagem / Tópico' : 'Chat';
    await sendEphemeral(
      interaction,
      [
        '### Quadro de Vagas de Bênçãos Publicado!',
        `• **${kindLabel}:** <#${target.id}>`,
        `• **Link:** https://discord.com/channels/${guild.id}/${target.id}`,
        '',
        'O quadro será atualizado automaticamente sempre que uma bênção for escolhida, liberada ou tiver suas vagas alteradas.',
      ].join('\n'),
    );
  },
};
