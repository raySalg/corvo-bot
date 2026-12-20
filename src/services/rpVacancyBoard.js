const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
} = require('discord.js');
const { listPlayableHouses, hasLordOccupied, getHouseSlotBreakdown } = require('./rpHouses');
const { getGuildRpConfig, saveGuildRpConfig } = require('./rpConfigService');
const { withKeyLock } = require('./rpMutex');
const { getRegionLabel } = require('../constants/rpRules');

const MAX_PAGE_CHARS = 3500;
const HOUSES_PER_SELECTOR_PAGE = 25;

function formatMemberMentions(items = [], limit = 15, formatter = null) {
  if (!Array.isArray(items) || items.length === 0) return 'Nenhum';
  const shown = items.slice(0, limit).map((item) => (formatter ? formatter(item) : `<@${item.userId}>`));
  if (items.length > limit) {
    shown.push(`+${items.length - limit}`);
  }
  return shown.join(', ');
}

function getHouseStatusIndicator(house) {
  const maxSlots = Number(house.maxSlots) || 0;
  const occupied = Number(house.occupiedCount) || 0;
  const isFull = maxSlots > 0 && occupied >= maxSlots;
  if (isFull) {
    return { dot: '🔴', isFull: true, lordFree: false };
  }
  if (house.noLord) {
    return { dot: '🟡', isFull: false, lordFree: false };
  }
  const lordOccupied = hasLordOccupied(house);
  if (!lordOccupied) {
    return { dot: '🟢', isFull: false, lordFree: true };
  }
  return { dot: '🟡', isFull: false, lordFree: false };
}

function formatHouseBlock(house) {
  const maxSlots = Number(house.maxSlots) || 0;
  const occupied = Number(house.occupiedCount) || 0;
  const indicator = getHouseStatusIndicator(house);
  const breakdown = getHouseSlotBreakdown(house);
  const counter = maxSlots > 0 ? `${occupied}/${maxSlots}` : `${occupied}/∞`;
  const leaderRoleLabel = house.isRoyal ? 'Rei/Rainha' : 'Lorde/Lady Soberano(a)';
  const leaderTag = house.isRoyal ? ' *(Rei/Rainha)*' : ' *(Lorde)*';
  const slotsBreakdownLine = house.noLord
    ? `• **Vagas:** ${breakdown.memberOccupied}/${maxSlots > 0 ? breakdown.memberMax : '∞'} membros *(Sem Lorde)*`
    : maxSlots > 0
      ? `• **Vagas:** ${breakdown.memberOccupied}/${breakdown.memberMax} membros • ${breakdown.sovereignOccupied}/${breakdown.sovereignMax} ${leaderRoleLabel}`
      : `• **Vagas:** ${breakdown.memberOccupied}/∞ membros • ${breakdown.sovereignOccupied}/${breakdown.sovereignMax} ${leaderRoleLabel}`;

  const activeText = formatMemberMentions(
    house.activeMembers,
    15,
    (m) => `<@${m.userId}>${!house.noLord && m.isLord ? leaderTag : ''}`,
  );
  const pendingText = formatMemberMentions(
    house.pendingMembers,
    10,
    (m) => `<@${m.userId}>${!house.noLord && m.isLord ? leaderTag : ''}`,
  );

  return [
    `### ${indicator.dot} ${house.name} (\`${counter}\`)${house.isRoyal ? ' · 👑 Casa Real' : ''}${house.noLord ? ' · Sem Lorde' : ''}${house.requiresApproval ? ' · 🔒 Indisponível' : ''}`,
    `**Região:** ${getRegionLabel(house.regionId)}${house.seat ? ` • **Sede:** ${house.seat}` : ''}${house.roleId ? ` • **Cargo:** <@&${house.roleId}>` : ''}`,
    slotsBreakdownLine,
    `• **Membros:** ${activeText}`,
    `• **Em registro:** ${pendingText}`,
  ].join('\n');
}

function buildPublicPetitionButtonRows(houses = []) {
  const selectable = houses.filter((h) => h.playable && !h.requiresApproval);
  if (selectable.length === 0) return [];

  const availableCount = selectable.filter((h) => !getHouseStatusIndicator(h).isFull).length;
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('rp:pet:open')
      .setLabel(availableCount > 0 ? '📜 Escolher Casa / Fazer Petição' : '🔴 Todas as Casas Lotadas')
      .setStyle(availableCount > 0 ? ButtonStyle.Success : ButtonStyle.Secondary)
      .setDisabled(availableCount === 0),
  );
  return [row];
}

