const fs = require('node:fs');
const path = require('node:path');
const {
  ChannelType,
  PermissionFlagsBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');
const { isDatabaseReady } = require('../config/database');
const { RpGuildConfig } = require('../models/RpGuildConfig');
const { RpAuditLog } = require('../models/RpAuditLog');

const CONFIG_FALLBACK_FILE = path.join(__dirname, '..', '..', 'data', 'rp-guild-config.json');
const configMemory = new Map();

function loadFallbackConfigs() {
  try {
    if (!fs.existsSync(CONFIG_FALLBACK_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(CONFIG_FALLBACK_FILE, 'utf8'));
    if (raw && typeof raw === 'object') {
      for (const [guildId, cfg] of Object.entries(raw)) {
        configMemory.set(guildId, cfg);
      }
    }
  } catch {
  }
}

function persistFallbackConfigs() {
  try {
    fs.mkdirSync(path.dirname(CONFIG_FALLBACK_FILE), { recursive: true });
    fs.writeFileSync(CONFIG_FALLBACK_FILE, JSON.stringify(Object.fromEntries(configMemory.entries()), null, 2), 'utf8');
  } catch {
  }
}

loadFallbackConfigs();

function defaultConfig(guildId) {
  return {
    guildId: String(guildId),
    vacanciesChannelId: '',
    vacanciesMessageIds: [],
    startHereChannelId: '',
    startHereMessageId: '',
    staffQueueChannelId: '',
    auditLogChannelId: '',
    awaitingSheetRoleId: '',
    activeCharacterRoleId: '',
    reservationTtlHours: 48,
    storyMinChars: 150,
    storyMaxChars: 16000,
    titleRoles: {},
  };
}

function normalizeTitleRoles(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  const { getTitleSpec } = require('../constants/rpRules');
  for (const [title, roleId] of Object.entries(raw)) {
    if (getTitleSpec(title) && typeof roleId === 'string' && /^\d{17,20}$/.test(roleId)) {
      out[title] = roleId;
    }
  }
  return out;
}

function normalizeConfig(doc, guildId) {
  const base = defaultConfig(guildId);
  if (!doc) return base;
  return {
    guildId: String(doc.guildId || guildId),
    vacanciesChannelId: doc.vacanciesChannelId || '',
    vacanciesMessageIds: Array.isArray(doc.vacanciesMessageIds) ? doc.vacanciesMessageIds : [],
    startHereChannelId: doc.startHereChannelId || '',
    startHereMessageId: doc.startHereMessageId || '',
    staffQueueChannelId: doc.staffQueueChannelId || '',
    auditLogChannelId: doc.auditLogChannelId || '',
    awaitingSheetRoleId: doc.awaitingSheetRoleId || '',
    activeCharacterRoleId: doc.activeCharacterRoleId || '',
    reservationTtlHours: Number(doc.reservationTtlHours) || 48,
    storyMinChars: Number(doc.storyMinChars) || 150,
    storyMaxChars: Number(doc.storyMaxChars) || 16000,
    titleRoles: normalizeTitleRoles(doc.titleRoles),
  };
}

async function getGuildRpConfig(guildId) {
  const key = String(guildId);
  if (!isDatabaseReady()) {
    return normalizeConfig(configMemory.get(key), key);
  }
  const doc = await RpGuildConfig.findByGuildId(key);
  return normalizeConfig(doc, key);
}

async function listConfiguredGuildIds() {
  if (!isDatabaseReady()) {
    return [...configMemory.keys()];
  }
  return RpGuildConfig.listGuildIds();
}

async function saveGuildRpConfig(guildId, patch = {}) {
  const key = String(guildId);
  const current = await getGuildRpConfig(key);
  const next = normalizeConfig({ ...current, ...patch, guildId: key }, key);

  if (!isDatabaseReady()) {
    configMemory.set(key, next);
    persistFallbackConfigs();
    return next;
  }

  const updated = await RpGuildConfig.upsertByGuildId(key, next);
  return normalizeConfig(updated, key);
}

function buildStartHerePanelPayload() {
  const embed = new EmbedBuilder()
    .setColor(0xb8860b)
    .setTitle('⚔️ Comece Aqui — Petições e Fichas de Westeros')
    .setDescription(
      [
        'Bem-vindo ao sistema oficial de criação de personagens.',
        '',
        '• **Abrir Petição:** escolha uma Casa jogável com vaga disponível e inicie sua ficha em um tópico privado.',
        '• **Meu Cadastro:** consulte o status da sua petição/ficha, protocolo e atalho direto para seu tópico.',
        '• **Importar Ficha Antiga:** migre um personagem pré-existente no servidor.',
        '• **Meu Personagem:** visualize sua ficha ativa ou solicite revisão à Staff.',
      ].join('\n'),
    )
    .setFooter({ text: 'Sistema automatizado • Apenas 1 ficha ativa por jogador' });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('rp:start:petition')
      .setLabel('Abrir Petição')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId('rp:start:status')
      .setLabel('Meu Cadastro')
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId('rp:start:import')
      .setLabel('Importar Ficha Antiga')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('rp:start:character')
      .setLabel('Meu Personagem')
      .setStyle(ButtonStyle.Secondary),
  );

  return { embeds: [embed], components: [row] };
}

function inspectBotPermissions(guild) {
  const me = guild.members.me;
  const warnings = [];
  if (!me) {
    warnings.push('Não foi possível resolver o membro do bot no servidor.');
    return warnings;
  }
  const required = [
    [PermissionFlagsBits.ManageChannels, 'Gerenciar Canais'],
    [PermissionFlagsBits.ManageRoles, 'Gerenciar Cargos'],
    [PermissionFlagsBits.ManageThreads, 'Gerenciar Tópicos'],
    [PermissionFlagsBits.CreatePrivateThreads, 'Criar Tópicos Privados'],
    [PermissionFlagsBits.SendMessagesInThreads, 'Enviar Mensagens em Tópicos'],
  ];
  for (const [flag, label] of required) {
    if (!me.permissions.has(flag)) {
      warnings.push(`Bot sem permissão **${label}**.`);
    }
  }
  return warnings;
}

async function resolveOrCreateTextChannel(guild, preferredChannel, fallbackName, privateForStaff = false) {
  if (preferredChannel) return preferredChannel;
  const existing = guild.channels.cache.find(
    (ch) => ch.type === ChannelType.GuildText && ch.name.toLowerCase() === fallbackName.toLowerCase(),
  );
  if (existing) return existing;

  const permissionOverwrites = [];
  if (privateForStaff) {
    permissionOverwrites.push({
      id: guild.roles.everyone.id,
      deny: [PermissionFlagsBits.ViewChannel],
    });
    if (guild.members.me) {
      permissionOverwrites.push({
        id: guild.members.me.id,
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks],
      });
    }
  }

  return guild.channels.create({
    name: fallbackName,
    type: ChannelType.GuildText,
    permissionOverwrites,
    reason: 'Setup automático do sistema de fichas RP',
  });
}

