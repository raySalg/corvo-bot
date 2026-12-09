const { MessageFlags } = require('discord.js');

/** Após deferReply, o Discord aguarda até 15 min pela resposta final (editReply). */
const INTERACTION_FOLLOWUP_MS = 15 * 60 * 1000;

const MODAL_COMMANDS = new Set(['embed']);

const MODAL_TRIGGER_PREFIXES = [
  'rp:pet:house',
  'rp:wiz:id',
  'rp:wiz:attr',
  'rp:triage:changes-steps',
  'rp:triage:changes-modal',
  'rp:triage:reject',
  'rp:rev:open',
  'rp:admin:edit-modal',
];

const EPHEMERAL_DEFER_COMMANDS = new Set([
  'analisar-ia',
  'autorole',
  'definir-ticket',
  'setup-servidor',
  'configurar-peticoes',
  'reparar-sistema',
  'fila-pendente',
  'configurar-ficha',
  'meu-personagem',
]);

function isModalTrigger(interaction) {
  if (!interaction?.customId) return false;
  return MODAL_TRIGGER_PREFIXES.some(
    (prefix) => interaction.customId === prefix || interaction.customId.startsWith(`${prefix}:`),
  );
}

function ephemeralPayload(contentOrOptions) {
  if (typeof contentOrOptions === 'string') {
    return { content: contentOrOptions, flags: MessageFlags.Ephemeral };
  }

  return {
    ...contentOrOptions,
    flags: (contentOrOptions.flags ?? 0) | MessageFlags.Ephemeral,
  };
}

function wrapInteractionReply(interaction) {
  if (interaction._replyWrapped) return;

  const originalReply = interaction.reply.bind(interaction);
  interaction.reply = async (options) => {
    if (interaction.deferred && !interaction.replied) {
      return interaction.editReply(options);
    }

    if (interaction.replied) {
      return interaction.followUp(options);
    }

    return originalReply(options);
  };

  interaction._replyWrapped = true;
}

async function deferCommandInteraction(interaction, { ephemeral = false } = {}) {
  if (interaction.deferred || interaction.replied) return;

  await interaction.deferReply(
    ephemeral ? { flags: MessageFlags.Ephemeral } : {},
  );
  wrapInteractionReply(interaction);
}

async function acknowledgeInteraction(interaction) {
  if (interaction.deferred || interaction.replied) return;

  if (interaction.isButton() || interaction.isAnySelectMenu?.()) {
    if (isModalTrigger(interaction)) return;
    await deferCommandInteraction(interaction, { ephemeral: true });
    return;
  }

  if (interaction.isChatInputCommand()) {
    if (MODAL_COMMANDS.has(interaction.commandName)) return;
    await deferCommandInteraction(interaction, {
      ephemeral: EPHEMERAL_DEFER_COMMANDS.has(interaction.commandName),
    });
    return;
  }

  if (interaction.isModalSubmit()) {
    await deferCommandInteraction(interaction, { ephemeral: true });
  }
}

async function sendEphemeral(interaction, content) {
  const payload = ephemeralPayload(content);

  if (interaction.deferred && !interaction.replied) {
    await interaction.editReply(payload);
    return;
  }

  if (interaction.replied) {
    await interaction.followUp(payload);
    return;
  }

  await interaction.reply(payload);
}

module.exports = {
  INTERACTION_FOLLOWUP_MS,
  MODAL_COMMANDS,
  MODAL_TRIGGER_PREFIXES,
  EPHEMERAL_DEFER_COMMANDS,
  isModalTrigger,
  ephemeralPayload,
  wrapInteractionReply,
  deferCommandInteraction,
  acknowledgeInteraction,
  sendEphemeral,
};