function buildPersonalPetitionSelectorPayload(playableHouses = [], { page = 0 } = {}) {
  const selectable = playableHouses.filter((h) => h.playable && !h.requiresApproval);
  if (selectable.length === 0) {
    return {
      content: '### Nenhuma casa disponível\nNão há casas disponíveis para petição no momento.',
      components: [],
    };
  }

  const totalPages = Math.max(1, Math.ceil(selectable.length / HOUSES_PER_SELECTOR_PAGE));
  const safePage = ((Math.floor(Number(page) || 0) % totalPages) + totalPages) % totalPages;
  const startIndex = safePage * HOUSES_PER_SELECTOR_PAGE;
  const slice = selectable.slice(startIndex, startIndex + HOUSES_PER_SELECTOR_PAGE);

  const select = new StringSelectMenuBuilder()
    .setCustomId('rp:pet:select')
    .setPlaceholder(
      totalPages > 1
        ? `Selecione uma casa (${startIndex + 1}–${startIndex + slice.length} de ${selectable.length})...`
        : 'Selecione uma casa para fazer sua petição...',
    )
    .addOptions(
      slice.map((house) => {
        const maxSlots = Number(house.maxSlots) || 0;
        const occupied = Number(house.occupiedCount) || 0;
        const indicator = getHouseStatusIndicator(house);
        const breakdown = getHouseSlotBreakdown(house);
        const counter = maxSlots > 0 ? `${occupied}/${maxSlots}` : `${occupied}/∞`;
        const memberDesc =
          maxSlots > 0
            ? `${breakdown.memberOccupied}/${breakdown.memberMax} membros`
            : `${breakdown.memberOccupied}/∞ membros`;
        const lordDesc = house.noLord
          ? 'Sem Lorde'
          : `${breakdown.sovereignOccupied}/${breakdown.sovereignMax} ${house.isRoyal ? 'Rei/Rainha' : 'Soberano'}`;
        const desc = `${getRegionLabel(house.regionId)} • ${memberDesc} • ${lordDesc}`;

        return {
          label: `${indicator.dot} ${house.name} (${counter})`.slice(0, 100),
          value: String(house.id),
          description: desc.slice(0, 100),
        };
      }),
    );

  const rows = [new ActionRowBuilder().addComponents(select)];

  if (totalPages > 1) {
    const prevPage = (safePage - 1 + totalPages) % totalPages;
    const nextPage = (safePage + 1) % totalPages;
    rows.push(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`rp:pet:epage:${prevPage}:prev`)
          .setLabel('◀ Anterior')
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId(`rp:pet:epage:${nextPage}:next`)
          .setLabel('Próxima ▶')
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId('rp:pet:epage-info')
          .setLabel(`${safePage + 1}/${totalPages}`)
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(true),
      ),
    );
  }

  return {
    content: [
      '### Escolher Casa (Painel Privado)',
      '🟢 Lorde/Lady Soberano(a) livre • 🟡 Vaga livre (Soberano preenchido) • 🔴 Sem vaga',
      'Este menu é visível **apenas para você** — escolha a casa desejada abaixo para reservar sua vaga e abrir seu tópico privado de ficha.',
    ].join('\n'),
    components: rows,
  };
}

function computeVacancySummary(playableHouses = []) {
  let finiteFree = 0;
  let unlimitedCount = 0;
  let totalOccupied = 0;

  for (const house of playableHouses) {
    const max = Number(house.maxSlots) || 0;
    const occ = Number(house.occupiedCount) || 0;
    totalOccupied += occ;
    if (max > 0) {
      finiteFree += Math.max(0, max - occ);
    } else {
      unlimitedCount += 1;
    }
  }

  const freeLabel =
    unlimitedCount > 0
      ? `${finiteFree} vagas limitadas livres + ${unlimitedCount} casa(s) sem teto`
      : `${finiteFree} vagas livres`;

  return {
    totalHouses: playableHouses.length,
    totalOccupied,
    finiteFree,
    unlimitedCount,
    header: `${playableHouses.length} Casas Jogáveis | ${freeLabel}`,
  };
}

