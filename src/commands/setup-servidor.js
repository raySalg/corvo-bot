const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const { requireRoleManager } = require('../utils/permissions');
const { sendEphemeral } = require('../utils/interactionReply');
const { provisionServerSetup } = require('../services/rpConfigService');
const { refreshVacancyBoard } = require('../services/rpVacancyBoard');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setup-servidor')
    .setDescription('Provisiona ou vincula canais, cargos e painéis fixos do sistema de fichas RP.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addChannelOption((opt) =>
      opt
        .setName('vagas')
        .setDescription('Canal do quadro de vagas (#vagas-e-casas)')
        .addChannelTypes(ChannelType.GuildText),
    )
    .addChannelOption((opt) =>
      opt
        .setName('comece_aqui')
        .setDescription('Canal do painel Comece Aqui (#comece-aqui)')
        .addChannelTypes(ChannelType.GuildText),
    )
    .addChannelOption((opt) =>
      opt
        .setName('fila_staff')
        .setDescription('Canal de avisos da fila da Staff (#fila-staff)')
        .addChannelTypes(ChannelType.GuildText),
    )
    .addChannelOption((opt) =>
      opt
        .setName('audit_log')
        .setDescription('Canal de auditoria RP (#audit-log)')
        .addChannelTypes(ChannelType.GuildText),
    )
    .addRoleOption((opt) =>
      opt.setName('cargo_aguardando').setDescription('Cargo temporário Aguardando Ficha'),
    )
    .addRoleOption((opt) =>
      opt.setName('cargo_ativo').setDescription('Cargo definitivo Personagem Ativo'),
    ),

  async execute(interaction) {
    if (!(await requireRoleManager(interaction))) return;
    if (!interaction.guild) {
      await sendEphemeral(interaction, '### Erro\nEste comando só funciona em um servidor.');
      return;
    }

    const { config, warnings } = await provisionServerSetup(interaction.guild, {
      vacanciesChannel: interaction.options.getChannel('vagas'),
      startHereChannel: interaction.options.getChannel('comece_aqui'),
      staffQueueChannel: interaction.options.getChannel('fila_staff'),
      auditLogChannel: interaction.options.getChannel('audit_log'),
      awaitingSheetRole: interaction.options.getRole('cargo_aguardando'),
      activeCharacterRole: interaction.options.getRole('cargo_ativo'),
    });

    const board = await refreshVacancyBoard(interaction.client, interaction.guildId);

    const lines = [
      '### Setup do Sistema de Fichas Concluído',
      `• **Quadro de Vagas:** <#${config.vacanciesChannelId}> (${board.pages || 0} página(s) publicada(s))`,
      `• **Comece Aqui:** <#${config.startHereChannelId}>`,
      `• **Fila Staff:** <#${config.staffQueueChannelId}>`,
      `• **Audit Log:** <#${config.auditLogChannelId}>`,
      `• **Cargo Aguardando Ficha:** <@&${config.awaitingSheetRoleId}>`,
      `• **Cargo Personagem Ativo:** <@&${config.activeCharacterRoleId}>`,
      `• **Prazo padrão (TTL):** ${config.reservationTtlHours}h`,
    ];

    if (warnings.length > 0) {
      lines.push('', '⚠️ **Avisos de permissão/hierarquia:**', ...warnings.map((w) => `• ${w}`));
    }

    await sendEphemeral(interaction, lines.join('\n'));
  },
};
