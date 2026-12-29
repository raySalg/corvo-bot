const { sendEphemeral, acknowledgeInteraction } = require('../utils/interactionReply');

function loadRpHandler() {
  return require('./rpInteractions');
}

function safeSendEphemeral(interaction, content) {
  return sendEphemeral(interaction, content).catch((err) => {
    console.error('[Corvo] Falha ao enviar resposta efêmera:', err?.message ?? err);
  });
}

async function routeInteraction(interaction, commands, { skipAcknowledge = false } = {}) {
  if (interaction.isAutocomplete?.()) {
    const command = commands.get(interaction.commandName);
    if (command?.autocomplete) {
      try {
        await command.autocomplete(interaction);
      } catch (error) {
        console.error(`Erro no autocomplete de /${interaction.commandName}:`, error);
        await interaction.respond([]).catch(() => {});
      }
    }
    return;
  }

  if (interaction.isButton()) {
    const prefix = interaction.customId.split(':')[0];
    if (prefix === 'rp') {
      try {
        if (!skipAcknowledge) await acknowledgeInteraction(interaction);
        await loadRpHandler().handleRpButton(interaction);
      } catch (error) {
        console.error('Erro ao processar botão RP:', error);
        await safeSendEphemeral(interaction, `### Erro\n${error.message || 'Não foi possível processar este botão.'}`);
      }
      return;
    }

    const commandName = prefix;
    const command = commands.get(commandName);

    if (!command?.handleButton) {
      console.error(`Botão sem handler registrado: ${interaction.customId}`);
      await sendEphemeral(
        interaction,
        '### Erro\nEste botão não está mais disponível.',
      );
      return;
    }

    try {
      if (!skipAcknowledge) await acknowledgeInteraction(interaction);
      await command.handleButton(interaction);

      if (!interaction.replied && !interaction.deferred) {
        console.error(`Botão de /${commandName} concluiu sem resposta: ${interaction.customId}`);
        await sendEphemeral(
          interaction,
          '### Erro\nNão foi possível processar este botão. Tente novamente.',
        );
      }
    } catch (error) {
      console.error(`Erro ao processar botão de /${commandName}:`, error);
      await safeSendEphemeral(
        interaction,
        `### Erro\n${error.message || 'Não foi possível processar este botão. Tente novamente.'}`,
      );
    }
    return;
  }

  if (interaction.isAnySelectMenu?.()) {
    const prefix = interaction.customId.split(':')[0];
    if (prefix === 'rp') {
      try {
        if (!skipAcknowledge) await acknowledgeInteraction(interaction);
        await loadRpHandler().handleRpSelectMenu(interaction);
      } catch (error) {
        console.error('Erro ao processar menu RP:', error);
        await safeSendEphemeral(interaction, `### Erro\n${error.message || 'Não foi possível processar sua seleção.'}`);
      }
      return;
    }

    const command = commands.get(prefix);
    if (!command?.handleSelectMenu) {
      await sendEphemeral(interaction, '### Erro\nEste menu não está mais disponível.');
      return;
    }

    try {
      if (!skipAcknowledge) await acknowledgeInteraction(interaction);
      await command.handleSelectMenu(interaction);
    } catch (error) {
      console.error(`Erro ao processar menu de /${prefix}:`, error);
      await safeSendEphemeral(
        interaction,
        `### Erro\n${error.message || 'Não foi possível processar sua seleção.'}`,
      );
    }
    return;
  }

  if (interaction.isModalSubmit()) {
    const modalPrefix = interaction.customId.split(':')[0];
    if (modalPrefix === 'rp') {
      try {
        if (!skipAcknowledge) await acknowledgeInteraction(interaction);
        await loadRpHandler().handleRpModalSubmit(interaction);
      } catch (error) {
        console.error('Erro ao processar modal RP:', error);
        await safeSendEphemeral(interaction, `### Erro\n${error.message || 'Não foi possível processar o formulário.'}`);
      }
      return;
    }

    const modalCommandName = modalPrefix;
    const command = commands.get(modalCommandName);

    if (!command?.handleModalSubmit) {
      console.error(`Modal sem handler registrado: ${interaction.customId}`);
      await sendEphemeral(
        interaction,
        '### Erro\nEste formulário não está mais disponível. Execute o comando novamente.',
      );
      return;
    }

    try {
      if (!skipAcknowledge) await acknowledgeInteraction(interaction);
      await command.handleModalSubmit(interaction);

      if (!interaction.replied && !interaction.deferred) {
        console.error(`Modal de /${modalCommandName} concluiu sem resposta: ${interaction.customId}`);
        await sendEphemeral(
          interaction,
          '### Erro\nNão foi possível processar o formulário. Tente novamente.',
        );
      }
    } catch (error) {
      console.error(`Erro ao processar modal de /${modalCommandName}:`, error);
      await safeSendEphemeral(
        interaction,
        `### Erro\n${error.message || 'Não foi possível processar o formulário. Tente novamente.'}`,
      );
    }
    return;
  }

  if (!interaction.isChatInputCommand()) return;

  const command = commands.get(interaction.commandName);
  if (!command) {
    console.error(
      `[Corvo] Comando /${interaction.commandName} não encontrado (app ${interaction.applicationId}, guild ${interaction.guildId}).`,
    );
    await safeSendEphemeral(
      interaction,
      '### Comando indisponível\nEste comando foi removido ou substituído. Recarregue o Discord (`Ctrl+R`) para ver os comandos atualizados.',
    );
    return;
  }

  try {
    if (!skipAcknowledge) await acknowledgeInteraction(interaction);
    await command.execute(interaction);
  } catch (error) {
    console.error(`Erro ao executar /${interaction.commandName}:`, error);
    await safeSendEphemeral(
      interaction,
      `### Erro\n${error.message || 'Ocorreu um erro ao executar este comando. Tente novamente.'}`,
    );
  }
}

module.exports = { routeInteraction };
