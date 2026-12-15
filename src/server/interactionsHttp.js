const {
  InteractionType,
  InteractionResponseType,
  verifyKey,
} = require('discord-interactions');
const {
  ChatInputCommandInteraction,
  ModalSubmitInteraction,
  ButtonInteraction,
  StringSelectMenuInteraction,
  MessageFlags,
  ComponentType,
} = require('discord.js');
const {
  MODAL_COMMANDS,
  EPHEMERAL_DEFER_COMMANDS,
  isModalTrigger,
  isUpdateInPlaceComponent,
  wrapInteractionReply,
} = require('../utils/interactionReply');
const { getDiscordPublicKey } = require('../constants/discord');
const { routeInteraction } = require('../handlers/interactionRouter');
const { resolveRpModalInteraction } = require('../handlers/rpInteractions');
const { memberIsAdmin, ACCESS_DENIED_MESSAGE } = require('../utils/permissions');
const { buildEmbedModal, resolveEmbedColor } = require('../commands/embed');

const EPHEMERAL_FLAG = MessageFlags.Ephemeral;

function markDeferred(interaction, { ephemeral = false } = {}) {
  interaction.deferred = true;
  interaction.ephemeral = ephemeral;
  interaction.replied = false;
  wrapInteractionReply(interaction);
}

function runInBackground(task) {
  void task().catch((error) => {
    console.error('[Corvo] Erro ao processar interação HTTP em background:', error);
  });
}

function createDeferredInteraction(client, body, { ephemeral = false } = {}) {
  const safeBody = { entitlements: [], ...body };
  let interaction;

  if (safeBody.type === InteractionType.APPLICATION_COMMAND) {
    interaction = new ChatInputCommandInteraction(client, safeBody);
  } else if (safeBody.type === InteractionType.MODAL_SUBMIT) {
    interaction = new ModalSubmitInteraction(client, safeBody);
  } else if (safeBody.type === InteractionType.MESSAGE_COMPONENT) {
    interaction =
      safeBody.data?.component_type === ComponentType.StringSelect
        ? new StringSelectMenuInteraction(client, safeBody)
        : new ButtonInteraction(client, safeBody);
  } else {
    return null;
  }

  markDeferred(interaction, { ephemeral });
  return interaction;
}

function findFocusedOption(options = []) {
  for (const entry of options) {
    if (entry.focused) return { name: entry.name || '', value: entry.value ?? '' };
    if (Array.isArray(entry.options)) {
      const nested = findFocusedOption(entry.options);
      if (nested !== null) return nested;
    }
  }
  return null;
}

function toHttpEphemeralData(payload) {
  if (typeof payload === 'string') {
    return { content: payload, flags: EPHEMERAL_FLAG };
  }
  return {
    ...(payload.content ? { content: payload.content } : {}),
    ...(payload.embeds ? { embeds: payload.embeds.map((e) => (e.toJSON ? e.toJSON() : e)) } : {}),
    ...(payload.components ? { components: payload.components.map((c) => (c.toJSON ? c.toJSON() : c)) } : {}),
    flags: EPHEMERAL_FLAG,
  };
}

function getCommandStringOption(body, name) {
  const option = body.data.options?.find((entry) => entry.name === name && entry.type === 3);
  return option?.value ?? null;
}

