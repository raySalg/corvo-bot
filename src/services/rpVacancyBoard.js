const { EmbedBuilder } = require('discord.js');
const { listPlayableHouses } = require('./rpHouses');
const { getGuildRpConfig, saveGuildRpConfig } = require('./rpConfigService');
const { withKeyLock } = require('./rpMutex');
const { getRegionLabel } = require('../constants/rpRules');

const MAX_PAGE_CHARS = 3600;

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
  const statusIcon = isFull ? '🔴 Lotado' : '🟢 Disponível';
  const counter = maxSlots > 0 ? `${occupied}/${maxSlots}` : `${occupied}/∞`;
  const approvalTag = house.requiresApproval ? ' • 🛡️ Aprovação prévia' : '';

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
  const pastText = formatMemberMentions(
    house.pastReservations,
    8,
    (m) => `<@${m.userId}>${m.reason ? ` [${m.reason}]` : ''}`,
  );

  return [
    `### ${house.name} — ${statusIcon} (\`${counter}\`)${approvalTag}`,
    `**Região:** ${getRegionLabel(house.regionId)}${house.seat ? ` • **Sede:** ${house.seat}` : ''}`,
    `• **Integrantes:** ${activeText}`,
    `• **Em cadastro:** ${pendingText}`,
    `• **Reservas anteriores:** ${pastText}`,
  ].join('\n');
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

function buildVacancyBoardEmbeds(playableHouses = []) {
  const onlyPlayable = playableHouses.filter((h) => h.playable);
  const summary = computeVacancySummary(onlyPlayable);

  if (onlyPlayable.length === 0) {
    const emptyEmbed = new EmbedBuilder()
      .setColor(0x8b6f47)
      .setTitle('🏰 Quadro de Vagas e Casas — Westeros')
      .setDescription(
        `**${summary.header}**\n\nNenhuma casa está marcada como **Jogável** no painel do site no momento.`,
      )
      .setFooter({ text: 'Parte 1 de 1 • Atualizado automaticamente' })
      .setTimestamp();
    return [emptyEmbed];
  }

  const blocks = onlyPlayable.map(formatHouseBlock);
  const pages = [];
  let currentChunks = [];
  let currentLength = 0;

  for (const block of blocks) {
    const addition = block.length + 2;
    if (currentChunks.length > 0 && currentLength + addition > MAX_PAGE_CHARS) {
      pages.push(currentChunks.join('\n\n'));
      currentChunks = [block];
      currentLength = block.length;
    } else {
      currentChunks.push(block);
      currentLength += addition;
    }
  }
  if (currentChunks.length > 0) {
    pages.push(currentChunks.join('\n\n'));
  }

  return pages.map((content, idx) => {
    const isFirst = idx === 0;
    const description = isFirst ? `**${summary.header}**\n\n${content}` : content;
    return new EmbedBuilder()
      .setColor(0xb8860b)
      .setTitle(
        isFirst
          ? '🏰 Quadro de Vagas e Casas — Westeros'
          : `🏰 Quadro de Vagas e Casas — Parte ${idx + 1}`,
      )
      .setDescription(description.slice(0, 4096))
      .setFooter({ text: `Parte ${idx + 1} de ${pages.length} • Atualizado automaticamente` })
      .setTimestamp();
  });
}

async function refreshVacancyBoard(client, guildId) {
  if (!client || !guildId) return { updated: false, pages: 0 };

  return withKeyLock(`board:${guildId}`, async () => {
    const config = await getGuildRpConfig(guildId);
    if (!config.vacanciesChannelId) {
      return { updated: false, pages: 0, reason: 'Canal #vagas-e-casas não configurado.' };
    }

    const channel = await client.channels.fetch(config.vacanciesChannelId).catch(() => null);
    if (!channel?.isTextBased?.()) {
      return { updated: false, pages: 0, reason: 'Canal #vagas-e-casas inacessível.' };
    }

    const playableHouses = await listPlayableHouses(guildId);
    const embeds = buildVacancyBoardEmbeds(playableHouses);
    const existingIds = Array.isArray(config.vacanciesMessageIds) ? [...config.vacanciesMessageIds] : [];
    const nextIds = [];

    for (let i = 0; i < embeds.length; i += 1) {
      const embed = embeds[i];
      const existingId = existingIds[i];
      let edited = false;

      if (existingId) {
        const message = await channel.messages.fetch(existingId).catch(() => null);
        if (message) {
          await message.edit({ content: '', embeds: [embed] });
          nextIds.push(message.id);
          edited = true;
        }
      }

      if (!edited) {
        const created = await channel.send({ embeds: [embed] });
        nextIds.push(created.id);
      }
    }

    if (existingIds.length > embeds.length) {
      for (let i = embeds.length; i < existingIds.length; i += 1) {
        const stale = await channel.messages.fetch(existingIds[i]).catch(() => null);
        if (stale) {
          await stale.delete().catch(() => {});
        }
      }
    }

    await saveGuildRpConfig(guildId, { vacanciesMessageIds: nextIds });
    return { updated: true, pages: embeds.length, messageIds: nextIds };
  });
}

module.exports = {
  buildVacancyBoardEmbeds,
  computeVacancySummary,
  refreshVacancyBoard,
};
