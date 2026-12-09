const { getGuildRpConfig, listConfiguredGuildIds } = require('./rpConfigService');
const {
  listExpirableSheets,
  expireSheetByTtl,
  updateSheetRecord,
  resolveThread,
} = require('./rpSheetService');

const TTL_INTERVAL_MS = 5 * 60 * 1000;
let workerTimer = null;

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
    const totalWindowMs = (config.reservationTtlHours || 48) * 3600_000;
    const warnThresholdMs = Math.max(30 * 60_000, Math.floor(totalWindowMs * 0.25));
    const candidates = await listExpirableSheets(guildId);

    for (const sheet of candidates) {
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
        continue;
      }

      const remainingMs = expiresAtMs - now;
      if (!sheet.ttlWarnedAt && remainingMs <= warnThresholdMs) {
        const thread = await resolveThread(guild, sheet.threadId);
        if (thread) {
          const unix = Math.floor(expiresAtMs / 1000);
          await thread
            .send(
              `⏰ <@${sheet.userId}> Aviso de prazo: sua reserva na **${sheet.houseName}** expira <t:${unix}:R> (<t:${unix}:F>). Finalize e clique em **Entregar Ficha** antes do vencimento!`,
            )
            .catch(() => {});
        }
        await updateSheetRecord(guildId, sheet.id, { ttlWarnedAt: new Date() }).catch(() => {});
        warned += 1;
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
  runTtlSweep,
  startRpTtlWorker,
};