function createInteractionsHttpHandler({ client, commands }) {
  return async function handleDiscordInteraction(req, res) {
    const publicKey = getDiscordPublicKey();
    if (!publicKey) {
      res.status(503).send('DISCORD_PUBLIC_KEY not configured');
      return;
    }

    const signature = req.get('X-Signature-Ed25519');
    const timestamp = req.get('X-Signature-Timestamp');
    const rawBody = req.body;

    if (!signature || !timestamp || !(await verifyKey(rawBody, signature, timestamp, publicKey))) {
      res.status(401).send('Invalid request signature');
      return;
    }

    const body = JSON.parse(rawBody.toString());
    console.log(`[Corvo] Interação HTTP recebida: type=${body.type} id=${body.id}`);

    if (body.type === InteractionType.PING) {
      res.json({ type: InteractionResponseType.PONG });
      return;
    }

    if (body.type === InteractionType.APPLICATION_COMMAND_AUTOCOMPLETE) {
      const command = commands.get(body.data?.name);
      if (!command?.autocomplete) {
        res.json({
          type: InteractionResponseType.APPLICATION_COMMAND_AUTOCOMPLETE_RESULT,
          data: { choices: [] },
        });
        return;
      }

      const focusedEntry = findFocusedOption(body.data?.options || []) || { name: '', value: '' };
      let sent = false;
      const adapter = {
        guildId: body.guild_id,
        commandName: body.data?.name,
        user: body.member?.user || body.user,
        member: body.member,
        options: {
          getFocused: (getFull = false) => (getFull ? focusedEntry : focusedEntry.value),
        },
        respond: async (choices = []) => {
          if (sent) return;
          sent = true;
          res.json({
            type: InteractionResponseType.APPLICATION_COMMAND_AUTOCOMPLETE_RESULT,
            data: { choices: Array.isArray(choices) ? choices.slice(0, 25) : [] },
          });
        },
      };

      try {
        await command.autocomplete(adapter);
      } catch (error) {
        console.error(`[Corvo] Erro no autocomplete HTTP de /${body.data?.name}:`, error);
      }
      if (!sent) {
        res.json({
          type: InteractionResponseType.APPLICATION_COMMAND_AUTOCOMPLETE_RESULT,
          data: { choices: [] },
        });
      }
      return;
    }

    if (body.type === InteractionType.APPLICATION_COMMAND) {
      const commandName = body.data.name;

      if (!commands.has(commandName)) {
        res.json({
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: {
            content:
              '### Comando indisponível\nEste comando foi removido ou substituído. Recarregue o Discord (`Ctrl+R`) para ver os comandos atualizados.',
            flags: EPHEMERAL_FLAG,
          },
        });
        return;
      }

      if (MODAL_COMMANDS.has(commandName)) {
        if (commandName === 'embed' && !memberIsAdmin(body.member)) {
          res.json({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: { content: ACCESS_DENIED_MESSAGE, flags: EPHEMERAL_FLAG },
          });
          return;
        }

        const corInput = getCommandStringOption(body, 'cor');
        if (corInput) {
          try {
            resolveEmbedColor(corInput);
          } catch (error) {
            res.json({
              type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
              data: {
                content: `### Cor inválida\n${error.message}`,
                flags: EPHEMERAL_FLAG,
              },
            });
            return;
          }
        }

        const modal = buildEmbedModal(corInput);
        res.json({
          type: InteractionResponseType.MODAL,
          data: modal.toJSON(),
        });
        return;
      }

      const ephemeral = EPHEMERAL_DEFER_COMMANDS.has(commandName);
      res.json({
        type: InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
        data: ephemeral ? { flags: EPHEMERAL_FLAG } : {},
      });
      runInBackground(async () => {
        const interaction = createDeferredInteraction(client, body, { ephemeral });
        if (!interaction) return;
        await routeInteraction(interaction, commands, { skipAcknowledge: true });
      });
      return;
    }

    if (body.type === InteractionType.MODAL_SUBMIT) {
      res.json({
        type: InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
        data: { flags: EPHEMERAL_FLAG },
      });
      runInBackground(async () => {
        const interaction = createDeferredInteraction(client, body, { ephemeral: true });
        if (!interaction) return;
        await routeInteraction(interaction, commands, { skipAcknowledge: true });
      });
      return;
    }

    if (body.type === InteractionType.MESSAGE_COMPONENT) {
      const customId = body.data?.custom_id || '';
      if (isModalTrigger({ customId })) {
        try {
          const userId = body.member?.user?.id || body.user?.id || '';
          const result = await resolveRpModalInteraction({
            customId,
            guildId: body.guild_id,
            userId,
            interaction: { member: body.member, guildId: body.guild_id },
          });
          if (result?.type === 'modal') {
            res.json({
              type: InteractionResponseType.MODAL,
              data: result.modal.toJSON(),
            });
            return;
          }
          if (result?.type === 'ephemeral') {
            res.json({
              type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
              data: toHttpEphemeralData(result.payload),
            });
            return;
          }
        } catch (error) {
          console.error('[Corvo] Erro ao abrir modal RP via HTTP:', error);
          res.json({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              content: `### Erro\n${error.message || 'Não foi possível abrir o formulário.'}`,
              flags: EPHEMERAL_FLAG,
            },
          });
          return;
        }
      }

      if (isUpdateInPlaceComponent({ customId })) {
        res.json({
          type: InteractionResponseType.DEFERRED_UPDATE_MESSAGE,
        });
        runInBackground(async () => {
          const interaction = createDeferredInteraction(client, body, { ephemeral: true });
          if (!interaction) return;
          interaction._deferredUpdate = true;
          await routeInteraction(interaction, commands, { skipAcknowledge: true });
        });
        return;
      }

      res.json({
        type: InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
        data: { flags: EPHEMERAL_FLAG },
      });
      runInBackground(async () => {
        const interaction = createDeferredInteraction(client, body, { ephemeral: true });
        if (!interaction) return;
        await routeInteraction(interaction, commands, { skipAcknowledge: true });
      });
      return;
    }

    console.warn(`[Corvo] Interação HTTP não tratada: type=${body.type}`);
    res.json({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: '### Erro\nEste tipo de interação ainda não é suportado pelo Corvo.',
        flags: EPHEMERAL_FLAG,
      },
    });
  };
}

module.exports = { createInteractionsHttpHandler };
