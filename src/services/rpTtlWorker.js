const { getGuildRpConfig, listConfiguredGuildIds, writeAuditLog } = require('./rpConfigService');
const {
  listExpirableSheets,
  expireSheetByTtl,
  updateSheetRecord,
  resolveThread,
} = require('./rpSheetService');

const TTL_INTERVAL_MS = 5 * 60 * 1000;
const REMINDER_24H_MS = 24 * 3600_000;
let workerTimer = null;

function build24hDmMessage(guild, config, sheet) {
  const targetUrl = sheet.threadId
    ? `https://discord.com/channels/${guild.id}/${sheet.threadId}`
    : config.registrationChannelId
      ? `https://discord.com/channels/${guild.id}/${config.registrationChannelId}`
      : '';

  const lines = [
    `### Lembrete de Ficha — ${guild.name}`,
    `Já se passaram **24 horas** desde que você reservou sua vaga na **${sheet.houseName}** (${sheet.identity?.name || 'Sem nome'}) e sua ficha ainda não foi concluída/enviada.`,
  ];

  if (sheet.threadId) {
    lines.push(`Acesse seu tópico público de ficha para finalizar e clicar em **Enviar Ficha**: ${targetUrl}`);
  } else if (config.registrationChannelId) {
    lines.push(
      `Você ainda não abriu seu tópico público de ficha. Acesse o canal de registro (${targetUrl}) e abra um **tópico público** para receber o painel de atributos e habilidades.`,
    );
  } else {
    lines.push('Abra seu tópico público no canal de registro do servidor e finalize sua ficha.');
  }

  if (sheet.reservationExpiresAt) {
    const expiresAtMs = new Date(sheet.reservationExpiresAt).getTime();
    if (Number.isFinite(expiresAtMs) && expiresAtMs > Date.now()) {
      const unix = Math.floor(expiresAtMs / 1000);
      lines.push(`**Prazo final da reserva:** <t:${unix}:F> (<t:${unix}:R>).`);
    }
  }

  return lines.join('\n\n');
}

async function send24hPendingDm(client, guild, config, sheet) {
  const message = build24hDmMessage(guild, config, sheet);
  let dmSent = false;

  try {
    const user = await client.users.fetch(sheet.userId);
    if (user) {
      await user.send({ content: message });
      dmSent = true;
    }
  } catch (error) {
    console.warn(`[Corvo] Não foi possível enviar DM de 24h para ${sheet.userId}:`, error.message ?? error);
  }

  if (!dmSent && sheet.threadId) {
    const thread = await resolveThread(guild, sheet.threadId);
    if (thread) {
      await thread
        .send(
          `<@${sheet.userId}> Aviso de **24 horas**: sua ficha para a **${sheet.houseName}** ainda não foi enviada (não foi possível entregar no seu privado). Finalize e clique em **Enviar Ficha**.`,
        )
        .catch(() => {});
    }
  }

  await updateSheetRecord(guild.id, sheet.id, { ttlWarnedAt: new Date() }).catch(() => {});
  await writeAuditLog(client, guild.id, {
    actorId: 'system',
    targetUserId: sheet.userId,
    sheetId: sheet.id,
    houseId: sheet.houseId,
    action: dmSent ? 'SHEET_24H_DM_WARNED' : 'SHEET_24H_DM_FAILED',
    summary: dmSent
      ? `Notificação privada (DM) de 24h enviada para <@${sheet.userId}> (${sheet.houseName}).`
      : `DM de 24h bloqueada para <@${sheet.userId}> (${sheet.houseName}); fallback aplicado.`,
  });

  return dmSent;
}

async function runTtlSweep(client) {
  if (!client) return { warned: 0, expired: 0 };
  let warned = 0;
  let expired = 0;
  const now = Date.now();

  const guildIds = new Set([
    ...(await listConfiguredGuildIds()),
    ...client.guilds.cache.keys(),
  ]);

  for (const guildId of guildIds) {
    const guild = client.guilds.cache.get(guildId) || (await client.guilds.fetch(guildId).catch(() => null));
    if (!guild) continue;

    const config = await getGuildRpConfig(guildId);
    const candidates = await listExpirableSheets(guildId);

    for (const sheet of candidates) {
      const createdAtMs = sheet.createdAt ? new Date(sheet.createdAt).getTime() : NaN;
      const elapsedMs = Number.isFinite(createdAtMs) ? now - createdAtMs : 0;

      if (!sheet.ttlWarnedAt && elapsedMs >= REMINDER_24H_MS) {
        await send24hPendingDm(client, guild, config, sheet);
        warned += 1;
      }

      if (!sheet.reservationExpiresAt) continue;
      const expiresAtMs = new Date(sheet.reservationExpiresAt).getTime();
      if (!Number.isFinite(expiresAtMs)) continue;

      if (now >= expiresAtMs) {
        try {
          await expireSheetByTtl({ client, guild, sheet });
          expired += 1;
        } catch (error) {
          console.error('[Corvo] Falha ao expirar ficha por TTL:', error.message ?? error);
        }
      }
    }
  }

  return { warned, expired };
}

function startRpTtlWorker(client) {
  if (workerTimer) clearInterval(workerTimer);
  void runTtlSweep(client).catch((error) => {
    console.error('[Corvo] Erro no sweep inicial de TTL RP:', error.message ?? error);
  });
  workerTimer = setInterval(() => {
    void runTtlSweep(client).catch((error) => {
      console.error('[Corvo] Erro no worker de TTL RP:', error.message ?? error);
    });
  }, TTL_INTERVAL_MS);
  if (typeof workerTimer.unref === 'function') {
    workerTimer.unref();
  }
  return workerTimer;
}

module.exports = {
  TTL_INTERVAL_MS,
  REMINDER_24H_MS,
  build24hDmMessage,
  send24hPendingDm,
  runTtlSweep,
  startRpTtlWorker,
};
