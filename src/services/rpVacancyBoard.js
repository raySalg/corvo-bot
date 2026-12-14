const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { listPlayableHouses } = require('./rpHouses');
const { getGuildRpConfig, saveGuildRpConfig } = require('./rpConfigService');
const { withKeyLock } = require('./rpMutex');
const { getRegionLabel } = require('../constants/rpRules');

const MAX_PAGE_CHARS = 3500;
const MAX_BUTTONS_PER_PAGE = 20;

function formatMemberMentions(items = [], limit = 15, formatter = null) {
  if (!Array.isArray(items) || items.length === 0) return 'Nenhum';
  const shown = items.slice(0, limit).map((item) => (formatter ? formatter(item) : `<@${item.userId}>`));
  if (items.length > limit) {
    shown.push(`+${items.length - limit}`);
  }
  return shown.join(', ');
}

function formatHouseBlock(house) {
  const maxSlots = Number(house.maxSlots) || 0;
  const occupied = Number(house.occupiedCount) || 0;
  const isFull = maxSlots > 0 && occupied >= maxSlots;
  const statusText = isFull ? 'Lotado' : 'Disponível';
  const counter = maxSlots > 0 ? `${occupied}/${maxSlots}` : `${occupied}/∞`;

  const activeText = formatMemberMentions(
    house.activeMembers,
    15,
    (m) => `<@${m.userId}>${m.characterName ? ` (${m.characterName})` : ''}`,
  );
  const pendingText = formatMemberMentions(
    house.pendingMembers,
    10,
    (m) => `<@${m.userId}>${m.characterName ? ` (${m.characterName})` : ''}`,
  );

  return [
    `### ${house.name} — ${statusText} (\`${counter}\`)`,
    `**Região:** ${getRegionLabel(house.regionId)}${house.seat ? ` • **Sede:** ${house.seat}` : ''}${house.roleId ? ` • **Cargo:** <@&${house.roleId}>` : ''}`,
    `• **Integrantes:** ${activeText}`,
    `• **Em registro:** ${pendingText}`,
  ].join('\n');
}

function buildHouseButtonRows(houses = []) {
  const rows = [];
  for (let i = 0; i < houses.length && rows.length < 5; i += 5) {
    const slice = houses.slice(i, i + 5);
    const row = new ActionRowBuilder();
    for (const house of slice) {
      const maxSlots = Number(house.maxSlots) || 0;
      const occupied = Number(house.occupiedCount) || 0;
      const isFull = maxSlots > 0 && occupied >= maxSlots;
      const counter = maxSlots > 0 ? `${occupied}/${maxSlots}` : `${occupied}`;
      const label = `${house.name} (${counter})`.slice(0, 80);

      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`rp:pet:pick:${house.id}`)
          .setLabel(label)
          .setStyle(isFull ? ButtonStyle.Secondary : ButtonStyle.Success)
          .setDisabled(isFull),
      );
    }
    rows.push(row);
  }
  return rows;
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
  let currentHouses = [];
  let currentBlocks = [];
  let currentLength = 0;

  for (const house of onlyPlayable) {
    const block = formatHouseBlock(house);
    const addition = block.length + 2;
    const hitLimit =
      currentHouses.length >= MAX_BUTTONS_PER_PAGE ||
      (currentBlocks.length > 0 && currentLength + addition > MAX_PAGE_CHARS);

    if (hitLimit) {
      rawPages.push({ houses: currentHouses, text: currentBlocks.join('\n\n') });
      currentHouses = [house];
      currentBlocks = [block];
      currentLength = block.length;
    } else {
      currentHouses.push(house);
      currentBlocks.push(block);
      currentLength += addition;
    }
  }
  if (currentBlocks.length > 0) {
    rawPages.push({ houses: currentHouses, text: currentBlocks.join('\n\n') });
  }

  return rawPages.map((page, idx) => {
    const isFirst = idx === 0;
    const intro = isFirst
      ? `**${summary.header}**\nClique no botão com o nome da Casa desejada para reservar sua vaga e depois abra seu tópico público de ficha no canal de registro.\n\n`
      : '';
    const embed = new EmbedBuilder()
      .setColor(0xb8860b)
      .setTitle(
        isFirst
          ? 'Petições e Vagas — Casas Jogáveis'
          : `Petições e Vagas — Parte ${idx + 1}`,
      )
      .setDescription(`${intro}${page.text}`.slice(0, 4096))
      .setFooter({ text: `Parte ${idx + 1} de ${rawPages.length} • Atualizado automaticamente` })
      .setTimestamp();

    return {
      embed,
      components: buildHouseButtonRows(page.houses),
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
  buildVacancyBoardPages,
  buildVacancyBoardEmbeds,
  computeVacancySummary,
  refreshVacancyBoard,
};
