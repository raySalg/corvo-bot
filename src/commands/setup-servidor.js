const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const { requireRoleManager } = require('../utils/permissions');
const { sendEphemeral } = require('../utils/interactionReply');
const { provisionServerSetup } = require('../services/rpConfigService');
const { refreshVacancyBoard } = require('../services/rpVacancyBoard');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setup-servidor')
    .setDescription('Cria ou vincula os canais chat-peticao e chat-registro do sistema de fichas.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addChannelOption((opt) =>
      opt
        .setName('chat_peticao')
        .setDescription('Canal do quadro de vagas e botões das casas (#chat-peticao)')
        .addChannelTypes(ChannelType.GuildText),
    )
    .addChannelOption((opt) =>
      opt
        .setName('chat_registro')
        .setDescription('Canal ou fórum de tópicos públicos de fichas e marcação de aprovadores (#chat-registro)')
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildForum),
    )
    .addRoleOption((opt) =>
      opt.setName('cargo_aprovador').setDescription('Cargo responsável por aprovar/reprovar fichas'),
    )
    .addRoleOption((opt) =>
      opt.setName('cargo_aguardando').setDescription('Cargo temporário Aguardando Ficha (opcional)'),
    )
    .addRoleOption((opt) =>
      opt.setName('cargo_ativo').setDescription('Cargo geral Personagem Ativo (opcional)'),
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

    const { config, warnings } = await provisionServerSetup(guild, {
      petitionsChannel: interaction.options.getChannel('chat_peticao'),
      registrationChannel: interaction.options.getChannel('chat_registro'),
      approverRole: interaction.options.getRole('cargo_aprovador'),
      awaitingSheetRole: interaction.options.getRole('cargo_aguardando'),
      activeCharacterRole: interaction.options.getRole('cargo_ativo'),
    });

    const board = await refreshVacancyBoard(interaction.client, guild.id);
    if (!board.updated && board.reason) {
      warnings.push(board.reason);
    }

    const lines = [
      '### Setup do Sistema de Fichas Concluído',
      `• **chat-peticao:** <#${config.vacanciesChannelId}> (${board.pages || 0} página(s) publicada(s))`,
      `• **chat_registro:** <#${config.registrationChannelId}>`,
      `• **Cargo Aprovador:** ${config.approverRoleId ? `<@&${config.approverRoleId}>` : 'Não definido'}`,
      `• **Cargo Aguardando:** ${config.awaitingSheetRoleId ? `<@&${config.awaitingSheetRoleId}>` : 'Não definido'}`,
      `• **Cargo Ativo:** ${config.activeCharacterRoleId ? `<@&${config.activeCharacterRoleId}>` : 'Não definido'}`,
      `• **Prazo padrão (TTL):** ${config.reservationTtlHours}h`,
    ];

    if (warnings.length > 0) {
      lines.push('', '**Avisos de permissão/hierarquia:**', ...warnings.map((w) => `• ${w}`));
    }

    await sendEphemeral(interaction, lines.join('\n'));
  },
};
