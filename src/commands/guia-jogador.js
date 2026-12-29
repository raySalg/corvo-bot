const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  EmbedBuilder,
} = require('discord.js');
const { sendEphemeral } = require('../utils/interactionReply');
const {
  getGuildRpConfig,
  saveGuildRpConfig,
  hasSheetApproverPermission,
} = require('../services/rpConfigService');

function buildPlayerGuideEmbeds() {
  const embedInicio = new EmbedBuilder()
    .setColor(0xd4af37)
    .setTitle('🐦‍⬛ Guia do Jogador — Primeiros Passos em Westeros')
    .setDescription(
      'Seja muito bem-vindo(a)! Este guia mostra, passo a passo, como criar seu personagem, consultar sua ficha e administrar sua Casa usando o **Corvo Bot**.',
    )
    .addFields(
      {
        name: '1️⃣ Escolhendo sua Casa (Petição)',
        value: [
          '• Vá até o canal de **Petições / Vagas** e clique no botão para abrir a lista de Casas.',
          '• O seletor aparece **só para você**, então escolha com calma sem atrapalhar ninguém.',
          '• Selecione a Casa desejada e informe se pretende jogar como **Membro** ou **Lorde/Lady Soberano(a)** *(ou **Rei/Rainha** na Casa Real, quando disponível)*.',
        ].join('\n'),
      },
      {
        name: '2️⃣ Preenchendo sua Ficha de Personagem',
        value: [
          '• Assim que a petição é aberta, o bot cria um **tópico privado só seu** com um painel guiado em etapas.',
          '• Preencha nome, história, atributos, habilidades, bênção inicial e segredos pelos botões do painel.',
          '• Ao enviar, a Staff confere tudo e aprova — você receberá os cargos da sua Casa automaticamente!',
        ].join('\n'),
      },
      {
        name: '3️⃣ Consultando sua Ficha — `/meu-personagem`',
        value:
          'Use `/meu-personagem` a qualquer momento para ver o resumo da sua ficha ativa e pegar o link direto para o seu tópico privado.',
      },
    );

  const embedGestao = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('🏰 Guia de Gestão de Casas — `/gestao-casa`')
    .setDescription(
      'Se você é **Soberano(a)** ou **Rei/Rainha** de uma Casa, o comando `/gestao-casa` é o seu quartel-general! Outros jogadores também podem usar `/gestao-casa casa:<nome>` para consultar a ficha de qualquer Casa.',
    )
    .addFields(
      {
        name: '🚪 Abrindo o Tópico Privado da Casa',
        value: [
          '• Digite `/gestao-casa` no chat. Na primeira vez, o bot cria um **tópico privado exclusivo da Casa** e envia um botão direto para você entrar lá.',
          '• A ficha pertence à **Casa** (não ao jogador): se um novo Soberano assumir no futuro, ele recebe acesso automático ao mesmo tópico e histórico.',
        ].join('\n'),
      },
      {
        name: '📋 Ficha Inicial em 4 Etapas',
        value: [
          '• **Etapa 1/4 — Identificação:** Casa, Sede, Lorde, Suserano e Vassalos com jogadores são preenchidos automaticamente.',
          '• **Etapa 2/4 — Atributos (300 pts):** distribua exatamente **300 pontos** entre os 7 atributos (`0–100`, lembrando que **Poder ≤ População**).',
          '• **Etapa 3/4 — Exército & Mobilização:** separe suas tropas entre **Mobilizadas** *(100% manutenção, prontidão imediata)* e **Não Mobilizadas** *(50% manutenção, 5 dias OFF)*, respeitando `Poder × 1.000`, além dos **Navios**.',
          '• **Etapa 4/4 — Revisão & Aprovação:** confira tudo e clique em **Finalizar e Chamar Aprovador**. Ao aprovar, o bot credita automaticamente o **Tesouro inicial do 1º mês** (`Saldo semanal × 4`).',
        ].join('\n'),
      },
    );

  const embedEconomia = new EmbedBuilder()
    .setColor(0x2e8b57)
    .setTitle('💰 Economia Semanal, Investimentos & Dicas')
    .addFields(
      {
        name: '📅 Fechamento Semanal (1ª Semana, 2ª Semana...)',
        value: [
          '• Todo **domingo às 00h** o bot atualiza a ficha automaticamente no tópico privado da Casa, somando o saldo semanal ao tesouro e renovando seus investimentos.',
          '• Também existe o botão **`📅 Fechar Semana`** (com dupla confirmação) caso precise fechar manualmente.',
        ].join('\n'),
      },
      {
        name: '📈 Investimentos & Frota Naval',
        value: [
          '• **`📈 Investir Semanal`:** invista até **2 pontos por semana** em **Defesa, Lei, Poder, População ou Riqueza** *(Influência e Terras evoluem por narrativa com a Staff)*.',
          '• **`🚢 Comprar Navios`:** adquira novas embarcações por **10.000 dragões de ouro** cada (manutenção semanal de `500`/navio).',
          '• **`⚔️ Mobilizadas` / `🛡️ Não Mobilizadas`:** reorganize seu exército respeitando sua capacidade militar.',
        ].join('\n'),
      },
      {
        name: '⚠️ Regras Financeiras & Boas Práticas',
        value: [
          '• Casas com **saldo semanal negativo ou endividadas** não podem investir; após **2 semanas seguidas no negativo**, perdem **−5 Influência/semana**.',
          '• Tesouro **≤ 100.000** exibe alerta de risco (*haverão consequências negativas à sua casa*), e o sistema veta operações que levem o tesouro abaixo de **−2.000.000**.',
          '• **Importante:** sair do servidor libera automaticamente sua vaga na Casa. Se tiver qualquer dúvida, chame a Staff ou abra um ticket — bom jogo!',
        ].join('\n'),
      },
    )
    .setFooter({ text: 'Corvo Bot • Guia Oficial dos Jogadores' })
    .setTimestamp();

  return [embedInicio, embedGestao, embedEconomia];
}

