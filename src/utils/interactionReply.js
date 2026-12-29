const { MessageFlags } = require('discord.js');

/** Após deferReply, o Discord aguarda até 15 min pela resposta final (editReply). */
const INTERACTION_FOLLOWUP_MS = 15 * 60 * 1000;

const MODAL_COMMANDS = new Set(['embed']);

const MODAL_TRIGGER_PREFIXES = [
  'rp:wiz:name',
  'rp:wiz:attr-modal-btn',
  'rp:wiz:secrets',
  'rp:triage:reject',
  'gestao-casa:btn:attrs1',
  'gestao-casa:btn:attrs2',
  'gestao-casa:btn:mob',
  'gestao-casa:btn:naomob',
  'gestao-casa:btn:invest',
  'gestao-casa:btn:ships',
  'gestao-casa:btn:staff-eco',
  'gestao-casa:btn:staff-troops',
  'gestao-casa:btn:staff-attrs',
];

const UPDATE_IN_PLACE_PREFIXES = [
  'rp:pet:epage',
  'rp:wiz:attr-set',
  'rp:wiz:skills-set',
  'rp:wiz:blessing-set',
  'rp:wiz:lord-toggle',
  'gestao-casa:btn:step-id',
  'gestao-casa:btn:step-attrs',
  'gestao-casa:btn:step-army',
  'gestao-casa:btn:step-review',
  'gestao-casa:btn:submit-initial',
  'gestao-casa:btn:staff-validate',
  'gestao-casa:btn:staff-reopen',
  'gestao-casa:btn:confirm-close-week',
  'gestao-casa:btn:staff-confirm-revert-week',
  'gestao-casa:btn:cancel-action',
  'resetar-ficha-casa:btn:confirm',
  'resetar-ficha-casa:btn:cancel',
];

const EPHEMERAL_DEFER_COMMANDS = new Set([
  'analisar-ia',
  'autorole',
  'definir-ticket',
  'setup-servidor',
  'configurar-fichas',
  'vagas-bencaos',
  'gerenciar-ficha',
  'gestao-casa',
  'guia-jogador',
  'guia-staff',
  'resetar-ficha-casa',
  'reparar-sistema',
  'fila-pendente',
  'meu-personagem',
]);

function isModalTrigger(interaction) {
  if (!interaction?.customId) return false;
  return MODAL_TRIGGER_PREFIXES.some(
    (prefix) => interaction.customId === prefix || interaction.customId.startsWith(`${prefix}:`),
  );
}

function isUpdateInPlaceComponent(interaction) {
  if (!interaction?.customId) return false;
  return UPDATE_IN_PLACE_PREFIXES.some(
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

function stripEphemeralFlag(contentOrOptions) {
  if (typeof contentOrOptions === 'string') {
    return { content: contentOrOptions };
  }

  const next = { ...contentOrOptions };
  delete next.ephemeral;
  if (next.flags != null) {
    const cleaned = Number(next.flags) & ~MessageFlags.Ephemeral;
    if (cleaned) next.flags = cleaned;
    else delete next.flags;
  }
  return next;
}

function wrapInteractionReply(interaction) {
  if (interaction._replyWrapped) return;

  const originalReply = interaction.reply.bind(interaction);
  interaction.reply = async (options) => {
    if (interaction.deferred && !interaction.replied) {
      return interaction.editReply(stripEphemeralFlag(options));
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
    if (isUpdateInPlaceComponent(interaction)) {
      await interaction.deferUpdate();
      interaction._deferredUpdate = true;
      wrapInteractionReply(interaction);
      return;
    }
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
    if (interaction._deferredUpdate && interaction.isButton?.()) {
      await interaction.followUp(payload);
      return;
    }
    if (interaction.ephemeral === false) {
      try {
        await interaction.deleteReply().catch(() => {});
        await interaction.followUp(payload);
        return;
      } catch {
      }
    }
    await interaction.editReply(stripEphemeralFlag(content));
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
  UPDATE_IN_PLACE_PREFIXES,
  EPHEMERAL_DEFER_COMMANDS,
  isModalTrigger,
  isUpdateInPlaceComponent,
  ephemeralPayload,
  stripEphemeralFlag,
  wrapInteractionReply,
  deferCommandInteraction,
  acknowledgeInteraction,
  sendEphemeral,
};