async function resolveOrCreateRole(guild, preferredRole, fallbackName, color) {
  if (preferredRole) return preferredRole;
  const existing = guild.roles.cache.find((r) => r.name.toLowerCase() === fallbackName.toLowerCase());
  if (existing) return existing;
  return guild.roles.create({
    name: fallbackName,
    color,
    reason: 'Setup automático do sistema de fichas RP',
  });
}

async function publishOrUpdateStartHerePanel(guild, config) {
  if (!config.startHereChannelId) return config;
  const channel = await guild.channels.fetch(config.startHereChannelId).catch(() => null);
  if (!channel?.isTextBased?.()) return config;

  const payload = buildStartHerePanelPayload();
  if (config.startHereMessageId) {
    const existing = await channel.messages.fetch(config.startHereMessageId).catch(() => null);
    if (existing) {
      await existing.edit(payload);
      return config;
    }
  }
  const sent = await channel.send(payload);
  return saveGuildRpConfig(guild.id, { startHereMessageId: sent.id });
}

async function provisionServerSetup(guild, options = {}) {
  const warnings = inspectBotPermissions(guild);
  const current = await getGuildRpConfig(guild.id);

  const vacanciesChannel = await resolveOrCreateTextChannel(
    guild,
    options.vacanciesChannel || (current.vacanciesChannelId ? await guild.channels.fetch(current.vacanciesChannelId).catch(() => null) : null),
    'vagas-e-casas',
    false,
  );
  const startHereChannel = await resolveOrCreateTextChannel(
    guild,
    options.startHereChannel || (current.startHereChannelId ? await guild.channels.fetch(current.startHereChannelId).catch(() => null) : null),
    'comece-aqui',
    false,
  );
  const staffQueueChannel = await resolveOrCreateTextChannel(
    guild,
    options.staffQueueChannel || (current.staffQueueChannelId ? await guild.channels.fetch(current.staffQueueChannelId).catch(() => null) : null),
    'fila-staff',
    true,
  );
  const auditLogChannel = await resolveOrCreateTextChannel(
    guild,
    options.auditLogChannel || (current.auditLogChannelId ? await guild.channels.fetch(current.auditLogChannelId).catch(() => null) : null),
    'audit-log',
    true,
  );

  const awaitingRole = await resolveOrCreateRole(
    guild,
    options.awaitingSheetRole || (current.awaitingSheetRoleId ? await guild.roles.fetch(current.awaitingSheetRoleId).catch(() => null) : null),
    'Aguardando Ficha',
    0xd99b26,
  );
  const activeRole = await resolveOrCreateRole(
    guild,
    options.activeCharacterRole || (current.activeCharacterRoleId ? await guild.roles.fetch(current.activeCharacterRoleId).catch(() => null) : null),
    'Personagem Ativo',
    0x2e8b57,
  );

  if (!awaitingRole.editable) {
    warnings.push(`O cargo **${awaitingRole.name}** está acima da hierarquia do bot.`);
  }
  if (!activeRole.editable) {
    warnings.push(`O cargo **${activeRole.name}** está acima da hierarquia do bot.`);
  }

  let saved = await saveGuildRpConfig(guild.id, {
    vacanciesChannelId: vacanciesChannel.id,
    startHereChannelId: startHereChannel.id,
    staffQueueChannelId: staffQueueChannel.id,
    auditLogChannelId: auditLogChannel.id,
    awaitingSheetRoleId: awaitingRole.id,
    activeCharacterRoleId: activeRole.id,
  });

  saved = await publishOrUpdateStartHerePanel(guild, saved);
  return { config: saved, warnings };
}