async function welcomeNewMemberInPlayerGuide(client, member) {
  const guild = member?.guild;
  const userId = String(member?.id || member?.user?.id || '');
  if (!client || !guild || !userId || member.user?.bot) return { sent: false };

  const config = await getGuildRpConfig(guild.id);
  if (!config.startHereChannelId) return { sent: false };

  const channel = await client.channels.fetch(config.startHereChannelId).catch(() => null);
  if (!channel?.isTextBased?.()) return { sent: false };

  if (channel.isThread?.() && channel.archived) {
    await channel.setArchived(false).catch(() => {});
  }

  const guideRef = config.startHereMessageId
    ? `[Guia do Jogador](https://discord.com/channels/${guild.id}/${channel.id}/${config.startHereMessageId})`
    : '**Guia do Jogador**';

  const payload = {
    content: `🐦‍⬛ Seja muito bem-vindo(a), <@${userId}>! Confira o ${guideRef} acima para escolher sua Casa e começar sua jornada em Westeros.`,
    allowedMentions: { users: [userId] },
  };
  if (config.startHereMessageId) {
    payload.reply = { messageReference: config.startHereMessageId, failIfNotExists: false };
  }

  await channel.send(payload);
  return { sent: true, channelId: channel.id };
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('guia-jogador')
    .setDescription('Publica um guia amigável em embed com todos os comandos e fluxos para jogadores.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addChannelOption((opt) =>
      opt
        .setName('canal')
        .setDescription('Canal onde o guia será publicado (padrão: canal atual)')
        .addChannelTypes(
          ChannelType.GuildText,
          ChannelType.GuildAnnouncement,
          ChannelType.PublicThread,
          ChannelType.PrivateThread,
        )
        .setRequired(false),
    )
    .addBooleanOption((opt) =>
      opt
        .setName('marcar_novatos')
        .setDescription('Marcar automaticamente todo novo jogador que entrar no servidor neste guia? (Padrão: Sim)')
        .setRequired(false),
    ),

  async execute(interaction) {
    const guild =
      interaction.guild ||
      (interaction.guildId ? await interaction.client.guilds.fetch(interaction.guildId).catch(() => null) : null);
    if (!guild) {
      await sendEphemeral(interaction, '### Erro\nEste comando só funciona em um servidor.');
      return;
    }

    const config = await getGuildRpConfig(guild.id);
    if (!hasSheetApproverPermission(interaction, config)) {
      await sendEphemeral(interaction, '### Acesso negado\nApenas a Staff ou aprovadores configurados podem publicar o guia.');
      return;
    }

    const targetChannel = interaction.options.getChannel('canal') || interaction.channel;
    if (!targetChannel?.isTextBased?.()) {
      await sendEphemeral(interaction, '### Erro\nNão foi possível publicar neste canal.');
      return;
    }

    const marcarNovatos = interaction.options.getBoolean('marcar_novatos') !== false;
    const embeds = buildPlayerGuideEmbeds();
    const posted = await targetChannel.send({ embeds });

    if (marcarNovatos) {
      await saveGuildRpConfig(guild.id, {
        startHereChannelId: targetChannel.id,
        startHereMessageId: posted.id,
      });
    }

    const autoNote = marcarNovatos
      ? '\n• Novos jogadores que entrarem no servidor serão marcados automaticamente neste guia.'
      : '';
    await sendEphemeral(interaction, `✅ **Guia do Jogador** publicado com sucesso em <#${targetChannel.id}>!${autoNote}`);
  },

  buildPlayerGuideEmbeds,
  welcomeNewMemberInPlayerGuide,
};
