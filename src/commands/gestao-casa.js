const { SlashCommandBuilder } = require('discord.js');
const { sendEphemeral } = require('../utils/interactionReply');
const { listRpHouses } = require('../services/rpHouses');
const {
  checkSovereignAuthorization,
  resolveHouseForMember,
  buildFormattedSheetForHouse,
  ensureHouseManagementThread,
  publishHouseManagementBoard,
  updateHouseIdentification,
  updateHouseAttributes,
  investHouseAttribute,
  updateHouseTroops,
  mobilizeHouseTroops,
  updateHouseEconomy,
  closeHouseWeek,
} = require('../services/rpHouseManagement');
const {
  HOUSE_INITIAL_POINTS_BUDGET,
  ATTRIBUTE_LABELS,
  formatGold,
  formatInt,
} = require('../constants/houseManagementRules');

function addHouseOption(sub, description = 'Casa (opcional — usa automaticamente a casa que você governa)') {
  return sub.addStringOption((opt) =>
    opt.setName('casa').setDescription(description).setAutocomplete(true),
  );
}

function buildFooterNote({ board, guildId = '', extraNotes = [] }) {
  const notes = [...extraNotes.filter(Boolean)];
  if (board?.created && board?.channelId) {
    notes.push(
      `Tópico da gestão criado automaticamente em <#${board.channelId}>${guildId ? ` (https://discord.com/channels/${guildId}/${board.channelId})` : ''}.`,
    );
  } else if (board?.updated && board?.channelId) {
    notes.push(`Tópico de gestão atualizado automaticamente em <#${board.channelId}>.`);
  } else if (board?.error) {
    notes.push(board.error);
  } else if (board?.missingChannel) {
    notes.push('Canal de tópicos de gestão não definido ainda (peça à Staff para configurar `chat_gestao_casas` em `/configurar-fichas sistema`).');
  }
  return notes.length ? `\n\n> ${notes.join('\n> ')}` : '';
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('gestao-casa')
    .setDescription('Gestão de Casas (Atributos, Força Militar e Economia — edição restrita ao soberano da Casa).')
    .addSubcommand((sub) =>
      addHouseOption(
        sub
          .setName('ver')
          .setDescription('Visualiza a ficha de gestão completa de uma Casa.')
          .addBooleanOption((opt) =>
            opt.setName('publico').setDescription('Enviar a ficha publicamente neste chat? (padrão: somente você)'),
          ),
        'Casa que deseja visualizar (opcional)',
      ),
    )
    .addSubcommand((sub) =>
      addHouseOption(
        sub
          .setName('publicar')
          .setDescription('Publica a ficha oficial da Casa neste chat/tópico com atualização automática.'),
      ),
    )
    .addSubcommand((sub) =>
      addHouseOption(
        sub
          .setName('identificacao')
          .setDescription('Edita Sede, Lorde, Suserano, Vassalos e isenção de tributo da sua Casa.')
          .addStringOption((opt) => opt.setName('sede').setDescription('Nome da sede/castelo').setMaxLength(80))
          .addStringOption((opt) => opt.setName('lorde').setDescription('Nome do Lorde / Rei atual').setMaxLength(80))
          .addStringOption((opt) => opt.setName('suserano').setDescription('Casa suserana').setMaxLength(120))
          .addStringOption((opt) => opt.setName('vassalos').setDescription('Lista de casas vassalas').setMaxLength(400))
          .addBooleanOption((opt) =>
            opt.setName('isento_tributo').setDescription('Isentar dos 20% de tributo ao suserano?'),
          ),
      ),
    )
    .addSubcommand((sub) =>
      addHouseOption(
        sub
          .setName('atributos')
          .setDescription('Define os atributos da sua Casa (0–100; distribuição inicial: 300 pts; POD ≤ POP).')
          .addIntegerOption((opt) => opt.setName('defesa').setDescription('Defesa (0–100)').setMinValue(0).setMaxValue(100))
          .addIntegerOption((opt) => opt.setName('influencia').setDescription('Influência (0–100)').setMinValue(0).setMaxValue(100))
          .addIntegerOption((opt) => opt.setName('lei').setDescription('Lei (0–100)').setMinValue(0).setMaxValue(100))
          .addIntegerOption((opt) => opt.setName('poder').setDescription('Poder (0–100, máximo = População)').setMinValue(0).setMaxValue(100))
          .addIntegerOption((opt) => opt.setName('populacao').setDescription('População (0–100)').setMinValue(0).setMaxValue(100))
          .addIntegerOption((opt) => opt.setName('riqueza').setDescription('Riqueza (0–100)').setMinValue(0).setMaxValue(100))
          .addIntegerOption((opt) => opt.setName('terras').setDescription('Terras (0–100)').setMinValue(0).setMaxValue(100)),
      ),
    )
    .addSubcommand((sub) =>
      addHouseOption(
        sub
          .setName('investir')
          .setDescription('Investe +1 ou +2 pontos semanais em um atributo elegível conforme a tabela de faixas.')
          .addStringOption((opt) =>
            opt
              .setName('atributo')
              .setDescription('Atributo elegível para investimento semanal')
              .setRequired(true)
              .addChoices(
                { name: 'Defesa (DEF)', value: 'defesa' },
                { name: 'Lei (LEI)', value: 'lei' },
                { name: 'Poder (POD)', value: 'poder' },
                { name: 'População (POP)', value: 'populacao' },
                { name: 'Riqueza (RIQ)', value: 'riqueza' },
              ),
          )
          .addIntegerOption((opt) =>
            opt
              .setName('pontos')
              .setDescription('Quantidade de pontos a investir (1 ou 2)')
              .setRequired(true)
              .addChoices(
                { name: '+1 ponto', value: 1 },
                { name: '+2 pontos', value: 2 },
              ),
          )
          .addBooleanOption((opt) =>
            opt.setName('descontar_tesouro').setDescription('Descontar automaticamente do Tesouro? (padrão: Sim)'),
          ),
      ),
    )
    .addSubcommand((sub) =>
      addHouseOption(
        sub
          .setName('tropas')
          .setDescription('Define efetivos mobilizados, não mobilizados e navios da sua Casa.')
          .addIntegerOption((opt) => opt.setName('infantaria_mob').setDescription('Infantaria mobilizada').setMinValue(0).setMaxValue(100000))
          .addIntegerOption((opt) => opt.setName('infantaria_nao_mob').setDescription('Infantaria não mobilizada').setMinValue(0).setMaxValue(100000))
          .addIntegerOption((opt) => opt.setName('arqueiros_mob').setDescription('Arqueiros mobilizados').setMinValue(0).setMaxValue(100000))
          .addIntegerOption((opt) => opt.setName('arqueiros_nao_mob').setDescription('Arqueiros não mobilizados').setMinValue(0).setMaxValue(100000))
          .addIntegerOption((opt) => opt.setName('cavalaria_mob').setDescription('Cavalaria mobilizada').setMinValue(0).setMaxValue(100000))
          .addIntegerOption((opt) => opt.setName('cavalaria_nao_mob').setDescription('Cavalaria não mobilizada').setMinValue(0).setMaxValue(100000))
          .addIntegerOption((opt) => opt.setName('marinheiros_mob').setDescription('Marinheiros mobilizados').setMinValue(0).setMaxValue(100000))
          .addIntegerOption((opt) => opt.setName('marinheiros_nao_mob').setDescription('Marinheiros não mobilizados').setMinValue(0).setMaxValue(100000))
          .addIntegerOption((opt) => opt.setName('navios').setDescription('Quantidade de navios (500 dragões/semana cada)').setMinValue(0).setMaxValue(10000)),
      ),
    )
    .addSubcommand((sub) =>
      addHouseOption(
        sub
          .setName('mobilizar')
          .setDescription('Mobiliza ou desmobiliza tropas já recrutadas da sua Casa.')
          .addStringOption((opt) =>
            opt
              .setName('tropa')
              .setDescription('Tipo de tropa')
              .setRequired(true)
              .addChoices(
                { name: 'Infantaria', value: 'infantaria' },
                { name: 'Arqueiros', value: 'arqueiros' },
                { name: 'Cavalaria', value: 'cavalaria' },
                { name: 'Marinheiros', value: 'marinheiros' },
              ),
          )
          .addStringOption((opt) =>
            opt
              .setName('acao')
              .setDescription('Ação desejada')
              .setRequired(true)
              .addChoices(
                { name: 'Mobilizar (prazo: 5 dias OFF)', value: 'mobilizar' },
                { name: 'Desmobilizar (imediato em domínios próprios)', value: 'desmobilizar' },
              ),
          )
          .addIntegerOption((opt) =>
            opt.setName('quantidade').setDescription('Quantidade de soldados').setRequired(true).setMinValue(1).setMaxValue(100000),
          ),
      ),
    )
    .addSubcommand((sub) =>
      addHouseOption(
        sub
          .setName('economia')
          .setDescription('Atualiza Tesouro, tributos recebidos, tributo manual e bloqueio naval.')
          .addIntegerOption((opt) => opt.setName('tesouro').setDescription('Define valor exato do Tesouro (dragões de ouro)'))
          .addIntegerOption((opt) => opt.setName('somar_tesouro').setDescription('Soma ou subtrai valor do Tesouro (ex.: 5000 ou -10000)'))
          .addIntegerOption((opt) => opt.setName('tributos_recebidos').setDescription('Tributos recebidos dos vassalos por semana').setMinValue(0))
          .addIntegerOption((opt) =>
            opt
              .setName('tributos_pagos_manual')
              .setDescription('Override manual de tributos pagos (-1 volta ao cálculo automático de 20%)')
              .setMinValue(-1),
          )
          .addBooleanOption((opt) =>
            opt.setName('bloqueio_naval').setDescription('Sob bloqueio naval (≥3 dias OFF reduz arrecadação base em 20%)?'),
          ),
      ),
    )
    .addSubcommand((sub) =>
      addHouseOption(
        sub
          .setName('fechar-semana')
          .setDescription('Aplica o Saldo semanal ao Tesouro e contabiliza penalidade de dívida (-5 INF após 2 semanas).')
          .addBooleanOption((opt) =>
            opt.setName('aplicar_divida').setDescription('Aplicar -5 INF automaticamente a partir da 2ª semana negativa? (padrão: Sim)'),
          ),
      ),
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

    const sub = interaction.options.getSubcommand();
    const requestedHouseId = interaction.options.getString('casa') || '';
    const requireEdit = sub !== 'ver';

    const { house, allHouses, config } = await resolveHouseForMember({
      guildId: guild.id,
      userId: interaction.user.id,
      member: interaction.member,
      requestedHouseId,
      requireEdit,
    });

    if (sub === 'ver') {
      const publico = interaction.options.getBoolean('publico') === true;
      const memberRoleIds = new Set(
        interaction.member?.roles?.cache ? [...interaction.member.roles.cache.keys()] : interaction.member?.roles || [],
      );
      const isSovereign = checkSovereignAuthorization({
        userId: interaction.user.id,
        memberRoleIds,
        house,
        config,
      }).ok;

      let board = null;
      if (isSovereign) {
        const ensured = await ensureHouseManagementThread({
          client: interaction.client,
          guildId: guild.id,
          house,
          actorId: interaction.user.id,
          config,
          allHouses,
        });
        board = ensured.board;
      }

      const { content } = await buildFormattedSheetForHouse(guild.id, house, allHouses);
      if (publico && interaction.channel?.isTextBased?.()) {
        await interaction.channel.send({ content: content.slice(0, 2000) });
        await sendEphemeral(
          interaction,
          `Ficha de gestão de **${house.name}** exibida no chat.${buildFooterNote({ board, guildId: guild.id })}`.slice(0, 2000),
        );
        return;
      }
      await sendEphemeral(
        interaction,
        `${content}${board?.created ? buildFooterNote({ board, guildId: guild.id }) : ''}`.slice(0, 2000),
      );
      return;
    }

    if (sub === 'publicar') {
      if (config.houseManagementChannelId) {
        const { board } = await ensureHouseManagementThread({
          client: interaction.client,
          guildId: guild.id,
          house,
          actorId: interaction.user.id,
          config,
          allHouses,
        });
        if (board?.channelId) {
          await sendEphemeral(
            interaction,
            [
              board.created ? '### Tópico de Gestão Criado!' : '### Tópico de Gestão Atualizado!',
              `• **Casa:** ${house.name}`,
              `• **Tópico:** <#${board.channelId}>`,
              `• **Link:** https://discord.com/channels/${guild.id}/${board.channelId}`,
              '',
              'Todas as edições feitas via `/gestao-casa` atualizarão automaticamente a ficha neste tópico.',
            ].join('\n'),
          );
          return;
        }
        if (board?.error) {
          await sendEphemeral(interaction, `### Erro\n${board.error}`);
          return;
        }
      }

      if (!interaction.channel?.isTextBased?.()) {
        await sendEphemeral(interaction, '### Erro\nUse este comando em um canal de texto ou tópico válido.');
        return;
      }
      const result = await publishHouseManagementBoard({
        client: interaction.client,
        guildId: guild.id,
        house,
        channel: interaction.channel,
        actorId: interaction.user.id,
        allHouses,
      });
      await sendEphemeral(
        interaction,
        `### Gestão Publicada!\nFicha de **${house.name}** publicada em <#${interaction.channel.id}>.\nTodas as edições feitas via \`/gestao-casa\` atualizarão esta mensagem automaticamente.\n• **Link:** https://discord.com/channels/${guild.id}/${interaction.channel.id}/${result.message.id}`,
      );
      return;
    }

    if (sub === 'identificacao') {
      const sede = interaction.options.getString('sede') ?? undefined;
      const lorde = interaction.options.getString('lorde') ?? undefined;
      const suserano = interaction.options.getString('suserano') ?? undefined;
      const vassalos = interaction.options.getString('vassalos') ?? undefined;
      const isentoTributo = interaction.options.getBoolean('isento_tributo') ?? undefined;

      if ([sede, lorde, suserano, vassalos, isentoTributo].every((v) => v === undefined)) {
        await sendEphemeral(interaction, '### Nada alterado\nInforme ao menos um campo para atualizar em `/gestao-casa identificacao`.');
        return;
      }

      const result = await updateHouseIdentification({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        sede,
        lorde,
        suserano,
        vassalos,
        isentoTributo,
        allHouses,
      });

      await sendEphemeral(
        interaction,
        `${result.content}${buildFooterNote({ board: result.board, guildId: guild.id, extraNotes: ['Identificação atualizada com sucesso.'] })}`.slice(0, 2000),
      );
      return;
    }

    if (sub === 'atributos') {
      const patch = {};
      for (const key of ['defesa', 'influencia', 'lei', 'poder', 'populacao', 'riqueza', 'terras']) {
        const val = interaction.options.getInteger(key);
        if (val !== null) patch[key] = val;
      }
      if (Object.keys(patch).length === 0) {
        await sendEphemeral(interaction, '### Nada alterado\nInforme ao menos um atributo para atualizar.');
        return;
      }

      const result = await updateHouseAttributes({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        patch,
        allHouses,
      });

      const budgetNote = `Soma dos atributos: **${result.metrics.totalAtributos}** pontos (distribuição inicial padrão: ${HOUSE_INITIAL_POINTS_BUDGET} pts).`;
      await sendEphemeral(
        interaction,
        `${result.content}${buildFooterNote({ board: result.board, guildId: guild.id, extraNotes: [budgetNote] })}`.slice(0, 2000),
      );
      return;
    }

    if (sub === 'investir') {
      const attributeKey = interaction.options.getString('atributo', true);
      const points = interaction.options.getInteger('pontos', true);
      const deductTreasury = interaction.options.getBoolean('descontar_tesouro') ?? true;

      const result = await investHouseAttribute({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        attributeKey,
        points,
        deductTreasury,
        allHouses,
      });

      const investNote = `Investido +${points} em **${ATTRIBUTE_LABELS[attributeKey]}** (${result.investment.start} → ${result.investment.end}) • Custo: **${formatGold(result.investment.totalCost)}**${deductTreasury ? ' (descontado do Tesouro)' : ' (sem desconto no Tesouro)'}.`;
      await sendEphemeral(
        interaction,
        `${result.content}${buildFooterNote({ board: result.board, guildId: guild.id, extraNotes: [investNote] })}`.slice(0, 2000),
      );
      return;
    }

    if (sub === 'tropas') {
      const fieldMap = {
        infantaria_mob: 'infantariaMob',
        infantaria_nao_mob: 'infantariaNaoMob',
        arqueiros_mob: 'arqueirosMob',
        arqueiros_nao_mob: 'arqueirosNaoMob',
        cavalaria_mob: 'cavalariaMob',
        cavalaria_nao_mob: 'cavalariaNaoMob',
        marinheiros_mob: 'marinheirosMob',
        marinheiros_nao_mob: 'marinheirosNaoMob',
        navios: 'navios',
      };
      const patch = {};
      for (const [optName, fieldName] of Object.entries(fieldMap)) {
        const val = interaction.options.getInteger(optName);
        if (val !== null) patch[fieldName] = val;
      }
      if (Object.keys(patch).length === 0) {
        await sendEphemeral(interaction, '### Nada alterado\nInforme ao menos um campo militar para atualizar.');
        return;
      }

      const result = await updateHouseTroops({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        patch,
        allHouses,
      });

      const notes = ['Força militar atualizada.'];
      const totalSailors = result.record.marinheirosMob + result.record.marinheirosNaoMob;
      const minCrew = result.record.navios * 50;
      if (result.record.navios > 0 && totalSailors < minCrew) {
        notes.push(
          `Aviso de tripulação: ${formatInt(result.record.navios)} navio(s) exigem ao menos ${formatInt(minCrew)} marinheiros não mobilizados (ou ${formatInt(result.record.navios * 100)} mobilizados).`,
        );
      }

      await sendEphemeral(
        interaction,
        `${result.content}${buildFooterNote({ board: result.board, guildId: guild.id, extraNotes: notes })}`.slice(0, 2000),
      );
      return;
    }

    if (sub === 'mobilizar') {
      const troopType = interaction.options.getString('tropa', true);
      const action = interaction.options.getString('acao', true);
      const quantity = interaction.options.getInteger('quantidade', true);

      const result = await mobilizeHouseTroops({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        troopType,
        action,
        quantity,
        allHouses,
      });

      const timingNote =
        action === 'mobilizar'
          ? 'Lembrete de Sistemas → Casas: a mobilização leva **5 dias OFF**.'
          : 'Desmobilização imediata quando fora de combate e em domínios próprios.';

      await sendEphemeral(
        interaction,
        `${result.content}${buildFooterNote({ board: result.board, guildId: guild.id, extraNotes: [timingNote] })}`.slice(0, 2000),
      );
      return;
    }

    if (sub === 'economia') {
      const tesouro = interaction.options.getInteger('tesouro') ?? undefined;
      const somarTesouro = interaction.options.getInteger('somar_tesouro') ?? undefined;
      const tributosRecebidos = interaction.options.getInteger('tributos_recebidos') ?? undefined;
      const tributosPagosManual = interaction.options.getInteger('tributos_pagos_manual') ?? undefined;
      const bloqueioNaval = interaction.options.getBoolean('bloqueio_naval') ?? undefined;

      if ([tesouro, somarTesouro, tributosRecebidos, tributosPagosManual, bloqueioNaval].every((v) => v === undefined)) {
        await sendEphemeral(interaction, '### Nada alterado\nInforme ao menos um campo econômico para atualizar.');
        return;
      }

      const result = await updateHouseEconomy({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        tesouro,
        somarTesouro,
        tributosRecebidos,
        tributosPagosManual,
        bloqueioNaval,
        allHouses,
      });

      await sendEphemeral(
        interaction,
        `${result.content}${buildFooterNote({ board: result.board, guildId: guild.id, extraNotes: ['Economia atualizada com sucesso.'] })}`.slice(0, 2000),
      );
      return;
    }

    if (sub === 'fechar-semana') {
      const applyDebtPenalty = interaction.options.getBoolean('aplicar_divida') ?? true;
      const result = await closeHouseWeek({
        client: interaction.client,
        guildId: guild.id,
        house,
        actorId: interaction.user.id,
        applyDebtPenalty,
        allHouses,
      });

      const notes = [
        `Fechamento semanal aplicado: ${formatGold(result.saldoAplicado, { signed: true })} ao Tesouro.`,
      ];
      if (result.lostInfluence > 0) {
        notes.push(
          `Penalidade de endividamento (${result.semanasNegativas}ª semana negativa): **−${result.lostInfluence} Influência**.`,
        );
      } else if (result.semanasNegativas === 1) {
        notes.push('Atenção: 1ª semana com tesouro negativo (2 semanas negativas causam −5 INF/semana).');
      }

      await sendEphemeral(
        interaction,
        `${result.content}${buildFooterNote({ board: result.board, guildId: guild.id, extraNotes: notes })}`.slice(0, 2000),
      );
    }
  },
};