async function writeAuditLog(client, guildId, { actorId, targetUserId = '', sheetId = '', houseId = '', action, summary }) {
  try {
    if (isDatabaseReady()) {
      await RpAuditLog.create({
        guildId: String(guildId),
        actorId: String(actorId || 'system'),
        targetUserId: String(targetUserId || ''),
        sheetId: String(sheetId || ''),
        houseId: String(houseId || ''),
        action: String(action || 'EVENT'),
        summary: String(summary || ''),
      });
    }
  } catch (error) {
    console.error('[Corvo] Falha ao gravar RpAuditLog:', error.message ?? error);
  }

  if (!client) return;
  try {
    const config = await getGuildRpConfig(guildId);
    if (!config.auditLogChannelId) return;
    const channel = await client.channels.fetch(config.auditLogChannelId).catch(() => null);
    if (!channel?.isTextBased?.()) return;

    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle(`📜 Auditoria RP • ${action}`)
      .setDescription(String(summary || 'Sem detalhes').slice(0, 4000))
      .addFields(
        { name: 'Responsável', value: actorId === 'system' ? 'Sistema (Automático)' : `<@${actorId}>`, inline: true },
        { name: 'Jogador', value: targetUserId ? `<@${targetUserId}>` : '—', inline: true },
      )
      .setTimestamp();

    await channel.send({ embeds: [embed] });
  } catch (error) {
    console.error('[Corvo] Falha ao enviar log para #audit-log:', error.message ?? error);
  }
}

module.exports = {
  normalizeTitleRoles,
  getGuildRpConfig,
  listConfiguredGuildIds,
  saveGuildRpConfig,
  buildStartHerePanelPayload,
  inspectBotPermissions,
  publishOrUpdateStartHerePanel,
  provisionServerSetup,
  writeAuditLog,
};
