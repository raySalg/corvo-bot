const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { requireRoleManager } = require('../utils/permissions');
const { sendEphemeral } = require('../utils/interactionReply');
const {
  listPlayableHouses,
  getRpHouseById,
  setRpHouseMaxSlots,
} = require('../services/rpHouses');
const { refreshVacancyBoard } = require('../services/rpVacancyBoard');
const {
  resetPlayerSheet,
  adminUnlockSheet,
  adminLockSheet,
  adminAddPlayerToHouse,
  adminTransferPlayerHouse,
  adminSetAttributes,
  adminEditSkills,
  adminSetBlessing,
  adminSetSecrets,
  adminSetSovereign,
  listGuildSheets,
} = require('../services/rpSheetService');
const { ACTIVE_STATUSES } = require('../models/CharacterSheet');
const {
  ATTRIBUTE_GRADES,
  SKILLS_CATALOG,
  INITIAL_BLESSINGS,
  BLESSING_CATEGORY_MAP,
  ATTRIBUTE_MAP,
  formatAttributesMultiline,
  formatSkillsInline,
  formatBlessingsInline,
} = require('../constants/rpRules');

const GRADE_CHOICES = ATTRIBUTE_GRADES.map((g) => ({ name: g.label, value: g.id }));

async function resolvePlayableHouse(guildId, input) {
  const trimmed = String(input || '').trim();
  const byId = await getRpHouseById(guildId, trimmed);
  if (byId) return byId;
  const playable = await listPlayableHouses(guildId);
  const lower = trimmed.toLowerCase();
  return (
    playable.find((h) => h.name.toLowerCase() === lower) ||
    playable.find((h) => h.name.toLowerCase().includes(lower)) ||
    null
  );
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('gerenciar-ficha')
    .setDescription('Correções manuais da Staff em fichas, vagas de Casas, atributos, habilidades, bênçãos e segredos.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addSubcommand((sub) =>
      sub
        .setName('desbloquear')
        .setDescription('Desbloqueia a ficha e o tópico privado de um jogador para novas alterações.')
        .addUserOption((opt) =>
          opt.setName('jogador').setDescription('Jogador alvo').setRequired(true),
        )
        .addStringOption((opt) =>
          opt
            .setName('etapa')
            .setDescription('O que liberar para edição (padrão: Tudo)')
            .addChoices(
              { name: 'Tudo', value: 'all' },
              { name: 'Nome', value: 'identity' },
              { name: 'Atributos', value: 'attributes' },
              { name: 'Habilidades', value: 'skills' },
              { name: 'Bênção Inicial', value: 'blessing' },
              { name: 'Segredos', value: 'secrets' },
              { name: 'Lorde Soberano', value: 'sovereign' },
            ),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('desbloquear-sem-bencaos')
        .setDescription('Reabre a etapa de Bênção Inicial para todos os jogadores com ficha ativa sem bênçãos.')
        .addBooleanOption((opt) =>
          opt.setName('confirmar').setDescription('Confirma a reabertura em lote').setRequired(true),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('bloquear')
        .setDescription('Trava novamente a ficha e o tópico privado de um jogador contra edições.')
        .addUserOption((opt) =>
          opt.setName('jogador').setDescription('Jogador alvo').setRequired(true),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('adicionar-vaga')
        .setDescription('Adiciona manualmente um jogador a uma vaga de Casa jogável.')
        .addUserOption((opt) =>
          opt.setName('jogador').setDescription('Jogador alvo').setRequired(true),
        )
        .addStringOption((opt) =>
          opt.setName('casa').setDescription('Casa jogável').setRequired(true).setAutocomplete(true),
        )
        .addBooleanOption((opt) =>
          opt.setName('soberano').setDescription('Marcar este jogador como Lorde Soberano da Casa?'),
        )
        .addBooleanOption((opt) =>
          opt.setName('aprovar_direto').setDescription('Já aprovar a ficha e entregar o cargo da Casa imediatamente?'),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('remover-vaga')
        .setDescription('Remove manualmente um jogador da sua vaga atual na Casa e fecha o tópico.')
        .addUserOption((opt) =>
          opt.setName('jogador').setDescription('Jogador alvo').setRequired(true),
        )
        .addStringOption((opt) =>
          opt
            .setName('historico')
            .setDescription('Manter no histórico da Casa?')
            .addChoices(
              { name: 'Mover para histórico', value: 'mover' },
              { name: 'Limpar sem histórico', value: 'limpar' },
            ),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('trocar-casa')
        .setDescription('Transfere manualmente um jogador para outra Casa jogável (atualiza vagas e cargos).')
        .addUserOption((opt) =>
          opt.setName('jogador').setDescription('Jogador alvo').setRequired(true),
        )
        .addStringOption((opt) =>
          opt.setName('nova_casa').setDescription('Nova Casa jogável').setRequired(true).setAutocomplete(true),
        )
        .addBooleanOption((opt) =>
          opt.setName('soberano').setDescription('Assumir Lorde Soberano na nova Casa?'),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('definir-vagas-casa')
        .setDescription('Altera o limite de vagas de uma Casa (padrão: 4 = 3 membros + 1 Lorde/Lady; 0 = ilimitadas).')
        .addStringOption((opt) =>
          opt.setName('casa').setDescription('Casa jogável').setRequired(true).setAutocomplete(true),
        )
        .addIntegerOption((opt) =>
          opt
            .setName('vagas')
            .setDescription('Total de vagas (padrão 4 = 3 membros + 1 Soberano; 0 = ilimitadas)')
            .setRequired(true)
            .setMinValue(0)
            .setMaxValue(200),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('editar-atributos')
        .setDescription('Corrige manualmente a classificação dos 5 atributos de um jogador.')
        .addUserOption((opt) =>
          opt.setName('jogador').setDescription('Jogador alvo').setRequired(true),
        )
        .addStringOption((opt) =>
          opt.setName('social').setDescription('Social').setRequired(true).addChoices(...GRADE_CHOICES),
        )
        .addStringOption((opt) =>
          opt.setName('fisico').setDescription('Físico').setRequired(true).addChoices(...GRADE_CHOICES),
        )
        .addStringOption((opt) =>
          opt.setName('destreza').setDescription('Destreza').setRequired(true).addChoices(...GRADE_CHOICES),
        )
        .addStringOption((opt) =>
          opt.setName('intelecto').setDescription('Intelecto').setRequired(true).addChoices(...GRADE_CHOICES),
        )
        .addStringOption((opt) =>
          opt.setName('sabedoria').setDescription('Sabedoria').setRequired(true).addChoices(...GRADE_CHOICES),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('editar-habilidades')
        .setDescription('Adiciona, remove ou limpa manualmente habilidades da ficha de um jogador.')
        .addUserOption((opt) =>
          opt.setName('jogador').setDescription('Jogador alvo').setRequired(true),
        )
        .addStringOption((opt) =>
          opt
            .setName('acao')
            .setDescription('Ação nas habilidades')
            .setRequired(true)
            .addChoices(
              { name: 'Adicionar habilidade', value: 'adicionar' },
              { name: 'Remover habilidade', value: 'remover' },
              { name: 'Limpar todas', value: 'limpar' },
            ),
        )
        .addStringOption((opt) =>
          opt
            .setName('habilidade')
            .setDescription('Habilidade alvo (obrigatório para adicionar/remover)')
            .setAutocomplete(true),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('editar-bencao')
        .setDescription('Define ou remove manualmente a Bênção Inicial de um jogador.')
        .addUserOption((opt) =>
          opt.setName('jogador').setDescription('Jogador alvo').setRequired(true),
        )
        .addStringOption((opt) =>
          opt
            .setName('bencao')
            .setDescription('Bênção desejada (ou "Nenhuma" para limpar)')
            .setRequired(true)
            .setAutocomplete(true),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('editar-segredos')
        .setDescription('Altera ou limpa manualmente os segredos da ficha de um jogador.')
        .addUserOption((opt) =>
          opt.setName('jogador').setDescription('Jogador alvo').setRequired(true),
        )
        .addStringOption((opt) =>
          opt
            .setName('segredos')
            .setDescription('Novo texto de segredos (deixe vazio para limpar)')
            .setMaxLength(2000),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName('editar-soberano')
        .setDescription('Define manualmente se um jogador ocupa ou não a vaga de Lorde Soberano da Casa.')
        .addUserOption((opt) =>
          opt.setName('jogador').setDescription('Jogador alvo').setRequired(true),
        )
        .addBooleanOption((opt) =>
          opt.setName('soberano').setDescription('Sim = Lorde Soberano | Não = membro comum').setRequired(true),
        ),
    ),

  async autocomplete(interaction) {
    try {
      const focusedOption = interaction.options.getFocused(true);
      const name = focusedOption?.name || '';
      const q = String(focusedOption?.value || '').trim().toLowerCase();

      if (name === 'casa' || name === 'nova_casa') {
        const houses = await listPlayableHouses(interaction.guildId);
        const matches = houses
          .filter((h) => !q || h.name.toLowerCase().includes(q))
          .slice(0, 25)
          .map((h) => {
            const slots = h.maxSlots > 0 ? `${h.occupiedCount}/${h.maxSlots}` : `${h.occupiedCount}/∞`;
            return { name: `${h.name} (${slots})`.slice(0, 100), value: h.id };
          });
        await interaction.respond(matches);
        return;
      }

      if (name === 'habilidade') {
        const matches = SKILLS_CATALOG.filter((s) => {
          const attrLabel = ATTRIBUTE_MAP.get(s.attribute)?.label || s.attribute;
          return !q || s.name.toLowerCase().includes(q) || attrLabel.toLowerCase().includes(q);
        })
          .slice(0, 25)
          .map((s) => {
            const attrLabel = ATTRIBUTE_MAP.get(s.attribute)?.label || s.attribute;
            return { name: `${s.name} (${attrLabel} · ${s.bonus})`.slice(0, 100), value: s.id };
          });
        await interaction.respond(matches);
        return;
      }

      if (name === 'bencao') {
        const base = [{ name: 'Nenhuma (remover bênção)', value: 'nenhuma' }];
        const matches = INITIAL_BLESSINGS.filter((b) => {
          const cat = BLESSING_CATEGORY_MAP.get(b.category)?.label || '';
          return !q || b.label.toLowerCase().includes(q) || cat.toLowerCase().includes(q);
        }).map((b) => {
          const cat = BLESSING_CATEGORY_MAP.get(b.category)?.label || '';
          return { name: `${b.label}${cat ? ` (${cat})` : ''}`.slice(0, 100), value: b.id };
        });
        const combined = (!q || 'nenhuma'.includes(q) ? [...base, ...matches] : matches).slice(0, 25);
        await interaction.respond(combined);
        return;
      }

      await interaction.respond([]);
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

    if (sub === 'desbloquear') {
      const targetUser = interaction.options.getUser('jogador', true);
      const step = interaction.options.getString('etapa') || 'all';
      const updated = await adminUnlockSheet({
        client: interaction.client,
        guild,
        actorId: interaction.user.id,
        targetUserId: targetUser.id,
        step,
      });
      await sendEphemeral(
        interaction,
        `### Ficha Desbloqueada\n• **Jogador:** <@${targetUser.id}>\n• **Casa:** ${updated.houseName}\n• **Liberado:** ${step === 'all' ? 'Todos os campos' : step}${updated.threadId ? `\n• **Tópico:** <#${updated.threadId}>` : ''}`,
      );
      return;
    }

    if (sub === 'desbloquear-sem-bencaos') {
      if (!interaction.options.getBoolean('confirmar', true)) {
        await sendEphemeral(interaction, '### Cancelado\nNada foi alterado. Use `confirmar: True` para executar.');
        return;
      }
      await interaction.deferReply({ ephemeral: true });
      const sheets = await listGuildSheets(String(guild.id), ACTIVE_STATUSES);
      const alvos = sheets.filter((sh) => !Array.isArray(sh.blessings) || sh.blessings.length === 0);
      const ok = [];
      const falhas = [];
      for (const sh of alvos) {
        try {
          await adminUnlockSheet({
            client: interaction.client,
            guild,
            actorId: interaction.user.id,
            targetUserId: sh.userId,
            step: 'blessing',
          });
          ok.push(sh.userId);
        } catch (err) {
          falhas.push(`<@${sh.userId}>: ${err.message || 'erro'}`);
        }
        await new Promise((r) => setTimeout(r, 1200));
      }
      const lista = ok.length ? ok.map((id) => `<@${id}>`).join(', ') : 'nenhum';
      const erros = falhas.length ? `\n• **Falhas (${falhas.length}):**\n${falhas.join('\n')}` : '';
      await interaction.editReply(
        `### Bênçãos reabertas\n• **Fichas ativas:** ${sheets.length}\n• **Sem bênçãos:** ${alvos.length}\n• **Reabertas:** ${ok.length}\n• **Jogadores:** ${lista}${erros}`,
      );
      return;
    }

    if (sub === 'bloquear') {
      const targetUser = interaction.options.getUser('jogador', true);
      const updated = await adminLockSheet({
        client: interaction.client,
        guild,
        actorId: interaction.user.id,
        targetUserId: targetUser.id,
      });
      await sendEphemeral(
        interaction,
        `### Ficha Bloqueada\n• **Jogador:** <@${targetUser.id}>\n• **Casa:** ${updated.houseName}\n• **Status:** ${updated.status}`,
      );
      return;
    }

    if (sub === 'adicionar-vaga') {
      const targetUser = interaction.options.getUser('jogador', true);
      const houseInput = interaction.options.getString('casa', true);
      const isSovereign = Boolean(interaction.options.getBoolean('soberano'));
      const autoApprove = Boolean(interaction.options.getBoolean('aprovar_direto'));

      const house = await resolvePlayableHouse(guild.id, houseInput);
      if (!house || !house.playable) {
        await sendEphemeral(interaction, '### Casa não encontrada\nSelecione uma Casa Jogável válida no autocompletar.');
        return;
      }

      const result = await adminAddPlayerToHouse({
        client: interaction.client,
        guild,
        actorId: interaction.user.id,
        targetUserId: targetUser.id,
        houseId: house.id,
        isSovereign,
        autoApprove,
      });
      await sendEphemeral(
        interaction,
        [
          '### Jogador Adicionado à Vaga',
          `• **Jogador:** <@${targetUser.id}>`,
          `• **Casa:** ${result.house.name}`,
          `• **Lorde Soberano:** ${isSovereign ? 'Sim' : 'Não'}`,
          `• **Aprovado direto:** ${autoApprove ? 'Sim' : 'Não (aguardando ficha)'}`,
          result.thread ? `• **Tópico privado:** <#${result.thread.id}>` : null,
          result.threadError ? `• **Aviso:** ${result.threadError}` : null,
        ]
          .filter(Boolean)
          .join('\n'),
      );
      return;
    }

    if (sub === 'remover-vaga') {
      const targetUser = interaction.options.getUser('jogador', true);
      const historyChoice = interaction.options.getString('historico') || 'mover';
      const updated = await resetPlayerSheet({
        client: interaction.client,
        guild,
        actorId: interaction.user.id,
        targetUserId: targetUser.id,
        archiveToPast: historyChoice !== 'limpar',
      });
      await sendEphemeral(
        interaction,
        `### Vaga Removida\n<@${targetUser.id}> foi removido da **${updated.houseName}**, o tópico foi fechado e a vaga foi liberada.`,
      );
      return;
    }

    if (sub === 'trocar-casa') {
      const targetUser = interaction.options.getUser('jogador', true);
      const newHouseInput = interaction.options.getString('nova_casa', true);
      const isSovereign = Boolean(interaction.options.getBoolean('soberano'));
      const newHouse = await resolvePlayableHouse(guild.id, newHouseInput);
      if (!newHouse || !newHouse.playable) {
        await sendEphemeral(interaction, '### Casa não encontrada\nSelecione uma Casa Jogável válida no autocompletar.');
        return;
      }
      const { oldHouse } = await adminTransferPlayerHouse({
        client: interaction.client,
        guild,
        actorId: interaction.user.id,
        targetUserId: targetUser.id,
        newHouseId: newHouse.id,
        isSovereign,
      });
      await sendEphemeral(
        interaction,
        `### Casa Alterada\n• **Jogador:** <@${targetUser.id}>\n• **De:** ${oldHouse?.name || 'Anterior'}\n• **Para:** ${newHouse.name}\n• **Lorde Soberano:** ${isSovereign ? 'Sim' : 'Não'}`,
      );
      return;
    }

    if (sub === 'definir-vagas-casa') {
      const houseInput = interaction.options.getString('casa', true);
      const maxSlots = interaction.options.getInteger('vagas', true);
      const house = await resolvePlayableHouse(guild.id, houseInput);
      if (!house) {
        await sendEphemeral(interaction, '### Casa não encontrada\nSelecione uma Casa válida no autocompletar.');
        return;
      }
      const updated = await setRpHouseMaxSlots(guild.id, house.id, maxSlots);
      await refreshVacancyBoard(interaction.client, guild.id).catch(() => {});
      await sendEphemeral(
        interaction,
        `### Vagas da Casa Atualizadas\n• **Casa:** ${updated.name}\n• **Vagas:** ${updated.maxSlots > 0 ? `${updated.occupiedCount}/${updated.maxSlots}` : `${updated.occupiedCount}/∞ (ilimitadas)`}`,
      );
      return;
    }

    if (sub === 'editar-atributos') {
      const targetUser = interaction.options.getUser('jogador', true);
      const attributesInput = {
        social: interaction.options.getString('social', true),
        fisico: interaction.options.getString('fisico', true),
        destreza: interaction.options.getString('destreza', true),
        intelecto: interaction.options.getString('intelecto', true),
        sabedoria: interaction.options.getString('sabedoria', true),
      };
      const updated = await adminSetAttributes({
        client: interaction.client,
        guild,
        actorId: interaction.user.id,
        targetUserId: targetUser.id,
        attributesInput,
      });
      await sendEphemeral(
        interaction,
        `### Atributos Atualizados (<@${targetUser.id}>)\n${formatAttributesMultiline(updated.attributes)}`,
      );
      return;
    }

    if (sub === 'editar-habilidades') {
      const targetUser = interaction.options.getUser('jogador', true);
      const action = interaction.options.getString('acao', true);
      const skillId = interaction.options.getString('habilidade') || '';
      const updated = await adminEditSkills({
        client: interaction.client,
        guild,
        actorId: interaction.user.id,
        targetUserId: targetUser.id,
        action,
        skillId,
      });
      await sendEphemeral(
        interaction,
        `### Habilidades Atualizadas (<@${targetUser.id}>)\n${formatSkillsInline(updated.skills)}`,
      );
      return;
    }

    if (sub === 'editar-bencao') {
      const targetUser = interaction.options.getUser('jogador', true);
      const blessingId = interaction.options.getString('bencao', true);
      const updated = await adminSetBlessing({
        client: interaction.client,
        guild,
        actorId: interaction.user.id,
        targetUserId: targetUser.id,
        blessingId,
      });
      await sendEphemeral(
        interaction,
        `### Bênção Atualizada (<@${targetUser.id}>)\n${formatBlessingsInline(updated.blessings)}`,
      );
      return;
    }

    if (sub === 'editar-segredos') {
      const targetUser = interaction.options.getUser('jogador', true);
      const secrets = interaction.options.getString('segredos') || '';
      const updated = await adminSetSecrets({
        client: interaction.client,
        guild,
        actorId: interaction.user.id,
        targetUserId: targetUser.id,
        secrets,
      });
      await sendEphemeral(
        interaction,
        updated.secrets
          ? `### Segredos Atualizados (<@${targetUser.id}>)\nSegredos gravados com sucesso na ficha.`
          : `### Segredos Limpos (<@${targetUser.id}>)\nO campo de segredos foi esvaziado.`,
      );
      return;
    }

    if (sub === 'editar-soberano') {
      const targetUser = interaction.options.getUser('jogador', true);
      const isSovereign = interaction.options.getBoolean('soberano', true);
      const updated = await adminSetSovereign({
        client: interaction.client,
        guild,
        actorId: interaction.user.id,
        targetUserId: targetUser.id,
        isSovereign,
      });
      await sendEphemeral(
        interaction,
        `### Lorde Soberano Atualizado\n• **Jogador:** <@${targetUser.id}>\n• **Casa:** ${updated.houseName}\n• **Lorde Soberano:** ${isSovereign ? 'Sim 👑' : 'Não'}`,
      );
    }
  },
};
