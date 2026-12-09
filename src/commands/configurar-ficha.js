const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');
const { requireRoleManager } = require('../utils/permissions');
const { sendEphemeral } = require('../utils/interactionReply');
const {
  getActiveSheetByUser,
  closePlayerSheet,
  adminEditSheet,
} = require('../services/rpSheetService');
const {
  ALL_TITLES,
  RANKS,
  ARCHETYPES,
  STATUS_LABELS,
  parseAttributesInputLine,
} = require('../constants/rpRules');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('configurar-ficha')
    .setDescription('Ações administrativas sobre fichas de jogadores (resetar, encerrar ou editar).')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addSubcommand((sub) =>
      sub
        .setName('resetar')
        .setDescription('Reseta o vínculo ativo de um jogador com confirmação dupla.')
        .addUserOption((opt) =>
          opt.setName('jogador').setDescription('Jogador alvo').setRequired(true),
        )
        .addStringOption((opt) =>
          opt
            .setName('historico')
            .setDescription('Destino do registro na Casa')
            .addChoices(
              { name: 'Mover para Reservas anteriores', value: 'mover' },
              { name: 'Limpar sem histórico', value: 'limpar' },
            ),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('encerrar')
        .setDescription('Arquiva o personagem no memorial da Casa e libera a vaga do jogador.')
        .addUserOption((opt) =>
          opt.setName('jogador').setDescription('Jogador alvo').setRequired(true),
        )
        .addStringOption((opt) =>
          opt
            .setName('motivo')
            .setDescription('Motivo do encerramento')
            .setRequired(true)
            .addChoices(
              { name: 'Morte em RP', value: 'morte' },
              { name: 'Aposentadoria', value: 'aposentadoria' },
            ),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('editar')
        .setDescription('Ajuste direto de campos e atribuição de Títulos exclusivos da Staff.')
        .addUserOption((opt) =>
          opt.setName('jogador').setDescription('Jogador alvo').setRequired(true),
        )
        .addStringOption((opt) =>
          opt
            .setName('titulo')
            .setDescription('Novo Título (inclui Príncipe/Princesa, Soberano/Soberana e Rei/Rainha)')
            .addChoices(
              ...ALL_TITLES.map((t) => ({
                name: t.staffOnly ? `${t.label} (Staff)` : t.label,
                value: t.id,
              })),
            ),
        )
        .addStringOption((opt) =>
          opt
            .setName('rank')
            .setDescription('Novo Rank')
            .addChoices(...RANKS.map((r) => ({ name: r, value: r }))),
        )
        .addStringOption((opt) =>
          opt
            .setName('arquetipo')
            .setDescription('Novo Arquétipo')
            .addChoices(...ARCHETYPES.map((a) => ({ name: a, value: a }))),
        )
        .addStringOption((opt) =>
          opt.setName('nome').setDescription('Novo nome do personagem').setMaxLength(80),
        )
        .addIntegerOption((opt) =>
          opt.setName('idade').setDescription('Nova idade').setMinValue(12).setMaxValue(120),
        )
        .addStringOption((opt) =>
          opt.setName('alcunha').setDescription('Nova alcunha/epíteto').setMaxLength(80),
        )
        .addStringOption((opt) =>
          opt.setName('regiao').setDescription('Nova região de origem').setMaxLength(80),
        )
        .addStringOption((opt) =>
          opt.setName('religiao').setDescription('Nova religião').setMaxLength(80),
        )
        .addStringOption((opt) =>
          opt
            .setName('atributos')
            .setDescription('Atributos M/I/D/V/E separados por / (ex.: 7/6/6/5/5)')
            .setMaxLength(20),
        ),
    ),

  async execute(interaction) {
    if (!(await requireRoleManager(interaction))) return;
    if (!interaction.guild) {
      await sendEphemeral(interaction, '### Erro\nEste comando só funciona em um servidor.');
      return;
    }

    const sub = interaction.options.getSubcommand(true);
    const targetUser = interaction.options.getUser('jogador', true);

    if (sub === 'resetar') {
      const sheet = await getActiveSheetByUser(interaction.guildId, targetUser.id);
      if (!sheet) {
        await sendEphemeral(interaction, `### Sem vínculo ativo\n<@${targetUser.id}> não possui petição ou ficha ativa.`);
        return;
      }

      const historyChoice = interaction.options.getString('historico') || 'mover';
      const archiveFlag = historyChoice === 'limpar' ? '0' : '1';
      const historyLabel = archiveFlag === '1' ? 'Mover para **Reservas anteriores**' : '**Limpar sem histórico**';

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`rp:admin:reset-confirm:${targetUser.id}:${archiveFlag}`)
          .setLabel('Confirmar Reset Definitivo')
          .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
          .setCustomId(`rp:admin:reset-cancel:${targetUser.id}`)
          .setLabel('Cancelar')
          .setStyle(ButtonStyle.Secondary),
      );

      await sendEphemeral(interaction, {
        content: [
          '### Confirmação Dupla — Resetar Cadastro',
          `• **Jogador:** <@${targetUser.id}>`,
          `• **Personagem:** ${sheet.identity?.name || 'Sem nome'} (${sheet.houseName})`,
          `• **Status atual:** ${STATUS_LABELS[sheet.status] || sheet.status}`,
          `• **Histórico na Casa:** ${historyLabel}`,
          '',
          'Esta ação remove cargos de ficha, arquiva o tópico e libera imediatamente a vaga na Casa.',
        ].join('\n'),
        components: [row],
      });
      return;
    }

    if (sub === 'encerrar') {
      const reason = interaction.options.getString('motivo', true);
      const updated = await closePlayerSheet({
        client: interaction.client,
        guild: interaction.guild,
        actorId: interaction.user.id,
        targetUserId: targetUser.id,
        reason,
      });
      await sendEphemeral(
        interaction,
        `### Personagem encerrado (${reason})\n**${updated.identity?.name || 'Personagem'}** foi movido para o memorial da **${updated.houseName}** e <@${targetUser.id}> já pode criar um novo personagem.`,
      );
      return;
    }

    if (sub === 'editar') {
      const attrRaw = interaction.options.getString('atributos');
      let attributes;
      if (attrRaw) {
        attributes = parseAttributesInputLine(attrRaw);
        if (!attributes) {
          await sendEphemeral(
            interaction,
            '### Formato inválido\nInforme os 5 atributos no formato `M/I/D/V/E` (ex.: `7/6/6/5/5`).',
          );
          return;
        }
      }

      const updates = {
        title: interaction.options.getString('titulo') || undefined,
        rank: interaction.options.getString('rank') || undefined,
        archetype: interaction.options.getString('arquetipo') || undefined,
        name: interaction.options.getString('nome') ?? undefined,
        age: interaction.options.getInteger('idade') ?? undefined,
        epithet: interaction.options.getString('alcunha') ?? undefined,
        region: interaction.options.getString('regiao') ?? undefined,
        religion: interaction.options.getString('religiao') ?? undefined,
        attributes,
      };

      const hasAnyUpdate = Object.values(updates).some((v) => v !== undefined);
      if (!hasAnyUpdate) {
        await sendEphemeral(interaction, '### Nada para alterar\nInforme ao menos um campo para editar.');
        return;
      }

      const updated = await adminEditSheet({
        client: interaction.client,
        guild: interaction.guild,
        actorId: interaction.user.id,
        targetUserId: targetUser.id,
        updates,
      });

      await sendEphemeral(
        interaction,
        `### Ficha atualizada!\n**${updated.identity?.name || 'Sem nome'}** (<@${targetUser.id}>)\n• **Título:** ${updated.classification?.title || '—'} • **Rank:** ${updated.classification?.rank || '—'} • **Arquétipo:** ${updated.classification?.archetype || '—'}`,
      );
    }
  },
};
