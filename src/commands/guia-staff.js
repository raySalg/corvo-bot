const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  EmbedBuilder,
} = require('discord.js');
const { sendEphemeral } = require('../utils/interactionReply');
const { getGuildRpConfig, hasSheetApproverPermission } = require('../services/rpConfigService');

function buildStaffGuideEmbeds() {
  const embedSetup = new EmbedBuilder()
    .setColor(0xd4af37)
    .setTitle('🛠️ Guia da Staff — 1/4 · Configuração & Manutenção')
    .setDescription(
      'Olá, equipe! Este guia reúne **todos os comandos do Corvo Bot** para facilitar o dia a dia da Staff na configuração do servidor, avaliação de fichas e gestão das Casas.',
    )
    .addFields(
      {
        name: '⚙️ `/setup-servidor`',
        value:
          'Cria ou vincula os canais `#chat-peticao` e `#chat-registro`, além do cargo aprovador, cargo *Aguardando Ficha* e cargo *Personagem Ativo*.',
      },
      {
        name: '🗂️ `/configurar-fichas`',
        value: [
          '• `sistema` — define canais (`chat_peticao`, `chat_registro`, `chat_gestao_casas`), cargo aprovador, TTL de reserva e remoção automática ao sair.',
          '• `cargo-casa` — vincula o cargo do Discord entregue ao aprovar alguém naquela Casa.',
          '• `vaga-bencao` — ajusta o limite de vagas de cada Bênção Inicial (`-1` ilimitada, `0` fechada).',
          '• `status` — mostra a configuração atual e atualiza o quadro de vagas.',
          '• `resetar` / `encerrar` — reseta o vínculo ativo de um jogador (com confirmação dupla) ou arquiva o personagem no memorial da Casa.',
        ].join('\n'),
      },
      {
        name: '✨ `/vagas-bencaos` & 🔧 `/reparar-sistema`',
        value: [
          '• `/vagas-bencaos` — publica e mantém atualizado o quadro de vagas de Bênçãos (em chat, tópico ou fórum, com imagem opcional).',
          '• `/reparar-sistema` — auto-reparo completo: reconstrói o quadro de vagas, ressincroniza cargos e recria tópicos privados órfãos.',
        ].join('\n'),
      },
    );

  const embedFichas = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle('📜 Guia da Staff — 2/4 · Avaliação & Correção de Fichas')
    .addFields(
      {
        name: '📥 Fila & Decisão Rápida',
        value: [
          '• `/fila-pendente` — lista todas as fichas enviadas que aguardam avaliação.',
          '• `/aprovado [jogador]` — aprova a ficha do tópico atual, entrega os cargos (Casa + Soberano/Rei se aplicável) e trava o tópico para leitura.',
          '• `/reprovado [motivo] [jogador]` — reprova a ficha, devolve a vaga da Casa na petição e fecha o tópico.',
        ].join('\n'),
      },
      {
        name: '✏️ `/gerenciar-ficha` — Controle de Tópicos & Vagas',
        value: [
          '• `desbloquear` / `bloquear` — reabre ou trava o tópico privado de um jogador.',
          '• `desbloquear-sem-bencaos` — reabre a etapa de Bênção Inicial para jogadores ativos sem bênçãos.',
          '• `adicionar-vaga` / `remover-vaga` / `trocar-casa` — adiciona, remove ou transfere um jogador entre Casas (atualiza vagas e cargos).',
          '• `definir-vagas-casa` — altera o limite de vagas da Casa *(padrão: 4 = 3 membros + 1 Lorde/Lady; 0 = ilimitadas)*.',
          '• `editar-soberano` — marca ou remove manualmente o posto de Lorde/Lady Soberano(a) de um jogador.',
        ].join('\n'),
      },
      {
        name: '🧬 `/gerenciar-ficha` — Ajustes de Personagem',
        value:
          '• `editar-atributos`, `editar-habilidades`, `editar-bencao` e `editar-segredos` — permitem corrigir qualquer dado da ficha manualmente com registro em auditoria.',
      },
    );

  const embedCasas = new EmbedBuilder()
    .setColor(0x2e8b57)
    .setTitle('🏰 Guia da Staff — 3/4 · Gestão de Casas')
    .addFields(
      {
        name: '✅ Validação da Ficha Inicial',
        value: [
          '• Quando o Lorde finaliza as 4 etapas no tópico privado da Casa, o cargo aprovador é adicionado e marcado no tópico.',
          '• **`✅ Aprovar Ficha Inicial (Staff)`** — valida a ficha, calcula e credita automaticamente o **Tesouro inicial do 1º mês** (`Saldo semanal × 4`) e inicia a **1ª Semana**.',
          '• **`🔓 Solicitar Ajuste (Staff)`** — devolve a ficha para o jogador corrigir antes de aprovar.',
        ].join('\n'),
      },
      {
        name: '🛠️ Botões Exclusivos da Staff no Painel da Casa',
        value: [
          '• **`💰 Ajuste Tesouro (Staff)`** — ajusta o tesouro manualmente (empréstimos, espólios, eventos).',
          '• **`⚔️ Ajuste Tropas (Staff)`** — edita Infantaria, Arqueiros, Cavalaria, Marinheiros e Navios livremente (sem cobrar ouro).',
          '• **`🛠️ Ajuste Staff (INF/TER)`** — atualiza atributos narrativos (Influência, Terras, Defesa, Lei e Riqueza).',
          '• **`↩️ Reverter Semana`** — desfaz o último fechamento semanal (com dupla confirmação), restaurando semana, tesouro e investimentos.',
        ].join('\n'),
      },
      {
        name: '🔄 `/resetar-ficha-casa` & Automações',
        value: [
          '• `/resetar-ficha-casa casa:<nome> [fechar_topico]` — zera a ficha da Casa com dupla confirmação e volta para a Etapa 1/4 *(pode manter o tópico ou arquivá-lo)*.',
          '• **Automático:** o bot fecha a semana todo **domingo às 00h** e transfere o acesso ao tópico privado automaticamente quando o cargo de Soberano/Rei muda de jogador.',
        ].join('\n'),
      },
    );

  const embedUtils = new EmbedBuilder()
    .setColor(0xe67e22)
    .setTitle('🧰 Guia da Staff — 4/4 · Utilidades, Suporte & Guias')
    .addFields(
      {
        name: '📢 Comunicação & Organização',
        value: [
          '• `/embed [cor]` — abre um formulário para publicar anúncios e avisos personalizados em embed.',
          '• `/autorole` — cria um painel com até **10 botões** para os membros pegarem ou removerem cargos sozinhos.',
          '• `/definir-ticket` — publica um painel de tickets de suporte que abre tópico privado e menciona o cargo escolhido.',
        ].join('\n'),
      },
      {
        name: '🤖 IA & Guias do Servidor',
        value: [
          '• `/analisar-ia` — dispara na hora a análise de IA configurada no site.',
          '• `/guia-jogador [canal]` — publica o guia amigável completo para os jogadores.',
          '• `/guia-staff [canal]` — publica este guia de referência da Staff.',
        ].join('\n'),
      },
    )
    .setFooter({ text: 'Corvo Bot • Guia Oficial da Staff • Bom trabalho, equipe!' })
    .setTimestamp();

  return [embedSetup, embedFichas, embedCasas, embedUtils];
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('guia-staff')
    .setDescription('Publica um guia amigável em embed para a Staff com todos os comandos do bot.')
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

    const embeds = buildStaffGuideEmbeds();
    await targetChannel.send({ embeds });

    await sendEphemeral(interaction, `✅ **Guia da Staff** publicado com sucesso em <#${targetChannel.id}>!`);
  },

  buildStaffGuideEmbeds,
};
