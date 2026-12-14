require('dotenv').config();

const { loadCommands } = require('./handlers/commandHandler');
const { validateDiscordEnv } = require('./utils/discordEnv');
const { syncSlashCommands } = require('./services/commandSync');

const { token, clientId, guildId, errors } = validateDiscordEnv();

if (errors.length > 0) {
  console.error('[Corvo] Variáveis de ambiente inválidas:');
  for (const error of errors) {
    console.error(`  - ${error}`);
  }
  process.exit(1);
}

const commands = loadCommands();
const forceGlobal = process.argv.includes('--global');

async function deploy() {
  try {
    const result = await syncSlashCommands({
      token,
      clientId,
      guildId,
      commands,
      forceGlobal,
      onlyIfChanged: false,
    });
    if (result?.botUser) {
      console.log(
        `[Corvo] Token válido. Bot autenticado como ${result.botUser.username}#${result.botUser.discriminator} (${result.botUser.id}).`,
      );
    }
    if (result?.inviteUrl) {
      console.log(`[Corvo] Link para convidar o bot:\n  ${result.inviteUrl}`);
    }
  } catch (error) {
    if (error.status === 401) {
      console.error('[Corvo] 401 Unauthorized — o DISCORD_TOKEN está incorreto ou expirou.');
    } else if (error.code === 50001 || error.status === 403) {
      console.error('[Corvo] 50001 Missing Access — o bot não tem acesso ao servidor informado.');
    } else {
      console.error('[Corvo] Erro ao registrar comandos:', error);
    }

    console.warn('[Corvo] Deploy de comandos finalizado com aviso; o bot será iniciado.');
  }
}

deploy();
