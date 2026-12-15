const { ChannelType, EmbedBuilder } = require('discord.js');
const { getGuildRpConfig, saveGuildRpConfig } = require('./rpConfigService');
const { withKeyLock } = require('./rpMutex');
const {
  BLESSING_CATEGORIES,
  BLESSINGS_BY_CATEGORY,
  INITIAL_BLESSINGS,
} = require('../constants/rpRules');

const MAX_EMBED_CHARS = 3800;

function formatBlessingLine(item, slotsMap = {}, occupancyMap = {}) {
  const limit = slotsMap[item.id];
  const used = Number(occupancyMap[item.id] || 0);

  if (typeof limit === 'number') {
    if (limit === 0) {
      return `🔒 **${item.label}** — Fechada (\`0/0\`)`;
    }
    if (used >= limit) {
      return `🔴 **${item.label}** — Lotada (\`${used}/${limit}\`)`;
    }
    const free = limit - used;
    return `🟢 **${item.label}** — \`${used}/${limit}\` (${free} livre${free === 1 ? '' : 's'})`;
  }

  return `🟢 **${item.label}** — \`${used}/∞\``;
}

function buildBlessingsBoardEmbeds(slotsMap = {}, occupancyMap = {}) {
  const totalUsed = INITIAL_BLESSINGS.reduce((sum, item) => sum + Number(occupancyMap[item.id] || 0), 0);
  const sections = BLESSING_CATEGORIES.map((cat) => {
    const items = BLESSINGS_BY_CATEGORY[cat.id] || [];
    const lines = items.map((item) => formatBlessingLine(item, slotsMap, occupancyMap));
    return `### ${cat.label}\n${lines.join('\n')}`;
  });

  const intro = [
    `**${INITIAL_BLESSINGS.length} Bênçãos Iniciais | ${totalUsed} em uso**`,
    '🟢 Disponível • 🔴 Lotada • 🔒 Fechada',
    '',
  ].join('\n');

  const chunks = [];
  let current = '';
  for (const section of sections) {
    const prefix = chunks.length === 0 && !current ? intro : '';
    const candidate = current ? `${current}\n\n${section}` : `${prefix}${section}`;
    if (current && candidate.length > MAX_EMBED_CHARS) {
      chunks.push(current);
      current = section;
    } else {
      current = candidate;
    }
  }
  if (current) chunks.push(current);

  return chunks.map((text, idx) =>
    new EmbedBuilder()
      .setColor(0xb8860b)
      .setTitle(
        chunks.length === 1 || idx === 0
          ? 'Vagas de Bênçãos Iniciais'
          : `Vagas de Bênçãos Iniciais — Parte ${idx + 1}`,
      )
      .setDescription(text.slice(0, 4096))
      .setFooter({
        text:
          chunks.length > 1
            ? `Parte ${idx + 1} de ${chunks.length} • Atualizado automaticamente`
            : 'Atualizado automaticamente',
      })
      .setTimestamp(),
  );
}

async function getBlessingBoardData(guildId) {
  const { getBlessingOccupancyMap } = require('./rpSheetService');
  const [config, occupancy] = await Promise.all([
    getGuildRpConfig(guildId),
    getBlessingOccupancyMap(guildId),
  ]);
  const embeds = buildBlessingsBoardEmbeds(config.blessingSlots || {}, occupancy);
  return { config, embeds };
}

async function publishBlessingsBoardInForum({ client, guildId, forumChannel, title = 'Vagas de Bênçãos Iniciais' }) {
  return withKeyLock(`blessings-board:${guildId}`, async () => {
    const { embeds } = await getBlessingBoardData(guildId);
    const cleanTitle = String(title || '').trim().slice(0, 100) || 'Vagas de Bênçãos Iniciais';

    const thread = await forumChannel.threads.create({
      name: cleanTitle,
      message: { embeds: [embeds[0]] },
    });

    const starter = await thread.fetchStarterMessage().catch(() => null);
    const messageIds = starter ? [starter.id] : [thread.id];

    for (let i = 1; i < embeds.length; i += 1) {
      const sent = await thread.send({ embeds: [embeds[i]] });
      messageIds.push(sent.id);
    }

    await saveGuildRpConfig(guildId, {
      blessingsBoardChannelId: thread.id,
      blessingsBoardMessageIds: messageIds,
    });

    return {
      updated: true,
      channelId: thread.id,
      pages: embeds.length,
      messageIds,
      createdPost: true,
    };
  });
}

async function refreshBlessingsBoard(client, guildId) {
  if (!client || !guildId) return { updated: false, pages: 0 };

  return withKeyLock(`blessings-board:${guildId}`, async () => {
    const { config, embeds } = await getBlessingBoardData(guildId);
    if (!config.blessingsBoardChannelId) {
      return { updated: false, pages: 0, reason: 'Quadro de vagas de bênçãos não configurado.' };
    }

    const channel = await client.channels.fetch(config.blessingsBoardChannelId).catch(() => null);
    if (!channel || channel.type === ChannelType.GuildForum || !channel.isTextBased?.()) {
      return { updated: false, pages: 0, reason: 'Destino do quadro de bênçãos inacessível.' };
    }

    if (channel.isThread?.() && channel.archived) {
      await channel.setArchived(false, 'Atualização automática do quadro de vagas de bênçãos').catch(() => {});
    }

    const existingIds = Array.isArray(config.blessingsBoardMessageIds) ? [...config.blessingsBoardMessageIds] : [];
    const nextIds = [];

    try {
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
    } catch (error) {
      return {
        updated: false,
        pages: nextIds.length,
        reason: `Sem permissão para publicar/editar em <#${config.blessingsBoardChannelId}>: ${error.message || error}`,
      };
    }

    await saveGuildRpConfig(guildId, { blessingsBoardMessageIds: nextIds });
    return {
      updated: true,
      channelId: config.blessingsBoardChannelId,
      pages: embeds.length,
      messageIds: nextIds,
    };
  });
}

module.exports = {
  buildBlessingsBoardEmbeds,
  publishBlessingsBoardInForum,
  refreshBlessingsBoard,
};
