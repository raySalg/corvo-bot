const { ChannelType, EmbedBuilder } = require('discord.js');
const { getGuildRpConfig, saveGuildRpConfig } = require('./rpConfigService');
const { withKeyLock } = require('./rpMutex');
const {
  BLESSING_CATEGORIES,
  BLESSINGS_BY_CATEGORY,
  INITIAL_BLESSINGS,
} = require('../constants/rpRules');

const MAX_EMBED_CHARS = 3800;

function formatHolders(list = []) {
  if (!list.length) return '';
  const parts = list.map((h) => {
    const who = `<@${h.userId}>`;
    return h.name ? `${who} (${h.name.slice(0, 40)})` : who;
  });
  return `\n    ↳ ${parts.join(', ')}`;
}

function formatBlessingLine(item, slotsMap = {}, occupancyMap = {}, holdersMap = {}) {
  const limit = slotsMap[item.id];
  const used = Number(occupancyMap[item.id] || 0);
  const names = formatHolders(holdersMap[item.id]);

  if (typeof limit === 'number') {
    if (limit === 0) {
      return `🔒 **${item.label}** — Fechada (\`0/0\`)${names}`;
    }
    if (used >= limit) {
      return `🔴 **${item.label}** — Lotada (\`${used}/${limit}\`)${names}`;
    }
    const free = limit - used;
    return `🟢 **${item.label}** — \`${used}/${limit}\` (${free} livre${free === 1 ? '' : 's'})${names}`;
  }

  return `🟢 **${item.label}** — \`${used}/∞\`${names}`;
}

function buildBlessingsBoardEmbeds(slotsMap = {}, occupancyMap = {}, { imageUrl = '', holdersMap = {} } = {}) {
  const totalUsed = INITIAL_BLESSINGS.reduce((sum, item) => sum + Number(occupancyMap[item.id] || 0), 0);
  const sections = BLESSING_CATEGORIES.map((cat) => {
    const items = BLESSINGS_BY_CATEGORY[cat.id] || [];
    const lines = items.map((item) => formatBlessingLine(item, slotsMap, occupancyMap, holdersMap));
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

  return chunks.map((text, idx) => {
    const embed = new EmbedBuilder()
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
      .setTimestamp();
    if (idx === 0 && imageUrl) {
      embed.setImage(imageUrl);
    }
    return embed;
  });
}

async function getBlessingBoardData(guildId, { imageUrl = '' } = {}) {
  const { getBlessingOccupancyMap, getBlessingHoldersMap } = require('./rpSheetService');
  const [config, occupancy, holdersMap] = await Promise.all([
    getGuildRpConfig(guildId),
    getBlessingOccupancyMap(guildId),
    getBlessingHoldersMap(guildId),
  ]);
  const embeds = buildBlessingsBoardEmbeds(config.blessingSlots || {}, occupancy, { imageUrl, holdersMap });
  return { config, embeds };
}

async function publishBlessingsBoardInForum({
  client,
  guildId,
  forumChannel,
  title = 'Vagas de Bênçãos Iniciais',
  imageUrl = '',
  imageFile = null,
}) {
  return withKeyLock(`blessings-board:${guildId}`, async () => {
    const resolvedImageUrl = imageFile ? `attachment://${imageFile.name}` : imageUrl;
    const { embeds } = await getBlessingBoardData(guildId, { imageUrl: resolvedImageUrl });
    const cleanTitle = String(title || '').trim().slice(0, 100) || 'Vagas de Bênçãos Iniciais';

    const thread = await forumChannel.threads.create({
      name: cleanTitle,
      message: {
        embeds: [embeds[0]],
        ...(imageFile ? { files: [imageFile] } : {}),
      },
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

async function refreshBlessingsBoard(client, guildId, { imageUrl = '', imageFile = null } = {}) {
  if (!client || !guildId) return { updated: false, pages: 0 };

  return withKeyLock(`blessings-board:${guildId}`, async () => {
    const resolvedImageUrl = imageFile ? `attachment://${imageFile.name}` : imageUrl;
    const { config, embeds } = await getBlessingBoardData(guildId, { imageUrl: resolvedImageUrl });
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
            if (i === 0 && !resolvedImageUrl) {
              const preserved = message.embeds?.[0]?.image?.url || '';
              if (preserved) embed.setImage(preserved);
            }
            const editPayload = { content: '', embeds: [embed] };
            if (i === 0 && imageFile) {
              editPayload.files = [imageFile];
            }
            await message.edit(editPayload);
            nextIds.push(message.id);
            edited = true;
          }
        }

        if (!edited) {
          const sendPayload = { embeds: [embed] };
          if (i === 0 && imageFile) {
            sendPayload.files = [imageFile];
          }
          const created = await channel.send(sendPayload);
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
