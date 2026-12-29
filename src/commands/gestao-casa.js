const {
  SlashCommandBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');
const { sendEphemeral } = require('../utils/interactionReply');
const { listRpHouses } = require('../services/rpHouses');
const { hasSheetApproverPermission } = require('../services/rpConfigService');
const {
  verifySovereignAuthorization,
  resolveHouseForMember,
  getHouseManagementRecord,
  buildFormattedSheetForHouse,
  ensureHouseManagementThread,
  setHouseWizardStep,
  updateHouseAttributes,
  submitInitialHouseSheet,
  validateInitialHouseSheet,
  reopenInitialHouseSheet,
  staffAdjustHouseAttributes,
  investHouseAttribute,
  buyHouseShips,
  updateHouseTroops,
  updateHouseEconomy,
  closeHouseWeek,
  revertHouseWeek,
} = require('../services/rpHouseManagement');
const {
  MAX_WEEKLY_INVESTMENT_POINTS,
  MIN_TREASURY_LIMIT,
  LOW_TREASURY_WARNING_THRESHOLD,
  LOW_TREASURY_WARNING_TEXT,
  SHIP_ACQUISITION_COST,
  ATTRIBUTE_LABELS,
  ATTR_KEY_ALIASES,
  parsePtNumber,
  formatGold,
  formatInt,
} = require('../constants/houseManagementRules');

const STEP_BUTTON_MAP = Object.freeze({
  'step-id': 'identificacao',
  'step-attrs': 'atributos',
  'step-army': 'exercito',
  'step-review': 'revisao',
});

function shortInput(customId, label, value, { required = true, maxLength = 20, placeholder = '' } = {}) {
  const input = new TextInputBuilder()
    .setCustomId(customId)
    .setLabel(label.slice(0, 45))
    .setStyle(TextInputStyle.Short)
    .setRequired(required)
    .setMaxLength(maxLength);
  if (value !== undefined && value !== null && String(value) !== '') {
    input.setValue(String(value).slice(0, maxLength));
  }
  if (placeholder) input.setPlaceholder(placeholder.slice(0, 100));
  return new ActionRowBuilder().addComponents(input);
}

function buildSectionModal(section, house, record) {
  const titlePrefix = house.name.slice(0, 22);

  if (section === 'attrs1') {
    return new ModalBuilder()
      .setCustomId(`gestao-casa:modal:attrs1:${house.id}`)
      .setTitle(`Atributos 1/2 — ${titlePrefix}`.slice(0, 45))
      .addComponents(
        shortInput('defesa', 'Defesa (0 a 100)', record.defesa, { maxLength: 5 }),
        shortInput('influencia', 'Influência (0 a 100)', record.influencia, { maxLength: 5 }),
        shortInput('lei', 'Lei (0 a 100)', record.lei, { maxLength: 5 }),
        shortInput('terras', 'Terras (0 a 100)', record.terras, { maxLength: 5 }),
      );
  }

  if (section === 'attrs2') {
    return new ModalBuilder()
      .setCustomId(`gestao-casa:modal:attrs2:${house.id}`)
      .setTitle(`Atributos 2/2 — ${titlePrefix}`.slice(0, 45))
      .addComponents(
        shortInput('populacao', 'População (0 a 100)', record.populacao, { maxLength: 5 }),
        shortInput('poder', 'Poder (0 a 100 | máximo = População)', record.poder, { maxLength: 5 }),
        shortInput('riqueza', 'Riqueza (0 a 100)', record.riqueza, { maxLength: 5 }),
      );
  }

  if (section === 'mob') {
    const components = [
      shortInput('infantariaMob', 'Infantaria mobilizada', record.infantariaMob, { maxLength: 10 }),
      shortInput('arqueirosMob', 'Arqueiros mobilizados', record.arqueirosMob, { maxLength: 10 }),
      shortInput('cavalariaMob', 'Cavalaria mobilizada', record.cavalariaMob, { maxLength: 10 }),
      shortInput('marinheirosMob', 'Marinheiros mobilizados', record.marinheirosMob, { maxLength: 10 }),
    ];
    if (!record.initialValidated) {
      components.push(shortInput('navios', 'Navios iniciais (500 dragões/semana cada)', record.navios, { maxLength: 8 }));
    }
    return new ModalBuilder()
      .setCustomId(`gestao-casa:modal:mob:${house.id}`)
      .setTitle(`Mobilizadas — ${titlePrefix}`.slice(0, 45))
      .addComponents(...components);
  }

  if (section === 'naomob') {
    return new ModalBuilder()
      .setCustomId(`gestao-casa:modal:naomob:${house.id}`)
      .setTitle(`Não Mobilizadas — ${titlePrefix}`.slice(0, 45))
      .addComponents(
        shortInput('infantariaNaoMob', 'Infantaria não mobilizada', record.infantariaNaoMob, { maxLength: 10 }),
        shortInput('arqueirosNaoMob', 'Arqueiros não mobilizados', record.arqueirosNaoMob, { maxLength: 10 }),
        shortInput('cavalariaNaoMob', 'Cavalaria não mobilizada', record.cavalariaNaoMob, { maxLength: 10 }),
        shortInput('marinheirosNaoMob', 'Marinheiros não mobilizados', record.marinheirosNaoMob, { maxLength: 10 }),
      );
  }

  if (section === 'staff-eco') {
    return new ModalBuilder()
      .setCustomId(`gestao-casa:modal:staff-eco:${house.id}`)
      .setTitle(`Ajuste Tesouro Staff — ${titlePrefix}`.slice(0, 45))
      .addComponents(
        shortInput('tesouro', 'Tesouro (dragões de ouro)', record.tesouro, { maxLength: 16 }),
      );
  }

  if (section === 'staff-troops') {
    return new ModalBuilder()
      .setCustomId(`gestao-casa:modal:staff-troops:${house.id}`)
      .setTitle(`Ajuste Tropas Staff — ${titlePrefix}`.slice(0, 45))
      .addComponents(
        shortInput('infantaria', 'Infantaria (Mobilizada / Não mobilizada)', `${record.infantariaMob} / ${record.infantariaNaoMob}`, {
          maxLength: 25,
          placeholder: 'Ex.: 18000 / 5000',
        }),
        shortInput('arqueiros', 'Arqueiros (Mobilizados / Não mobilizados)', `${record.arqueirosMob} / ${record.arqueirosNaoMob}`, {
          maxLength: 25,
          placeholder: 'Ex.: 10000 / 2000',
        }),
        shortInput('cavalaria', 'Cavalaria (Mobilizada / Não mobilizada)', `${record.cavalariaMob} / ${record.cavalariaNaoMob}`, {
          maxLength: 25,
          placeholder: 'Ex.: 4000 / 1000',
        }),
        shortInput('marinheiros', 'Marinheiros (Mobilizados / Não mobilizados)', `${record.marinheirosMob} / ${record.marinheirosNaoMob}`, {
          maxLength: 25,
          placeholder: 'Ex.: 4000 / 1000',
        }),
        shortInput('navios', 'Navios (frota atual)', record.navios, { maxLength: 8 }),
      );
  }

  if (section === 'invest') {
    const remaining = Math.max(0, MAX_WEEKLY_INVESTMENT_POINTS - (record.weeklyInvestedPoints || 0));
    return new ModalBuilder()
      .setCustomId(`gestao-casa:modal:invest:${house.id}`)
      .setTitle(`Investir Semanal — ${titlePrefix}`.slice(0, 45))
      .addComponents(
        shortInput('atributo', 'Atributo (Defesa, Lei, Poder, Pop, Riqueza)', '', {
          maxLength: 20,
          placeholder: 'Ex.: Defesa, Lei, Poder, População ou Riqueza',
        }),
        shortInput('pontos', `Pontos a investir (restam ${remaining}/2 esta semana)`, String(Math.min(1, remaining || 1)), {
          maxLength: 3,
        }),
      );
  }

  if (section === 'ships') {
    return new ModalBuilder()
      .setCustomId(`gestao-casa:modal:ships:${house.id}`)
      .setTitle(`Comprar Navios — ${titlePrefix}`.slice(0, 45))
      .addComponents(
        shortInput('quantidade', 'Quantidade de navios (10.000 dragões cada)', '1', {
          maxLength: 5,
          placeholder: 'Ex.: 1, 2, 5...',
        }),
      );
  }

  if (section === 'staff-attrs') {
    return new ModalBuilder()
      .setCustomId(`gestao-casa:modal:staff-attrs:${house.id}`)
      .setTitle(`Ajuste Staff — ${titlePrefix}`.slice(0, 45))
      .addComponents(
        shortInput('influencia', 'Influência (0 a 100 — narrativa Staff)', record.influencia, { maxLength: 5 }),
        shortInput('terras', 'Terras (0 a 100 — conquistas/concessões)', record.terras, { maxLength: 5 }),
        shortInput('defesa', 'Defesa (0 a 100)', record.defesa, { maxLength: 5 }),
        shortInput('lei', 'Lei (0 a 100)', record.lei, { maxLength: 5 }),
        shortInput('riqueza', 'Riqueza (0 a 100)', record.riqueza, { maxLength: 5 }),
      );
  }

  return null;
}

function parseIntField(raw, label, { min = 0, max = Number.MAX_SAFE_INTEGER, allowNegative = false } = {}) {
  const num = parsePtNumber(raw, { allowNegative });
  if (num === null || num < min || num > max) {
    throw Object.assign(
      new Error(
        `Valor inválido em **${label}**: \`${raw}\`${max < Number.MAX_SAFE_INTEGER ? ` (use entre ${min} e ${max})` : ''}.`,
      ),
      { status: 400 },
    );
  }
  return num;
}

function parseTroopPair(raw, label) {
  const parts = String(raw || '')
    .split(/[\/|]/)
    .map((s) => s.trim());
  if (parts.length !== 2) {
    throw Object.assign(
      new Error(`Informe **${label}** no formato \`Mobilizada / Não mobilizada\` (ex.: \`10000 / 2000\`).`),
      { status: 400 },
    );
  }
  return {
    mob: parseIntField(parts[0], `${label} (mobilizada)`, { min: 0, max: 100000 }),
    naoMob: parseIntField(parts[1], `${label} (não mobilizada)`, { min: 0, max: 100000 }),
  };
}

function getMemberRoleIdSet(member) {
  return new Set(
    member?.roles?.cache ? [...member.roles.cache.keys()] : Array.isArray(member?.roles) ? member.roles : [],
  );
}

function buildThreadLinkRow(guildId, channelId) {
  if (!channelId) return [];
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setStyle(ButtonStyle.Link)
        .setLabel('Abrir tópico privado da gestão')
        .setURL(`https://discord.com/channels/${guildId}/${channelId}`),
    ),
  ];
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('gestao-casa')
    .setDescription('Abre o tópico privado de gestão da sua Casa em etapas (ou visualiza a ficha de uma Casa).')
    .addStringOption((opt) =>
      opt
        .setName('casa')
        .setDescription('Casa (opcional — identifica automaticamente a Casa que você governa)')
        .setAutocomplete(true),
    )
    .addBooleanOption((opt) =>
      opt.setName('publico').setDescription('Exibir a ficha publicamente neste chat? (padrão: somente você)'),
    ),

  async autocomplete(interaction) {
    const focused = interaction.options.getFocused(true);
    if (focused.name !== 'casa' || !interaction.guildId) {
      await interaction.respond([]);
      return;
    }
    const query = String(focused.value || '').toLowerCase();
    const houses = await listRpHouses(interaction.guildId);
    const filtered = houses
      .filter((h) => h.playable)
      .filter(
        (h) =>
          !query ||
          h.name.toLowerCase().includes(query) ||
          (h.seat && h.seat.toLowerCase().includes(query)),
      )
      .slice(0, 25)
      .map((h) => ({
        name: `${h.name}${h.seat ? ` (${h.seat})` : ''}`.slice(0, 100),
        value: h.id,
      }));
    await interaction.respond(filtered);
  },

  async execute(interaction) {
    const guild =
      interaction.guild ||
      (interaction.guildId ? await interaction.client.guilds.fetch(interaction.guildId).catch(() => null) : null);
    if (!guild) {
      await sendEphemeral(interaction, '### Erro\nEste comando só funciona em um servidor.');
      return;
    }

    const requestedHouseId = interaction.options.getString('casa') || '';
    const publico = interaction.options.getBoolean('publico') === true;

    const { house, allHouses, config } = await resolveHouseForMember({
      guildId: guild.id,
      userId: interaction.user.id,
      member: interaction.member,
      requestedHouseId,
      requireEdit: false,
    });

    const isSovereign = (
      await verifySovereignAuthorization({
        guild,
        userId: interaction.user.id,
        memberRoleIds: getMemberRoleIdSet(interaction.member),
        house,
        config,
      })
    ).ok;

    if (publico && interaction.channel?.isTextBased?.()) {
      const built = await buildFormattedSheetForHouse(guild.id, house, allHouses, interaction.user.id, {
        readOnly: true,
      });
      await interaction.channel.send({ embeds: [built.embed] });
      await sendEphemeral(interaction, `Ficha de gestão de **${house.name}** exibida no chat.`);
      return;
    }

    if (isSovereign) {
      const ensured = await ensureHouseManagementThread({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        config,
        allHouses,
      });

      const threadId = ensured.board?.channelId || ensured.record?.boardChannelId;
      if (threadId) {
        const heading = ensured.board?.created
          ? `### Tópico Privado de Gestão Criado — ${house.name}`
          : `### Gestão da Casa — ${house.name}`;
        const desc = ensured.board?.created
          ? `Seu tópico privado foi aberto em <#${threadId}> já preenchido com a identificação da Casa. Siga as etapas diretamente no painel fixado lá.`
          : `O painel interativo da sua Casa está ativo em <#${threadId}>.`;

        await sendEphemeral(interaction, {
          content: `${heading}\n${desc}`,
          components: buildThreadLinkRow(guild.id, threadId),
        });
        return;
      }

      // Fallback when chat_gestao_casas isn't configured yet: show interactive embed ephemerally
      const built = await buildFormattedSheetForHouse(guild.id, house, allHouses, interaction.user.id, {
        readOnly: false,
      });
      const warn = ensured.board?.error
        ? `> ⚠️ ${ensured.board.error}`
        : '> ⚠️ Canal `chat_gestao_casas` ainda não configurado em `/configurar-fichas sistema`. Você pode usar o painel abaixo enquanto a Staff configura o canal de tópicos privados.';
      await sendEphemeral(interaction, {
        content: warn,
        embeds: [built.embed],
        components: built.components,
      });
      return;
    }

    // Non-sovereign read-only view
    const built = await buildFormattedSheetForHouse(guild.id, house, allHouses, interaction.user.id, {
      readOnly: true,
    });
    await sendEphemeral(interaction, { embeds: [built.embed] });
  },

  async handleButton(interaction) {
    const [, kind, section, houseId] = interaction.customId.split(':');
    if (kind !== 'btn' || !section || !houseId) {
      await sendEphemeral(interaction, '### Botão desatualizado\nRode `/gestao-casa` para abrir o painel atualizado.');
      return;
    }

    if (section === 'cancel-action') {
      await interaction.editReply({ content: 'Ação cancelada.', components: [] });
      return;
    }

    const guild =
      interaction.guild ||
      (interaction.guildId ? await interaction.client.guilds.fetch(interaction.guildId).catch(() => null) : null);
    if (!guild) {
      await sendEphemeral(interaction, '### Erro\nEste botão só funciona em um servidor.');
      return;
    }

    const isStaffAction = section.startsWith('staff-');
    const { house, allHouses, config } = await resolveHouseForMember({
      guildId: guild.id,
      userId: interaction.user.id,
      member: interaction.member,
      requestedHouseId: houseId,
      requireEdit: !isStaffAction,
    });

    const isStaff = hasSheetApproverPermission(interaction, config);
    if (isStaffAction && !isStaff) {
      await sendEphemeral(
        interaction,
        '### Acesso negado\nApenas aprovadores configurados ou membros da Staff podem usar esta ação.',
      );
      return;
    }

    // Wizard step navigation buttons
    if (STEP_BUTTON_MAP[section]) {
      const targetStep = STEP_BUTTON_MAP[section];
      const result = await setHouseWizardStep({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        step: targetStep,
        allHouses,
      });

      await interaction.editReply({
        content: '',
        embeds: [result.embed],
        components: result.components,
      });
      return;
    }

    if (section === 'submit-initial') {
      const result = await submitInitialHouseSheet({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        config,
        allHouses,
      });
      const built = await buildFormattedSheetForHouse(guild.id, house, allHouses, interaction.user.id, {
        readOnly: false,
      });
      await interaction.editReply({
        content: '',
        embeds: [built.embed],
        components: built.components,
      });
      await sendEphemeral(
        interaction,
        `✅ **Ficha Inicial de ${house.name} finalizada!** O cargo aprovador foi marcado${result.board?.channelId ? ` em <#${result.board.channelId}>` : ''} para conferir tudo.`,
      );
      return;
    }

    if (section === 'staff-validate') {
      const validated = await validateInitialHouseSheet({
        client: interaction.client,
        guildId: guild.id,
        house,
        staffActorId: interaction.user.id,
        allHouses,
      });
      await interaction.editReply({
        content: `✅ **Ficha Inicial de ${house.name} aprovada por <@${interaction.user.id}>!** Tesouro inicial (1º mês = saldo semanal × 4): **${formatGold(validated.initialTreasury)}**. O painel fixado foi atualizado para **Atualização Semanal**.`,
        components: [],
      });
      return;
    }

    if (section === 'staff-reopen') {
      await reopenInitialHouseSheet({
        client: interaction.client,
        guildId: guild.id,
        house,
        staffActorId: interaction.user.id,
        allHouses,
      });
      await interaction.editReply({
        content: `🔓 **Ajuste solicitado por <@${interaction.user.id}>.** A Ficha Inicial de **${house.name}** foi reaberta para edição no painel fixado.`,
        components: [],
      });
      return;
    }

    if (section === 'close-week') {
      const built = await buildFormattedSheetForHouse(guild.id, house, allHouses, interaction.user.id, {
        readOnly: true,
      });
      if (!built.record.initialValidated) {
        await sendEphemeral(interaction, '### Erro\nA Ficha Inicial precisa ser validada pela Staff antes de fechar a semana.');
        return;
      }
      const curWeek = Math.max(1, Number(built.record.weekNumber) || 1);
      const nextWeek = curWeek + 1;
      const nextTesouro = built.record.tesouro + built.metrics.saldoSemanal;
      if (nextTesouro < MIN_TREASURY_LIMIT) {
        await sendEphemeral(
          interaction,
          `### ❌ Fechamento Vetado\nO tesouro atingiria **${formatGold(nextTesouro)}**, abaixo do limite mínimo permitido de **${formatGold(MIN_TREASURY_LIMIT)}**. Reduza tropas/despesas antes de fechar a semana.`,
        );
        return;
      }
      const nextNeg = nextTesouro < 0 ? (built.record.semanasNegativas || 0) + 1 : 0;

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`gestao-casa:btn:confirm-close-week:${house.id}`)
          .setLabel(`✅ Confirmar (${curWeek}ª → ${nextWeek}ª Semana)`)
          .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
          .setCustomId(`gestao-casa:btn:cancel-action:${house.id}`)
          .setLabel('Cancelar')
          .setStyle(ButtonStyle.Secondary),
      );

      const lines = [
        `### ⚠️ Confirmar Fechamento — ${house.name}`,
        `Deseja realmente fechar a **${curWeek}ª Semana** e avançar para a **${nextWeek}ª Semana**?`,
        '',
        `• **Tesouro atual:** ${formatGold(built.record.tesouro)}`,
        `• **Saldo semanal:** ${formatGold(built.metrics.saldoSemanal, { signed: true })}`,
        `• **Tesouro após fechamento:** ${formatGold(nextTesouro)}`,
        `• **Investimentos semanais:** serão liberados (**0/${MAX_WEEKLY_INVESTMENT_POINTS} pts**)`,
      ];
      if (nextTesouro <= LOW_TREASURY_WARNING_THRESHOLD) {
        lines.push(`• ⚠️ **AVISO:** Tesouro próximo de zero ou negativo (≤ ${formatGold(LOW_TREASURY_WARNING_THRESHOLD)}). **${LOW_TREASURY_WARNING_TEXT}**`);
      }
      if (nextNeg >= 2) {
        lines.push(`• ⚠️ **Atenção:** ${nextNeg}ª semana negativa consecutiva — aplicará **−5 Influência**.`);
      } else if (nextNeg === 1) {
        lines.push('• ⚠️ **Atenção:** a Casa ficará com tesouro negativo (1ª semana em dívida).');
      }

      await sendEphemeral(interaction, { content: lines.join('\n'), components: [row] });
      return;
    }

    if (section === 'confirm-close-week') {
      const result = await closeHouseWeek({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        applyDebtPenalty: true,
        allHouses,
      });

      const notes = [
        `✅ **${result.previousWeekNumber}ª Semana fechada → agora na ${result.weekNumber}ª Semana!**`,
        `• **Saldo aplicado:** ${formatGold(result.saldoAplicado, { signed: true })}`,
        `• **Novo Tesouro:** ${formatGold(result.record.tesouro)}`,
        `• **Investimentos liberados:** 0/${MAX_WEEKLY_INVESTMENT_POINTS} pts`,
      ];
      if (result.lostInfluence > 0) {
        notes.push(
          `• ⚠️ Penalidade de endividamento (${result.semanasNegativas}ª semana negativa): **−${result.lostInfluence} Influência**.`,
        );
      } else if (result.semanasNegativas === 1) {
        notes.push('• ⚠️ 1ª semana com tesouro negativo (2 semanas negativas consecutivas causam −5 INF/semana).');
      }
      await interaction.editReply({ content: notes.join('\n'), components: [] });
      return;
    }

    if (section === 'staff-revert-week') {
      const record = await getHouseManagementRecord(guild.id, house.id);
      const snap = record.previousWeekSnapshot;
      if (!snap) {
        await sendEphemeral(
          interaction,
          '### Indisponível\nNão há fechamento semanal anterior registrado para reverter nesta Casa.',
        );
        return;
      }
      const fromWeek = Math.max(1, Number(record.weekNumber) || 1);
      const toWeek = Math.max(1, Number(snap.weekNumber) || 1);

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`gestao-casa:btn:staff-confirm-revert-week:${house.id}`)
          .setLabel(`↩️ Confirmar (${fromWeek}ª → ${toWeek}ª Semana)`)
          .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
          .setCustomId(`gestao-casa:btn:cancel-action:${house.id}`)
          .setLabel('Cancelar')
          .setStyle(ButtonStyle.Secondary),
      );

      const lines = [
        `### ⚠️ Confirmar Reversão de Semana — ${house.name}`,
        `Deseja reverter o último fechamento de **${fromWeek}ª Semana** de volta para **${toWeek}ª Semana**?`,
        '',
        `• **Tesouro:** ${formatGold(record.tesouro)} → **${formatGold(snap.tesouro)}**`,
        `• **Investimentos usados na semana:** ${snap.weeklyInvestedPoints || 0}/${MAX_WEEKLY_INVESTMENT_POINTS} pts`,
        `• **Influência:** ${record.influencia} → **${snap.influencia}**`,
      ];
      await sendEphemeral(interaction, { content: lines.join('\n'), components: [row] });
      return;
    }

    if (section === 'staff-confirm-revert-week') {
      const result = await revertHouseWeek({
        client: interaction.client,
        guildId: guild.id,
        house,
        staffActorId: interaction.user.id,
        allHouses,
      });
      await interaction.editReply({
        content: `↩️ **Semana revertida com sucesso (${result.fromWeek}ª → ${result.toWeek}ª Semana)!**\n• **Tesouro restaurado:** ${formatGold(result.previousTesouro)} → **${formatGold(result.restoredTesouro)}**.`,
        components: [],
      });
      return;
    }

    const record = await getHouseManagementRecord(guild.id, house.id);
    const modal = buildSectionModal(section, house, record);
    if (!modal) {
      await sendEphemeral(interaction, '### Erro\nSeção de formulário desconhecida.');
      return;
    }
    await interaction.showModal(modal);
  },

  async handleModalSubmit(interaction) {
    const [, kind, section, houseId] = interaction.customId.split(':');
    if (kind !== 'modal' || !section || !houseId) {
      await sendEphemeral(
        interaction,
        '### Formulário desatualizado\nRode `/gestao-casa` novamente para abrir o painel atualizado.',
      );
      return;
    }

    const guild =
      interaction.guild ||
      (interaction.guildId ? await interaction.client.guilds.fetch(interaction.guildId).catch(() => null) : null);
    if (!guild) {
      await sendEphemeral(interaction, '### Erro\nEste formulário só funciona em um servidor.');
      return;
    }

    const isStaffAction = section.startsWith('staff-');
    const { house, allHouses, config } = await resolveHouseForMember({
      guildId: guild.id,
      userId: interaction.user.id,
      member: interaction.member,
      requestedHouseId: houseId,
      requireEdit: !isStaffAction,
    });

    const isStaff = hasSheetApproverPermission(interaction, config);
    if (isStaffAction && !isStaff) {
      await sendEphemeral(interaction, '### Acesso negado\nApenas a Staff pode enviar este ajuste.');
      return;
    }

    let result;
    const notes = [];

    if (section === 'attrs1') {
      const patch = {
        defesa: parseIntField(interaction.fields.getTextInputValue('defesa'), 'Defesa', { min: 0, max: 100 }),
        influencia: parseIntField(interaction.fields.getTextInputValue('influencia'), 'Influência', { min: 0, max: 100 }),
        lei: parseIntField(interaction.fields.getTextInputValue('lei'), 'Lei', { min: 0, max: 100 }),
        terras: parseIntField(interaction.fields.getTextInputValue('terras'), 'Terras', { min: 0, max: 100 }),
      };
      result = await updateHouseAttributes({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        patch,
        allHouses,
      });
      notes.push(
        result.missingPoints > 0
          ? `✅ Atributos 1/2 salvos (**${result.metrics.totalAtributos}/${result.expectedBudget} pts** — faltam **${result.missingPoints}**; preencha também **Atributos 2/2**).`
          : `✅ **${result.metrics.totalAtributos}/${result.expectedBudget} pontos validados!** Você já pode avançar para **⚔️ Exército e Mobilização**.`,
      );
      if (result.lowTreasuryWarning) {
        notes.push(
          `⚠️ **AVISO:** Tesouro inicial projetado em **${formatGold(result.projectedTreasury)}** (≤ ${formatGold(LOW_TREASURY_WARNING_THRESHOLD)}). **${LOW_TREASURY_WARNING_TEXT}**`,
        );
      }
    } else if (section === 'attrs2') {
      const patch = {
        populacao: parseIntField(interaction.fields.getTextInputValue('populacao'), 'População', { min: 0, max: 100 }),
        poder: parseIntField(interaction.fields.getTextInputValue('poder'), 'Poder', { min: 0, max: 100 }),
        riqueza: parseIntField(interaction.fields.getTextInputValue('riqueza'), 'Riqueza', { min: 0, max: 100 }),
      };
      result = await updateHouseAttributes({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        patch,
        allHouses,
      });
      notes.push(
        result.missingPoints > 0
          ? `✅ Atributos 2/2 salvos (**${result.metrics.totalAtributos}/${result.expectedBudget} pts** — faltam **${result.missingPoints}**).`
          : `✅ **${result.metrics.totalAtributos}/${result.expectedBudget} pontos validados!** Você já pode avançar para **⚔️ Exército e Mobilização**.`,
      );
      if (result.lowTreasuryWarning) {
        notes.push(
          `⚠️ **AVISO:** Tesouro inicial projetado em **${formatGold(result.projectedTreasury)}** (≤ ${formatGold(LOW_TREASURY_WARNING_THRESHOLD)}). **${LOW_TREASURY_WARNING_TEXT}**`,
        );
      }
    } else if (section === 'mob') {
      const patch = {
        infantariaMob: parseIntField(interaction.fields.getTextInputValue('infantariaMob'), 'Infantaria mobilizada', { min: 0, max: 100000 }),
        arqueirosMob: parseIntField(interaction.fields.getTextInputValue('arqueirosMob'), 'Arqueiros mobilizados', { min: 0, max: 100000 }),
        cavalariaMob: parseIntField(interaction.fields.getTextInputValue('cavalariaMob'), 'Cavalaria mobilizada', { min: 0, max: 100000 }),
        marinheirosMob: parseIntField(interaction.fields.getTextInputValue('marinheirosMob'), 'Marinheiros mobilizados', { min: 0, max: 100000 }),
      };
      if (interaction.fields.fields.has('navios')) {
        patch.navios = parseIntField(interaction.fields.getTextInputValue('navios'), 'Navios', { min: 0, max: 10000 });
      }
      result = await updateHouseTroops({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        patch,
        allHouses,
      });
      notes.push(
        `✅ Tropas mobilizadas atualizadas (**${formatInt(result.metrics.totalTropas)}/${formatInt(result.metrics.capacidadeMilitar)}** soldados alocados).`,
      );
      const totalSailors = result.record.marinheirosMob + result.record.marinheirosNaoMob;
      const minCrew = result.record.navios * 50;
      if (result.record.navios > 0 && totalSailors < minCrew) {
        notes.push(
          `⚠️ Aviso de tripulação: ${formatInt(result.record.navios)} navio(s) exigem ao menos ${formatInt(minCrew)} marinheiros não mobilizados (ou ${formatInt(result.record.navios * 100)} mobilizados).`,
        );
      }
      if (result.lowTreasuryWarning) {
        notes.push(
          `⚠️ **AVISO:** Tesouro projetado em **${formatGold(result.projectedTreasury)}** (≤ ${formatGold(LOW_TREASURY_WARNING_THRESHOLD)}). **${LOW_TREASURY_WARNING_TEXT}**`,
        );
      }
    } else if (section === 'naomob') {
      const patch = {
        infantariaNaoMob: parseIntField(interaction.fields.getTextInputValue('infantariaNaoMob'), 'Infantaria não mobilizada', { min: 0, max: 100000 }),
        arqueirosNaoMob: parseIntField(interaction.fields.getTextInputValue('arqueirosNaoMob'), 'Arqueiros não mobilizados', { min: 0, max: 100000 }),
        cavalariaNaoMob: parseIntField(interaction.fields.getTextInputValue('cavalariaNaoMob'), 'Cavalaria não mobilizada', { min: 0, max: 100000 }),
        marinheirosNaoMob: parseIntField(interaction.fields.getTextInputValue('marinheirosNaoMob'), 'Marinheiros não mobilizados', { min: 0, max: 100000 }),
      };
      result = await updateHouseTroops({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        patch,
        allHouses,
      });
      notes.push(
        `✅ Tropas não mobilizadas atualizadas (**${formatInt(result.metrics.totalTropas)}/${formatInt(result.metrics.capacidadeMilitar)}** soldados alocados).`,
      );
      if (result.lowTreasuryWarning) {
        notes.push(
          `⚠️ **AVISO:** Tesouro projetado em **${formatGold(result.projectedTreasury)}** (≤ ${formatGold(LOW_TREASURY_WARNING_THRESHOLD)}). **${LOW_TREASURY_WARNING_TEXT}**`,
        );
      }
    } else if (section === 'staff-eco') {
      const tesouro = parseIntField(interaction.fields.getTextInputValue('tesouro'), 'Tesouro', {
        min: -1_000_000_000,
        max: 1_000_000_000,
        allowNegative: true,
      });
      result = await updateHouseEconomy({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        tesouro,
        isStaffOverride: true,
        allHouses,
      });
      notes.push(`✅ Tesouro ajustado pela Staff: **${formatGold(result.record.tesouro)}**.`);
    } else if (section === 'staff-troops') {
      const inf = parseTroopPair(interaction.fields.getTextInputValue('infantaria'), 'Infantaria');
      const arq = parseTroopPair(interaction.fields.getTextInputValue('arqueiros'), 'Arqueiros');
      const cav = parseTroopPair(interaction.fields.getTextInputValue('cavalaria'), 'Cavalaria');
      const mar = parseTroopPair(interaction.fields.getTextInputValue('marinheiros'), 'Marinheiros');
      const navios = parseIntField(interaction.fields.getTextInputValue('navios'), 'Navios', { min: 0, max: 10000 });
      result = await updateHouseTroops({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        isStaffOverride: true,
        patch: {
          infantariaMob: inf.mob,
          infantariaNaoMob: inf.naoMob,
          arqueirosMob: arq.mob,
          arqueirosNaoMob: arq.naoMob,
          cavalariaMob: cav.mob,
          cavalariaNaoMob: cav.naoMob,
          marinheirosMob: mar.mob,
          marinheirosNaoMob: mar.naoMob,
          navios,
        },
        allHouses,
      });
      notes.push(
        `✅ Tropas e frota ajustadas pela Staff (**${formatInt(result.metrics.totalTropas)}/${formatInt(result.metrics.capacidadeMilitar)}** soldados • **${formatInt(result.record.navios)}** navios).`,
      );
    } else if (section === 'invest') {
      const rawAttr = interaction.fields.getTextInputValue('atributo').trim();
      const normAttr = rawAttr
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z]+/g, ' ')
        .trim();
      const attributeKey = ATTR_KEY_ALIASES[normAttr];
      if (!attributeKey) {
        throw Object.assign(
          new Error(`Atributo desconhecido: \`${rawAttr}\`. Use: Defesa, Lei, Poder, População ou Riqueza.`),
          { status: 400 },
        );
      }
      const points = parseIntField(interaction.fields.getTextInputValue('pontos'), 'Pontos', { min: 1, max: 2 });
      result = await investHouseAttribute({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        attributeKey,
        points,
        allHouses,
      });
      notes.push(
        `✅ Investido +${points} em **${ATTRIBUTE_LABELS[attributeKey]}** (${result.investment.start} → ${result.investment.end}) • Custo: **${formatGold(result.investment.totalCost)}** (${result.record.weeklyInvestedPoints}/${MAX_WEEKLY_INVESTMENT_POINTS} pts usados na semana).`,
      );
    } else if (section === 'ships') {
      const quantity = parseIntField(interaction.fields.getTextInputValue('quantidade'), 'Quantidade de navios', {
        min: 1,
        max: 500,
      });
      result = await buyHouseShips({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        quantity,
        allHouses,
      });
      notes.push(
        `✅ Adquirido(s) **${formatInt(result.quantity)} navio(s)** por **${formatGold(result.totalCost)}** (${formatGold(SHIP_ACQUISITION_COST)} cada). Frota atual: **${formatInt(result.record.navios)}**.`,
      );
    } else if (section === 'staff-attrs') {
      const patch = {
        influencia: parseIntField(interaction.fields.getTextInputValue('influencia'), 'Influência', { min: 0, max: 100 }),
        terras: parseIntField(interaction.fields.getTextInputValue('terras'), 'Terras', { min: 0, max: 100 }),
        defesa: parseIntField(interaction.fields.getTextInputValue('defesa'), 'Defesa', { min: 0, max: 100 }),
        lei: parseIntField(interaction.fields.getTextInputValue('lei'), 'Lei', { min: 0, max: 100 }),
        riqueza: parseIntField(interaction.fields.getTextInputValue('riqueza'), 'Riqueza', { min: 0, max: 100 }),
      };
      result = await staffAdjustHouseAttributes({
        client: interaction.client,
        guildId: guild.id,
        house,
        staffActorId: interaction.user.id,
        patch,
        allHouses,
      });
      notes.push(`✅ Ajuste da Staff salvo (variação líquida: ${result.delta >= 0 ? `+${result.delta}` : result.delta} pts).`);
    } else {
      await sendEphemeral(interaction, '### Erro\nFormulário desconhecido.');
      return;
    }

    if (result.board?.channelId) {
      notes.push(`Painel atualizado em <#${result.board.channelId}>.`);
      await sendEphemeral(interaction, notes.join('\n'));
      return;
    }

    // Fallback if thread isn't configured: show updated embed ephemerally
    const built = await buildFormattedSheetForHouse(guild.id, house, allHouses, interaction.user.id, {
      readOnly: false,
    });
    await sendEphemeral(interaction, {
      content: notes.join('\n'),
      embeds: [built.embed],
      components: built.components,
    });
  },

  buildSectionModal,
};