function buildVacancyBoardPages(playableHouses = []) {
  const onlyPlayable = playableHouses.filter((h) => h.playable);
  const summary = computeVacancySummary(onlyPlayable);

  if (onlyPlayable.length === 0) {
    const emptyEmbed = new EmbedBuilder()
      .setColor(0x8b6f47)
      .setTitle('Petições e Vagas — Casas Jogáveis')
      .setDescription(
        `**${summary.header}**\n\nNenhuma casa está marcada como **Jogável** no painel do site no momento.`,
      )
      .setFooter({ text: 'Parte 1 de 1 • Atualizado automaticamente' })
      .setTimestamp();
    return [{ embed: emptyEmbed, components: [] }];
  }

  const rawPages = [];
  let currentBlocks = [];
  let currentLength = 0;

  for (const house of onlyPlayable) {
    const block = formatHouseBlock(house);
    const addition = block.length + 2;
    const hitLimit = currentBlocks.length > 0 && currentLength + addition > MAX_PAGE_CHARS;

    if (hitLimit) {
      rawPages.push({ text: currentBlocks.join('\n\n') });
      currentBlocks = [block];
      currentLength = block.length;
    } else {
      currentBlocks.push(block);
      currentLength += addition;
    }
  }
  if (currentBlocks.length > 0) {
    rawPages.push({ text: currentBlocks.join('\n\n') });
  }

  const publicRows = buildPublicPetitionButtonRows(onlyPlayable);

  return rawPages.map((page, idx) => {
    const isFirst = idx === 0;
    const isLast = idx === rawPages.length - 1;
    const intro = isFirst
      ? `**${summary.header}**\n🟢 Lorde/Lady Soberano(a) livre • 🟡 Vaga livre (Soberano preenchido) • 🔴 Sem vaga\nClique em **Escolher Casa / Fazer Petição** no fim do quadro para abrir seu seletor privado e reservar sua vaga.\n\n`
      : '';
    const footerParts = [`Parte ${idx + 1} de ${rawPages.length}`, 'Atualizado automaticamente'];

    const embed = new EmbedBuilder()
      .setColor(0xb8860b)
      .setTitle(
        isFirst
          ? 'Petições e Vagas — Casas Jogáveis'
          : `Petições e Vagas — Parte ${idx + 1}`,
      )
      .setDescription(`${intro}${page.text}`.slice(0, 4096))
      .setFooter({ text: footerParts.join(' • ') })
      .setTimestamp();

    return {
      embed,
      components: isLast ? publicRows : [],
    };
  });
}

function buildVacancyBoardEmbeds(playableHouses = []) {
  return buildVacancyBoardPages(playableHouses).map((p) => p.embed);
}

async function refreshVacancyBoard(client, guildId) {
  if (!client || !guildId) return { updated: false, pages: 0 };

  return withKeyLock(`board:${guildId}`, async () => {
    const config = await getGuildRpConfig(guildId);
    if (!config.vacanciesChannelId) {
      return { updated: false, pages: 0, reason: 'Canal chat-peticao não configurado.' };
    }

    const channel = await client.channels.fetch(config.vacanciesChannelId).catch(() => null);
    if (!channel?.isTextBased?.()) {
      return { updated: false, pages: 0, reason: 'Canal chat-peticao inacessível.' };
    }

    const playableHouses = await listPlayableHouses(guildId);
    const pages = buildVacancyBoardPages(playableHouses);
    const existingIds = Array.isArray(config.vacanciesMessageIds) ? [...config.vacanciesMessageIds] : [];
    const nextIds = [];

    try {
      for (let i = 0; i < pages.length; i += 1) {
        const page = pages[i];
        const existingId = existingIds[i];
        let edited = false;

        if (existingId) {
          const message = await channel.messages.fetch(existingId).catch(() => null);
          if (message) {
            await message.edit({ content: '', embeds: [page.embed], components: page.components });
            nextIds.push(message.id);
            edited = true;
          }
        }

        if (!edited) {
          const created = await channel.send({ embeds: [page.embed], components: page.components });
          nextIds.push(created.id);
        }
      }

      if (existingIds.length > pages.length) {
        for (let i = pages.length; i < existingIds.length; i += 1) {
          const stale = await channel.messages.fetch(existingIds[i]).catch(() => null);
          if (stale) {
            await stale.delete().catch(() => {});
          }
        }
      }
    } catch (error) {
      return {
        updated: false,
        pages: nextIds.length,
        reason: `Sem permissão para publicar/editar no canal <#${config.vacanciesChannelId}>: ${error.message || error}`,
      };
    }

    await saveGuildRpConfig(guildId, { vacanciesMessageIds: nextIds });
    return { updated: true, pages: pages.length, messageIds: nextIds };
  });
}

module.exports = {
  HOUSES_PER_SELECTOR_PAGE,
  buildPersonalPetitionSelectorPayload,
  buildVacancyBoardPages,
  buildVacancyBoardEmbeds,
  computeVacancySummary,
  refreshVacancyBoard,
};
