const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');
const { requireRoleManager } = require('../utils/permissions');
const { sendEphemeral } = require('../utils/interactionReply');
const {
  getGuildRpConfig,
  saveGuildRpConfig,
  inspectBotPermissions,
} = require('../services/rpConfigService');
const { listPlayableHouses, getRpHouseById, setRpHouseRole } = require('../services/rpHouses');
const { refreshVacancyBoard } = require('../services/rpVacancyBoard');
const { refreshBlessingsBoard } = require('../services/rpBlessingsBoard');
const { getActiveSheetByUser, closePlayerSheet } = require('../services/rpSheetService');
const {
  STATUS_LABELS,
  INITIAL_BLESSINGS,
  BLESSING_CATEGORY_MAP,
  getBlessingSpec,
} = require('../constants/rpRules');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('configurar-fichas')
    .setDescription('Configura o sistema completo de petições, fichas, canais, cargos das casas e ações administrativas.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addSubcommand((sub) =>
      sub
        .setName('sistema')
        .setDescription('Define chat-peticao, chat_registro, cargo aprovador e parâmetros das fichas.')
        .addChannelOption((opt) =>
          opt
            .setName('chat_peticao')
            .setDescription('Canal do quadro de vagas com os botões das casas jogáveis')
            .addChannelTypes(ChannelType.GuildText),
        )
        .addChannelOption((opt) =>
          opt
            .setName('chat_registro')
            .setDescription('Canal de texto onde o bot abre os tópicos privados das fichas')
            .addChannelTypes(ChannelType.GuildText),
        )
        .addChannelOption((opt) =>
          opt
            .setName('chat_gestao_casas')
            .setDescription('Canal (texto ou fórum) onde o bot cria automaticamente o tópico de gestão de cada Casa')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildForum),
        )
        .addRoleOption((opt) =>
          opt
            .setName('cargo_aprovador')
            .setDescription('Cargo marcado no chat_registro e autorizado a usar /aprovado e /reprovado'),
        )
        .addRoleOption((opt) =>
          opt
            .setName('cargo_aguardando')
            .setDescription('Cargo opcional entregue enquanto o jogador preenche a ficha'),
        )
        .addRoleOption((opt) =>
          opt
            .setName('cargo_ativo')
            .setDescription('Cargo opcional geral de personagem ativo (além do cargo da casa)'),
        )
        .addIntegerOption((opt) =>
          opt
            .setName('ttl_horas')
            .setDescription('Prazo de expiração da reserva em horas (1 a 720)')
            .setMinValue(1)
            .setMaxValue(720),
        )
        .addBooleanOption((opt) =>
          opt
            .setName('remover_vaga_ao_sair')
            .setDescription('Remover automaticamente a vaga (casa e bênção) quando um membro sair do servidor? (padrão: Sim)'),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('cargo-casa')
        .setDescription('Define o cargo Discord entregue ao jogador ao ser aprovado em uma casa jogável.')
        .addStringOption((opt) =>
          opt
            .setName('casa')
            .setDescription('Nome da casa jogável')
            .setRequired(true)
            .setAutocomplete(true),
        )
        .addRoleOption((opt) =>
          opt
            .setName('cargo')
            .setDescription('Cargo Discord da casa (entregue no /aprovado)')
            .setRequired(true),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('vaga-bencao')
        .setDescription('Define a quantidade de vagas de uma Bênção Inicial (-1 ilimitada, 0 fechada).')
        .addStringOption((opt) =>
          opt
            .setName('bencao')
            .setDescription('Nome da bênção')
            .setRequired(true)
            .setAutocomplete(true),
        )
        .addIntegerOption((opt) =>
          opt
            .setName('vagas')
            .setDescription('-1 = ilimitadas | 0 = fechada | 1..200 = limite máximo')
            .setRequired(true)
            .setMinValue(-1)
            .setMaxValue(200),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('status')
        .setDescription('Exibe a configuração atual do sistema de fichas e atualiza o quadro em chat-peticao.'),
    )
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
    ),

  async autocomplete(interaction) {
    try {
      const focusedOption = interaction.options.getFocused(true);
      const focused = String(focusedOption?.value || '').trim().toLowerCase();

      if (focusedOption?.name === 'bencao') {
        const matches = INITIAL_BLESSINGS.filter((b) => {
          const cat = BLESSING_CATEGORY_MAP.get(b.category)?.label || '';
          return (
            !focused ||
            b.label.toLowerCase().includes(focused) ||
            b.id.includes(focused) ||
            cat.toLowerCase().includes(focused)
          );
        })
          .slice(0, 25)
          .map((b) => {
            const cat = BLESSING_CATEGORY_MAP.get(b.category)?.label || '';
            return {
              name: `${b.label}${cat ? ` (${cat})` : ''}`.slice(0, 100),
              value: b.id,
            };
          });
        await interaction.respond(matches);
        return;
      }

      const houses = await listPlayableHouses(interaction.guildId);
      const matches = houses
        .filter((h) => !focused || h.name.toLowerCase().includes(focused))
        .slice(0, 25)
        .map((h) => ({
          name: `${h.name}${h.roleId ? ' (cargo vinculado)' : ''}`.slice(0, 100),
          value: h.id,
        }));
      await interaction.respond(matches);
    } catch {
      await interaction.respond([]).catch(() => {});
    }
  },

  async execute(interaction) {
    if (!(await requireRoleManager(interaction))) return;
    const guild =
      interaction.guild ||
      (interaction.guildId ? await interaction.client.guilds.fetch(interaction.guildId).catch(() => null) : null);
    if (!guild) {
      await sendEphemeral(interaction, '### Erro\nEste comando só funciona em um servidor.');
      return;
    }

    const sub = interaction.options.getSubcommand(true);

    if (sub === 'sistema') {
      const current = await getGuildRpConfig(guild.id);
      const patch = {
        auditLogChannelId: '',
        startHereChannelId: '',
        staffQueueChannelId: '',
      };

      const chPeticao = interaction.options.getChannel('chat_peticao');
      const chRegistro = interaction.options.getChannel('chat_registro');
      const chGestaoCasas = interaction.options.getChannel('chat_gestao_casas');
      const roleApprover = interaction.options.getRole('cargo_aprovador');
      const roleAwaiting = interaction.options.getRole('cargo_aguardando');
      const roleActive = interaction.options.getRole('cargo_ativo');
      const ttlHours = interaction.options.getInteger('ttl_horas');
      const removeSlotOnLeave = interaction.options.getBoolean('remover_vaga_ao_sair');

      if (chPeticao) {
        patch.vacanciesChannelId = chPeticao.id;
        if (chPeticao.id !== current.vacanciesChannelId) patch.vacanciesMessageIds = [];
      }
      if (chRegistro) patch.registrationChannelId = chRegistro.id;
      if (chGestaoCasas) patch.houseManagementChannelId = chGestaoCasas.id;
      if (roleApprover) patch.approverRoleId = roleApprover.id;
      if (roleAwaiting) patch.awaitingSheetRoleId = roleAwaiting.id;
      if (roleActive) patch.activeCharacterRoleId = roleActive.id;
      if (ttlHours !== null) patch.reservationTtlHours = ttlHours;
      if (removeSlotOnLeave !== null) patch.removeSlotOnLeave = removeSlotOnLeave;

      const saved = await saveGuildRpConfig(guild.id, patch);
      const warnings = inspectBotPermissions(guild);

      if (saved.vacanciesChannelId) {
        const board = await refreshVacancyBoard(interaction.client, guild.id);
        if (!board.updated && board.reason) {
          warnings.push(board.reason);
        }
      }

      const lines = [
        '### Sistema de Fichas Atualizado',
        `• **chat-peticao (vagas e botões):** ${saved.vacanciesChannelId ? `<#${saved.vacanciesChannelId}>` : 'Não definido'}`,
        `• **chat_registro (tópicos e aprovação):** ${saved.registrationChannelId ? `<#${saved.registrationChannelId}>` : 'Não definido'}`,
        `• **chat_gestao_casas (tópicos de gestão):** ${saved.houseManagementChannelId ? `<#${saved.houseManagementChannelId}>` : 'Não definido'}`,
        `• **Cargo Aprovador:** ${saved.approverRoleId ? `<@&${saved.approverRoleId}>` : 'Não definido'}`,
        `• **Cargo Aguardando (opcional):** ${saved.awaitingSheetRoleId ? `<@&${saved.awaitingSheetRoleId}>` : 'Não definido'}`,
        `• **Cargo Ativo (opcional):** ${saved.activeCharacterRoleId ? `<@&${saved.activeCharacterRoleId}>` : 'Não definido'}`,
        `• **Prazo (TTL):** ${saved.reservationTtlHours}h`,
        `• **Remover vaga ao sair do servidor:** ${saved.removeSlotOnLeave ? 'Sim (ativo)' : 'Não (desativado)'}`,
        '',
        'Use `/configurar-fichas cargo-casa` para vincular o cargo de cada Casa jogável.',
      ];

      if (warnings.length > 0) {
        lines.push('', '**Avisos:**', ...warnings.map((w) => `• ${w}`));
      }

      await sendEphemeral(interaction, lines.join('\n'));
      return;
    }

    if (sub === 'cargo-casa') {
      const houseInput = interaction.options.getString('casa', true).trim();
      const role = interaction.options.getRole('cargo', true);

      const playable = await listPlayableHouses(guild.id);
      let house = await getRpHouseById(guild.id, houseInput);
      if (!house) {
        const lower = houseInput.toLowerCase();
        house = playable.find((h) => h.name.toLowerCase() === lower) ||
          playable.find((h) => h.name.toLowerCase().includes(lower));
      }

      if (!house || !house.playable) {
        await sendEphemeral(
          interaction,
          '### Casa não encontrada\nSelecione uma **Casa Jogável** da lista de autocompletar (ou marque a casa como jogável no painel do site).',
        );
        return;
      }

      const updated = await setRpHouseRole(guild.id, house.id, role.id);
      const board = await refreshVacancyBoard(interaction.client, guild.id);
      const lines = [
        '### Cargo da Casa Vinculado',
        `• **Casa:** ${updated.name}`,
        `• **Cargo atribuído no /aprovado:** <@&${role.id}>`,
      ];
      const guildRole = guild.roles?.cache?.get(role.id) || role;
      if (typeof guildRole.editable === 'boolean' && !guildRole.editable) {
        lines.push(
          '',
          `**Aviso:** o cargo **${role.name}** está acima do cargo do bot na hierarquia do servidor. Mova o cargo do bot para cima dele para que a entrega automática funcione.`,
        );
      }
      if (!board.updated && board.reason) {
        lines.push('', `**Aviso:** ${board.reason}`);
      }

      await sendEphemeral(interaction, lines.join('\n'));
      return;
    }

    if (sub === 'vaga-bencao') {
      const blessingInput = interaction.options.getString('bencao', true).trim();
      const slots = interaction.options.getInteger('vagas', true);
      const spec = getBlessingSpec(blessingInput);
      if (!spec) {
        await sendEphemeral(
          interaction,
          '### Bênção não encontrada\nSelecione uma bênção válida na lista de autocompletar.',
        );
        return;
      }

      const config = await getGuildRpConfig(guild.id);
      const nextSlots = { ...(config.blessingSlots || {}) };
      if (slots < 0) {
        delete nextSlots[spec.id];
      } else {
        nextSlots[spec.id] = slots;
      }
      await saveGuildRpConfig(guild.id, { blessingSlots: nextSlots });
      void refreshBlessingsBoard(interaction.client, guild.id).catch(() => {});
      const label = slots < 0 ? 'Ilimitadas' : slots === 0 ? 'Fechada (0 vagas)' : `${slots} vaga(s)`;
      await sendEphemeral(
        interaction,
        `### Vagas de Bênção Atualizadas\n• **Bênção:** ${spec.label}\n• **Limite configurado:** ${label}`,
      );
      return;
    }

    if (sub === 'status') {
      const [config, playable] = await Promise.all([
        getGuildRpConfig(guild.id),
        listPlayableHouses(guild.id),
      ]);
      const board = config.vacanciesChannelId
        ? await refreshVacancyBoard(interaction.client, guild.id)
        : { updated: false, pages: 0 };
      const blessingsBoard = config.blessingsBoardChannelId
        ? await refreshBlessingsBoard(interaction.client, guild.id)
        : { updated: false, pages: 0 };

      const housesLines =
        playable.length > 0
          ? playable
              .slice(0, 25)
              .map((h) => {
                const slots = h.maxSlots > 0 ? `${h.occupiedCount}/${h.maxSlots}` : `${h.occupiedCount}/∞`;
                const roleTxt = h.roleId ? `<@&${h.roleId}>` : '_sem cargo_';
                return `• **${h.name}** (\`${slots}\`) → ${roleTxt}`;
              })
          : ['• Nenhuma casa marcada como jogável no site.'];

      const lines = [
        '### Configuração Atual — Sistema de Fichas',
        `• **chat-peticao:** ${config.vacanciesChannelId ? `<#${config.vacanciesChannelId}>` : 'Não definido'}`,
        `• **chat_registro:** ${config.registrationChannelId ? `<#${config.registrationChannelId}>` : 'Não definido'}`,
        `• **chat_gestao_casas:** ${config.houseManagementChannelId ? `<#${config.houseManagementChannelId}>` : 'Não definido'}`,
        `• **Vagas de Bênçãos:** ${config.blessingsBoardChannelId ? `<#${config.blessingsBoardChannelId}> (${blessingsBoard.updated ? 'atualizado' : blessingsBoard.reason || 'erro'})` : 'Não configurado (use `/vagas-bencaos`)'}`,
        `• **Cargo Aprovador:** ${config.approverRoleId ? `<@&${config.approverRoleId}>` : 'Não definido'}`,
        `• **Cargo Aguardando:** ${config.awaitingSheetRoleId ? `<@&${config.awaitingSheetRoleId}>` : 'Não definido'}`,
        `• **Cargo Ativo:** ${config.activeCharacterRoleId ? `<@&${config.activeCharacterRoleId}>` : 'Não definido'}`,
        `• **TTL de Reserva:** ${config.reservationTtlHours}h`,
        `• **Remover vaga ao sair do servidor:** ${config.removeSlotOnLeave ? 'Sim (ativo)' : 'Não (desativado)'}`,
        `• **Quadro atualizado:** ${board.updated ? `Sim (${board.pages} página(s))` : board.reason || 'Não configurado'}`,
        '',
        '**Casas Jogáveis e Cargos:**',
        ...housesLines,
      ];

      await sendEphemeral(interaction, lines.join('\n').slice(0, 2000));
      return;
    }

    if (sub === 'resetar') {
      const targetUser = interaction.options.getUser('jogador', true);
      const sheet = await getActiveSheetByUser(guild.id, targetUser.id);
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
          `• **Casa:** ${sheet.houseName}`,
          `• **Status atual:** ${STATUS_LABELS[sheet.status] || sheet.status}`,
          `• **Histórico na Casa:** ${historyLabel}`,
          '',
          'Esta ação remove cargos de ficha, fecha o tópico e libera imediatamente a vaga na Casa.',
        ].join('\n'),
        components: [row],
      });
      return;
    }

    if (sub === 'encerrar') {
      const targetUser = interaction.options.getUser('jogador', true);
      const reason = interaction.options.getString('motivo', true);
      const updated = await closePlayerSheet({
        client: interaction.client,
        guild,
        actorId: interaction.user.id,
        targetUserId: targetUser.id,
        reason,
      });
      await sendEphemeral(
        interaction,
        `### Cadastro encerrado (${reason})\nO vínculo de <@${targetUser.id}> na **${updated.houseName}** foi arquivado e a vaga foi liberada.`,
      );
    }
  },
};
