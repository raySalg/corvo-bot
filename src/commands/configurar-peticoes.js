const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const { requireRoleManager } = require('../utils/permissions');
const { sendEphemeral } = require('../utils/interactionReply');
const {
  getGuildRpConfig,
  saveGuildRpConfig,
  publishOrUpdateStartHerePanel,
} = require('../services/rpConfigService');
const { refreshVacancyBoard } = require('../services/rpVacancyBoard');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('configurar-peticoes')
    .setDescription('Ajusta canais, cargos, prazo de expiração (TTL) e limites de história das petições.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addChannelOption((opt) =>
      opt
        .setName('canal_vagas')
        .setDescription('Novo canal do quadro de vagas')
        .addChannelTypes(ChannelType.GuildText),
    )
    .addChannelOption((opt) =>
      opt
        .setName('canal_comece_aqui')
        .setDescription('Novo canal do painel Comece Aqui')
        .addChannelTypes(ChannelType.GuildText),
    )
    .addChannelOption((opt) =>
      opt
        .setName('canal_fila_staff')
        .setDescription('Novo canal de notificações da Staff')
        .addChannelTypes(ChannelType.GuildText),
    )
    .addChannelOption((opt) =>
      opt
        .setName('canal_audit_log')
        .setDescription('Novo canal de auditoria')
        .addChannelTypes(ChannelType.GuildText),
    )
    .addRoleOption((opt) =>
      opt.setName('cargo_aguardando').setDescription('Cargo Aguardando Ficha'),
    )
    .addRoleOption((opt) =>
      opt.setName('cargo_ativo').setDescription('Cargo Personagem Ativo'),
    )
    .addIntegerOption((opt) =>
      opt
        .setName('ttl_horas')
        .setDescription('Prazo de expiração da reserva em horas (1 a 720)')
        .setMinValue(1)
        .setMaxValue(720),
    )
    .addIntegerOption((opt) =>
      opt
        .setName('historia_min')
        .setDescription('Mínimo de caracteres da história (20 a 5000)')
        .setMinValue(20)
        .setMaxValue(5000),
    )
    .addIntegerOption((opt) =>
      opt
        .setName('historia_max')
        .setDescription('Máximo de caracteres da história (500 a 50000)')
        .setMinValue(500)
        .setMaxValue(50000),
    ),

  async execute(interaction) {
    if (!(await requireRoleManager(interaction))) return;
    if (!interaction.guild) {
      await sendEphemeral(interaction, '### Erro\nEste comando só funciona em um servidor.');
      return;
    }

    const current = await getGuildRpConfig(interaction.guildId);
    const patch = {};

    const chVagas = interaction.options.getChannel('canal_vagas');
    const chStart = interaction.options.getChannel('canal_comece_aqui');
    const chQueue = interaction.options.getChannel('canal_fila_staff');
    const chAudit = interaction.options.getChannel('canal_audit_log');
    const roleAwaiting = interaction.options.getRole('cargo_aguardando');
    const roleActive = interaction.options.getRole('cargo_ativo');
    const ttlHours = interaction.options.getInteger('ttl_horas');
    const storyMin = interaction.options.getInteger('historia_min');
    const storyMax = interaction.options.getInteger('historia_max');

    if (chVagas) {
      patch.vacanciesChannelId = chVagas.id;
      if (chVagas.id !== current.vacanciesChannelId) patch.vacanciesMessageIds = [];
    }
    if (chStart) {
      patch.startHereChannelId = chStart.id;
      if (chStart.id !== current.startHereChannelId) patch.startHereMessageId = '';
    }
    if (chQueue) patch.staffQueueChannelId = chQueue.id;
    if (chAudit) patch.auditLogChannelId = chAudit.id;
    if (roleAwaiting) patch.awaitingSheetRoleId = roleAwaiting.id;
    if (roleActive) patch.activeCharacterRoleId = roleActive.id;
    if (ttlHours !== null) patch.reservationTtlHours = ttlHours;
    if (storyMin !== null) patch.storyMinChars = storyMin;
    if (storyMax !== null) patch.storyMaxChars = storyMax;

    const effectiveMin = patch.storyMinChars ?? current.storyMinChars;
    const effectiveMax = patch.storyMaxChars ?? current.storyMaxChars;
    if (effectiveMin >= effectiveMax) {
      await sendEphemeral(interaction, '### Configuração inválida\n`historia_min` deve ser menor que `historia_max`.');
      return;
    }

    let saved = await saveGuildRpConfig(interaction.guildId, patch);
    if (chStart) {
      saved = await publishOrUpdateStartHerePanel(interaction.guild, saved);
    }
    if (chVagas) {
      await refreshVacancyBoard(interaction.client, interaction.guildId);
    }

    const lines = [
      '### Parâmetros de Petições Atualizados',
      `• **Quadro de Vagas:** ${saved.vacanciesChannelId ? `<#${saved.vacanciesChannelId}>` : 'Não definido'}`,
      `• **Comece Aqui:** ${saved.startHereChannelId ? `<#${saved.startHereChannelId}>` : 'Não definido'}`,
      `• **Fila Staff:** ${saved.staffQueueChannelId ? `<#${saved.staffQueueChannelId}>` : 'Não definido'}`,
      `• **Audit Log:** ${saved.auditLogChannelId ? `<#${saved.auditLogChannelId}>` : 'Não definido'}`,
      `• **Cargo Aguardando:** ${saved.awaitingSheetRoleId ? `<@&${saved.awaitingSheetRoleId}>` : 'Não definido'}`,
      `• **Cargo Ativo:** ${saved.activeCharacterRoleId ? `<@&${saved.activeCharacterRoleId}>` : 'Não definido'}`,
      `• **TTL de Reserva:** ${saved.reservationTtlHours}h`,
      `• **Limites da História:** ${saved.storyMinChars} a ${saved.storyMaxChars} caracteres`,
    ];

    await sendEphemeral(interaction, lines.join('\n'));
  },
};
