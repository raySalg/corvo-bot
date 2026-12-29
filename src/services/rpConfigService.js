const fs = require('node:fs');
const path = require('node:path');
const {
  ChannelType,
  PermissionFlagsBits,
} = require('discord.js');
const { isRoleManager } = require('../utils/permissions');
const { isDatabaseReady } = require('../config/database');
const { RpGuildConfig } = require('../models/RpGuildConfig');
const { RpAuditLog } = require('../models/RpAuditLog');
const { DEFAULT_BLESSING_SLOTS } = require('../constants/rpRules');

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
    registrationChannelId: '',
    approverRoleId: '',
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
    blessingSlots: { ...DEFAULT_BLESSING_SLOTS },
    blessingsBoardChannelId: '',
    blessingsBoardMessageIds: [],
    houseManagementChannelId: '',
    removeSlotOnLeave: true,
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
  const { normalizeBlessingSlots } = require('../constants/rpRules');
  return {
    guildId: String(doc.guildId || guildId),
    vacanciesChannelId: doc.vacanciesChannelId || '',
    vacanciesMessageIds: Array.isArray(doc.vacanciesMessageIds) ? doc.vacanciesMessageIds : [],
    registrationChannelId: doc.registrationChannelId || '',
    approverRoleId: doc.approverRoleId || '',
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
    blessingSlots: Object.keys(normalizeBlessingSlots(doc.blessingSlots)).length
      ? normalizeBlessingSlots(doc.blessingSlots)
      : { ...DEFAULT_BLESSING_SLOTS },
    blessingsBoardChannelId: doc.blessingsBoardChannelId || '',
    blessingsBoardMessageIds: Array.isArray(doc.blessingsBoardMessageIds) ? doc.blessingsBoardMessageIds : [],
    houseManagementChannelId: doc.houseManagementChannelId || '',
    removeSlotOnLeave: doc.removeSlotOnLeave === undefined ? true : Boolean(doc.removeSlotOnLeave),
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

function hasSheetApproverPermission(interaction, config = {}) {
  if (isRoleManager(interaction)) return true;
  const approverRoleId = String(config?.approverRoleId || '').trim();
  if (!approverRoleId) return false;
  const roles = interaction.member?.roles;
  if (roles?.cache?.has?.(approverRoleId)) return true;
  if (Array.isArray(roles) && roles.includes(approverRoleId)) return true;
  return false;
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

async function resolveOrCreateTextChannel(guild, preferredChannel, fallbackName) {
  if (preferredChannel) return preferredChannel;
  const existing = guild.channels.cache.find(
    (ch) => ch.type === ChannelType.GuildText && ch.name.toLowerCase() === fallbackName.toLowerCase(),
  );
  if (existing) return existing;

  return guild.channels.create({
    name: fallbackName,
    type: ChannelType.GuildText,
    reason: 'Setup do sistema de fichas RP',
  });
}

async function provisionServerSetup(guild, options = {}) {
  const warnings = inspectBotPermissions(guild);
  const current = await getGuildRpConfig(guild.id);

  const petitionsChannel = await resolveOrCreateTextChannel(
    guild,
    options.petitionsChannel ||
      (current.vacanciesChannelId ? await guild.channels.fetch(current.vacanciesChannelId).catch(() => null) : null),
    'chat-peticao',
  );
  const registrationChannel = await resolveOrCreateTextChannel(
    guild,
    options.registrationChannel ||
      (current.registrationChannelId ? await guild.channels.fetch(current.registrationChannelId).catch(() => null) : null),
    'chat-registro',
  );

  const patch = {
    vacanciesChannelId: petitionsChannel.id,
    registrationChannelId: registrationChannel.id,
    auditLogChannelId: '',
    startHereChannelId: '',
    staffQueueChannelId: '',
  };

  if (petitionsChannel.id !== current.vacanciesChannelId) {
    patch.vacanciesMessageIds = [];
  }
  if (options.approverRole) {
    patch.approverRoleId = options.approverRole.id;
  }
  if (options.awaitingSheetRole) {
    patch.awaitingSheetRoleId = options.awaitingSheetRole.id;
    if (!options.awaitingSheetRole.editable) {
      warnings.push(`O cargo **${options.awaitingSheetRole.name}** está acima da hierarquia do bot.`);
    }
  }
  if (options.activeCharacterRole) {
    patch.activeCharacterRoleId = options.activeCharacterRole.id;
    if (!options.activeCharacterRole.editable) {
      warnings.push(`O cargo **${options.activeCharacterRole.name}** está acima da hierarquia do bot.`);
    }
  }

  const saved = await saveGuildRpConfig(guild.id, patch);
  return { config: saved, warnings };
}

async function writeAuditLog(_client, guildId, { actorId, targetUserId = '', sheetId = '', houseId = '', action, summary }) {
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
}

module.exports = {
  normalizeTitleRoles,
  getGuildRpConfig,
  listConfiguredGuildIds,
  saveGuildRpConfig,
  hasSheetApproverPermission,
  inspectBotPermissions,
  provisionServerSetup,
  writeAuditLog,
};
