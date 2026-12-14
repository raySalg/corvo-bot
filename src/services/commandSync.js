const { REST, Routes } = require('discord.js');

function optionSignature(opt) {
  const nested = Array.isArray(opt.options)
    ? opt.options.map(optionSignature).sort().join(',')
    : '';
  return `${opt.name}:${opt.type}:${opt.required ? 1 : 0}:${opt.autocomplete ? 1 : 0}[${nested}]`;
}

function commandSignature(commandsList = []) {
  return [...commandsList]
    .map((cmd) => {
      const opts = Array.isArray(cmd.options)
        ? cmd.options.map(optionSignature).sort().join(',')
        : '';
      return `${cmd.name}|${cmd.description || ''}|${opts}`;
    })
    .sort()
    .join('\n');
}

async function syncSlashCommands({
  token,
  clientId,
  guildId,
  commands,
  forceGlobal = false,
  onlyIfChanged = false,
} = {}) {
  const body = [...commands.values()].map((command) => command.data.toJSON());
  const desiredSig = commandSignature(body);
  const rest = new REST({ version: '10' }).setToken(token);
  const isGlobalDeploy = forceGlobal || process.env.DEPLOY_GLOBAL === 'true' || !guildId;

  const botUser = await rest.get(Routes.user('@me'));
  const effectiveClientId = clientId || botUser.id;
  const inviteUrl = `https://discord.com/api/oauth2/authorize?client_id=${effectiveClientId}&permissions=2147485696&scope=bot%20applications.commands`;

  if (clientId && botUser.id !== clientId) {
    console.warn(
      `[Corvo] Aviso: DISCORD_CLIENT_ID (${clientId}) difere do ID do bot (${botUser.id}). Usando ${effectiveClientId}.`,
    );
  }

  if (!isGlobalDeploy && guildId) {
    const guilds = await rest.get(Routes.userGuilds());
    const isInGuild = guilds.some((g) => g.id === guildId);
    if (!isInGuild) {
      console.error(`[Corvo] 50001 Missing Access — o bot não está no servidor ${guildId}.`);
      console.error(`[Corvo] Convite: ${inviteUrl}&guild_id=${guildId}`);
      return { synced: false, scope: 'guild', reason: 'missing_guild', botUser, effectiveClientId, inviteUrl };
    }

    const [existingGuild, existingGlobal] = await Promise.all([
      rest.get(Routes.applicationGuildCommands(effectiveClientId, guildId)).catch(() => []),
      rest.get(Routes.applicationCommands(effectiveClientId)).catch(() => []),
    ]);

    let updatedGuild = false;
    if (!onlyIfChanged || commandSignature(existingGuild) !== desiredSig) {
      console.log(`[Corvo] Registrando ${body.length} comandos no servidor ${guildId}...`);
      await rest.put(Routes.applicationGuildCommands(effectiveClientId, guildId), { body });
      updatedGuild = true;
      console.log('[Corvo] Comandos do servidor sincronizados (instantâneo).');
    }

    let clearedGlobal = 0;
    if (Array.isArray(existingGlobal) && existingGlobal.length > 0) {
      console.log(`[Corvo] Limpando ${existingGlobal.length} comando(s) global(is) obsoleto(s)...`);
      await rest.put(Routes.applicationCommands(effectiveClientId), { body: [] });
      clearedGlobal = existingGlobal.length;
    }

    return {
      synced: updatedGuild || clearedGlobal > 0,
      scope: 'guild',
      guildId,
      count: body.length,
      clearedGlobal,
      botUser,
      effectiveClientId,
      inviteUrl,
    };
  }

  const existingGlobal = await rest.get(Routes.applicationCommands(effectiveClientId)).catch(() => []);
  let updatedGlobal = false;
  if (!onlyIfChanged || commandSignature(existingGlobal) !== desiredSig) {
    console.log(`[Corvo] Registrando ${body.length} comandos globalmente...`);
    await rest.put(Routes.applicationCommands(effectiveClientId), { body });
    updatedGlobal = true;
    console.log('[Corvo] Comandos globais sincronizados.');
  }

  let clearedGuilds = 0;
  const guilds = await rest.get(Routes.userGuilds()).catch(() => []);
  for (const guild of guilds.slice(0, 20)) {
    const existingGuild = await rest
      .get(Routes.applicationGuildCommands(effectiveClientId, guild.id))
      .catch(() => []);
    if (Array.isArray(existingGuild) && existingGuild.length > 0) {
      console.log(`[Corvo] Limpando ${existingGuild.length} comando(s) local(is) obsoleto(s) no servidor ${guild.id}...`);
      await rest.put(Routes.applicationGuildCommands(effectiveClientId, guild.id), { body: [] }).catch(() => {});
      clearedGuilds += 1;
    }
  }

  return {
    synced: updatedGlobal || clearedGuilds > 0,
    scope: 'global',
    count: body.length,
    clearedGuilds,
    botUser,
    effectiveClientId,
    inviteUrl,
  };
}

module.exports = {
  commandSignature,
  syncSlashCommands,
};
