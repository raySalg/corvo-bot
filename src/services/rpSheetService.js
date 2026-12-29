const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {
  ChannelType,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');
const { isDatabaseReady } = require('../config/database');
const { CharacterSheet, ACTIVE_STATUSES } = require('../models/CharacterSheet');
const {
  listRpHouses,
  getRpHouseById,
  hasAvailableSlot,
  hasLordOccupied,
  getHouseSlotBreakdown,
  setHouseMemberLordFlag,
  updateHouseMemberName,
  reserveHouseSlot,
  confirmHouseMember,
  releaseHouseSlot,
  reconcileHouseCounters,
} = require('./rpHouses');
const {
  getGuildRpConfig,
  inspectBotPermissions,
  writeAuditLog,
} = require('./rpConfigService');
const { refreshVacancyBoard } = require('./rpVacancyBoard');
const { refreshBlessingsBoard } = require('./rpBlessingsBoard');
const {
  grantHouseThreadAccessQuietly,
  refreshHouseBoardsByIdsQuietly,
} = require('./rpHouseManagement');
const { withKeyLock } = require('./rpMutex');
const {
  SHEET_STATUSES,
  STATUS_LABELS,
  WIZARD_STEPS,
  STEP_LABELS,
  ATTRIBUTE_KEYS,
  ATTRIBUTE_MAP,
  REQUIRED_SKILLS_COUNT,
  SKILLS_BY_ID,
  INITIAL_BLESSINGS,
  getBlessingSpec,
  normalizeBlessingId,
  getTitleSpec,
  normalizeAttributeGrade,
  normalizeAttributeGrades,
  getWeakAttributeKey,
  validateAttributeGrades,
  normalizeSkillsList,
  validateSkillsSelection,
  validateBlessingsSelection,
  validateIdentity,
  evaluateSheetCompleteness,
  generateProtocol,
  formatAttributesMultiline,
  formatSkillsInline,
  formatBlessingsInline,
} = require('../constants/rpRules');

const SHEETS_FALLBACK_FILE = path.join(__dirname, '..', '..', 'data', 'rp-sheets.json');
const sheetsMemory = new Map();

function loadFallbackSheets() {
  try {
    if (!fs.existsSync(SHEETS_FALLBACK_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(SHEETS_FALLBACK_FILE, 'utf8'));
    if (raw && typeof raw === 'object') {
      for (const [guildId, list] of Object.entries(raw)) {
        if (Array.isArray(list)) sheetsMemory.set(guildId, list);
      }
    }
  } catch {
  }
}

function persistFallbackSheets() {
  try {
    fs.mkdirSync(path.dirname(SHEETS_FALLBACK_FILE), { recursive: true });
    fs.writeFileSync(
      SHEETS_FALLBACK_FILE,
      JSON.stringify(Object.fromEntries(sheetsMemory.entries()), null, 2),
      'utf8',
    );
  } catch {
  }
}

loadFallbackSheets();

function getMemorySheets(guildId) {
  const key = String(guildId);
  if (!sheetsMemory.has(key)) {
    sheetsMemory.set(key, []);
  }
  return sheetsMemory.get(key);
}

function serializeSheet(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    id: String(plain._id ?? plain.id),
    guildId: String(plain.guildId),
    userId: String(plain.userId),
    protocol: plain.protocol || '',
    houseId: String(plain.houseId || ''),
    houseName: plain.houseName || '',
    status: plain.status,
    isImported: Boolean(plain.isImported),
    threadId: plain.threadId || '',
    controlMessageId: plain.controlMessageId || '',
    reservationExpiresAt: plain.reservationExpiresAt ? new Date(plain.reservationExpiresAt) : null,
    ttlWarnedAt: plain.ttlWarnedAt ? new Date(plain.ttlWarnedAt) : null,
    identity: {
      name: plain.identity?.name || '',
      age: plain.identity?.age ?? null,
      region: plain.identity?.region || '',
      religion: plain.identity?.religion || '',
      epithet: plain.identity?.epithet || '',
    },
    classification: {
      title: plain.classification?.title || '',
      rank: plain.classification?.rank || '',
      archetype: plain.classification?.archetype || '',
    },
    attributes: normalizeAttributeGrades(plain.attributes),
    skills: normalizeSkillsList(plain.skills),
    blessings: Array.isArray(plain.blessings) ? plain.blessings.map(String).filter(Boolean) : [],
    secrets: typeof plain.secrets === 'string' ? plain.secrets : '',
    wantsSovereign: Boolean(plain.wantsSovereign),
    storySnapshot: {
      text: plain.storySnapshot?.text || '',
      messageIds: Array.isArray(plain.storySnapshot?.messageIds) ? plain.storySnapshot.messageIds : [],
      charCount: Number(plain.storySnapshot?.charCount) || 0,
      capturedAt: plain.storySnapshot?.capturedAt ? new Date(plain.storySnapshot.capturedAt) : null,
    },
    completedSteps: Array.isArray(plain.completedSteps) ? plain.completedSteps : [],
    unlockedSteps: Array.isArray(plain.unlockedSteps) ? plain.unlockedSteps : [],
    staffFeedback: plain.staffFeedback || '',
    reviewedBy: plain.reviewedBy || '',
    reviewedAt: plain.reviewedAt ? new Date(plain.reviewedAt) : null,
    pendingRevision: plain.pendingRevision || null,
    archiveReason: plain.archiveReason || '',
    archivedAt: plain.archivedAt ? new Date(plain.archivedAt) : null,
    createdAt: plain.createdAt ? new Date(plain.createdAt) : new Date(),
    updatedAt: plain.updatedAt ? new Date(plain.updatedAt) : new Date(),
  };
}

async function getActiveSheetByUser(guildId, userId) {
  const gId = String(guildId);
  const uId = String(userId);
  if (!isDatabaseReady()) {
    const found = getMemorySheets(gId).find(
      (s) => s.userId === uId && ACTIVE_STATUSES.includes(s.status),
    );
    return serializeSheet(found);
  }
  const doc = await CharacterSheet.findActiveByUser(gId, uId);
  return serializeSheet(doc);
}

async function getSheetById(guildId, sheetId) {
  const gId = String(guildId);
  const sId = String(sheetId || '');
  if (!sId) return null;
  if (!isDatabaseReady()) {
    const found = getMemorySheets(gId).find((s) => String(s.id) === sId);
    return serializeSheet(found);
  }
  const doc = await CharacterSheet.findById(sId, gId);
  return serializeSheet(doc);
}

async function getSheetByThreadId(guildId, threadId) {
  const gId = String(guildId);
  const tId = String(threadId || '');
  if (!tId) return null;
  if (!isDatabaseReady()) {
    const found = [...getMemorySheets(gId)]
      .reverse()
      .find((s) => String(s.threadId) === tId);
    return serializeSheet(found);
  }
  const doc = await CharacterSheet.findByThreadId(gId, tId);
  return serializeSheet(doc);
}

async function listGuildSheets(guildId, statuses = null) {
  const gId = String(guildId);
  if (!isDatabaseReady()) {
    const list = getMemorySheets(gId);
    const filtered = Array.isArray(statuses)
      ? list.filter((s) => statuses.includes(s.status))
      : list;
    return filtered.map(serializeSheet);
  }
  const docs = await CharacterSheet.listByGuild(gId, statuses);
  return docs.map(serializeSheet);
}

async function listPendingQueue(guildId) {
  return listGuildSheets(guildId, [
    SHEET_STATUSES.PETICAO_PENDENTE,
    SHEET_STATUSES.EM_ANALISE,
    SHEET_STATUSES.EM_REVISAO,
  ]);
}

async function listExpirableSheets(guildId) {
  return listGuildSheets(guildId, [
    SHEET_STATUSES.PETICAO_PENDENTE,
    SHEET_STATUSES.RASCUNHO,
    SHEET_STATUSES.AJUSTES_SOLICITADOS,
  ]);
}

async function createSheetRecord(data) {
  if (!isDatabaseReady()) {
    const list = getMemorySheets(data.guildId);
    const duplicate = list.find(
      (s) => s.userId === data.userId && ACTIVE_STATUSES.includes(s.status),
    );
    if (duplicate) {
      throw Object.assign(new Error('Você já possui uma petição ou ficha ativa neste servidor.'), { status: 409 });
    }
    const now = new Date().toISOString();
    const record = {
      ...data,
      id: String(data.id || data._id || crypto.randomUUID()),
      createdAt: now,
      updatedAt: now,
    };
    delete record._id;
    list.push(record);
    persistFallbackSheets();
    return serializeSheet(record);
  }

  const created = await CharacterSheet.create(data);
  return serializeSheet(created);
}

async function updateSheetRecord(guildId, sheetId, patch) {
  const gId = String(guildId);
  const sId = String(sheetId);
  if (!isDatabaseReady()) {
    const list = getMemorySheets(gId);
    const idx = list.findIndex((s) => String(s.id) === sId);
    if (idx === -1) throw Object.assign(new Error('Ficha não encontrada.'), { status: 404 });
    list[idx] = {
      ...list[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    persistFallbackSheets();
    return serializeSheet(list[idx]);
  }
  const updated = await CharacterSheet.updateById(sId, gId, patch);
  if (!updated) throw Object.assign(new Error('Ficha não encontrada.'), { status: 404 });
  return serializeSheet(updated);
}

async function syncMemberRoles(guild, userId, { addRoleIds = [], removeRoleIds = [] } = {}) {
  const results = { added: [], removed: [], failed: [] };
  if (!guild || !userId) return results;
  const member = await guild.members.fetch(userId).catch(() => null);
  if (!member) return results;

  for (const roleId of removeRoleIds.filter(Boolean)) {
    if (!member.roles.cache.has(roleId)) continue;
    const role = await guild.roles.fetch(roleId).catch(() => null);
    if (role?.editable) {
      await member.roles
        .remove(role, 'Sincronização automática de ficha RP')
        .then(() => results.removed.push(roleId))
        .catch(() => results.failed.push(roleId));
    } else if (role) {
      results.failed.push(roleId);
    }
  }

  for (const roleId of addRoleIds.filter(Boolean)) {
    if (member.roles.cache.has(roleId)) {
      results.added.push(roleId);
      continue;
    }
    const role = await guild.roles.fetch(roleId).catch(() => null);
    if (role?.editable) {
      await member.roles
        .add(role, 'Sincronização automática de ficha RP')
        .then(() => results.added.push(roleId))
        .catch(() => results.failed.push(roleId));
    } else if (role) {
      results.failed.push(roleId);
    }
  }

  return results;
}

async function resolveThread(guild, threadId) {
  if (!guild || !threadId) return null;
  const thread = await guild.channels.fetch(threadId).catch(() => null);
  return thread?.isThread?.() ? thread : null;
}

async function setThreadLockState(guild, threadId, locked, archive = false, reason = '') {
  const thread = await resolveThread(guild, threadId);
  if (!thread) return null;
  try {
    if (thread.archived && !archive) {
      await thread.setArchived(false, reason || 'Reabertura de tópico RP');
    }
    if (typeof locked === 'boolean' && thread.locked !== locked) {
      await thread.setLocked(locked, reason || 'Atualização de estado da ficha RP');
    }
    if (archive && !thread.archived) {
      await thread.setArchived(true, reason || 'Fechamento de tópico RP');
    }
  } catch (error) {
    console.error('[Corvo] Falha ao atualizar estado do tópico RP:', error.message ?? error);
  }
  return thread;
}

function isStepEditable(sheet, step) {
  if (!sheet) return false;
  if (step === 'secrets') return isSecretsEditable(sheet);
  if (sheet.status === SHEET_STATUSES.RASCUNHO) return true;
  if (sheet.status === SHEET_STATUSES.AJUSTES_SOLICITADOS) {
    return (
      !Array.isArray(sheet.unlockedSteps) ||
      sheet.unlockedSteps.length === 0 ||
      sheet.unlockedSteps.includes(step)
    );
  }
  return false;
}

function isSecretsEditable(sheet) {
  if (!sheet) return false;
  return (
    sheet.status === SHEET_STATUSES.PETICAO_PENDENTE ||
    sheet.status === SHEET_STATUSES.RASCUNHO ||
    sheet.status === SHEET_STATUSES.AJUSTES_SOLICITADOS ||
    sheet.status === SHEET_STATUSES.EM_ANALISE
  );
}

function buildWizardMessagePayload(sheet, house) {
  const evalResult = evaluateSheetCompleteness(sheet);
  const isDraftLike =
    sheet.status === SHEET_STATUSES.RASCUNHO ||
    sheet.status === SHEET_STATUSES.AJUSTES_SOLICITADOS;
  const lordAvailable = house && !house.noLord ? !hasLordOccupied(house, { excludeUserId: sheet.userId }) : false;
  const showSovereignBtn =
    !house?.noLord && isDraftLike && isStepEditable(sheet, 'sovereign') && (Boolean(sheet.wantsSovereign) || lordAvailable);

  const leaderLabel = house?.isRoyal ? 'Rei/Rainha' : 'Lorde Soberano';
  const lines = [
    `**Jogador:** <@${sheet.userId}> (\`${sheet.userId}\`)`,
    `**Casa:** ${house?.name || sheet.houseName}`,
    sheet.wantsSovereign ? `**Posto:** 👑 ${leaderLabel}` : null,
    `**Status:** ${STATUS_LABELS[sheet.status] || sheet.status}${sheet.protocol ? ` • **Protocolo:** \`${sheet.protocol}\`` : ''}`,
  ].filter(Boolean);

  if (sheet.reservationExpiresAt && isDraftLike) {
    const unix = Math.floor(new Date(sheet.reservationExpiresAt).getTime() / 1000);
    lines.push(`**Prazo de preenchimento:** <t:${unix}:F> (<t:${unix}:R>)`);
  }

  if (sheet.status === SHEET_STATUSES.AJUSTES_SOLICITADOS && sheet.staffFeedback) {
    lines.push('', `> **Ajustes solicitados:** ${sheet.staffFeedback}`);
  }

  if (isDraftLike) {
    lines.push(
      '',
      'Informe o **Nome** do personagem, classifique seus **Atributos** (1 classificação por atributo), escolha **5 Habilidades** (exceto do atributo Péssimo), selecione sua **Bênção Inicial**, registre seus **Segredos** (editáveis até a aprovação) e clique em **Enviar Ficha**.',
    );
  } else if (sheet.status === SHEET_STATUSES.EM_ANALISE) {
    lines.push(
      '',
      'Ficha concluída e aguardando avaliação neste tópico privado (`/aprovado` ou `/reprovado`). Você ainda pode editar **Nome** e **Segredos** antes da aprovação.',
    );
  } else if (sheet.status === SHEET_STATUSES.ATIVA) {
    lines.push(
      '',
      'Ficha aprovada e travada para edição. Crie agora a sua **ficha pública** no canal de **registro**. Este tópico permanece aberto apenas para consulta.',
    );
  }

  const color =
    sheet.status === SHEET_STATUSES.ATIVA
      ? 0x2e8b57
      : sheet.status === SHEET_STATUSES.REPROVADA
        ? 0xd9534f
        : evalResult.ready
          ? 0x2e8b57
          : 0xb8860b;

  const characterNameDisplay = sheet.identity?.name?.trim()
    ? sheet.identity.name.trim().slice(0, 80)
    : '_Não definido (opcional)_';

  const secretsDisplay = sheet.secrets?.trim()
    ? sheet.secrets.trim().slice(0, 1024)
    : '_Nenhum segredo informado (opcional)_';

  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(`Ficha de Registro — ${house?.name || sheet.houseName}`)
    .setDescription(lines.join('\n'))
    .addFields(
      {
        name: 'Nome do Personagem',
        value: characterNameDisplay,
      },
      {
        name: `Atributos ${evalResult.steps.attributes ? '(5/5 OK)' : '(Pendente)'}`,
        value: formatAttributesMultiline(sheet.attributes).slice(0, 1024),
      },
      {
        name: `Habilidades (${sheet.skills.length}/${REQUIRED_SKILLS_COUNT})`,
        value: formatSkillsInline(sheet.skills).slice(0, 1024),
      },
      {
        name: `Bênção Inicial ${evalResult.steps.blessing ? '(OK)' : '(Pendente)'}`,
        value: formatBlessingsInline(sheet.blessings).slice(0, 1024),
      },
      {
        name: 'Segredos',
        value: secretsDisplay,
      },
    )
    .setFooter({
      text: isDraftLike
        ? evalResult.ready
          ? 'Ficha pronta para envio — clique em Enviar Ficha.'
          : `Pendente: ${evalResult.missingSteps.map((s) => STEP_LABELS[s]).join(' • ')}`
        : `Status: ${STATUS_LABELS[sheet.status] || sheet.status}`,
    })
    .setTimestamp();

  const canEditName = isStepEditable(sheet, 'identity') || sheet.status === SHEET_STATUSES.EM_ANALISE;

  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`rp:wiz:name:${sheet.id}`)
      .setLabel('Nome')
      .setStyle(sheet.identity?.name?.trim() ? ButtonStyle.Success : ButtonStyle.Secondary)
      .setDisabled(!canEditName),
    new ButtonBuilder()
      .setCustomId(`rp:wiz:attr:${sheet.id}`)
      .setLabel('Atributos')
      .setStyle(evalResult.steps.attributes ? ButtonStyle.Success : ButtonStyle.Primary)
      .setDisabled(!isStepEditable(sheet, 'attributes')),
    new ButtonBuilder()
      .setCustomId(`rp:wiz:skills:${sheet.id}`)
      .setLabel(`Habilidades (${sheet.skills.length}/${REQUIRED_SKILLS_COUNT})`)
      .setStyle(evalResult.steps.skills ? ButtonStyle.Success : ButtonStyle.Primary)
      .setDisabled(!isStepEditable(sheet, 'skills')),
    new ButtonBuilder()
      .setCustomId(`rp:wiz:blessing:${sheet.id}`)
      .setLabel('Bênção Inicial')
      .setStyle(evalResult.steps.blessing ? ButtonStyle.Success : ButtonStyle.Primary)
      .setDisabled(!isStepEditable(sheet, 'blessing')),
    new ButtonBuilder()
      .setCustomId(`rp:wiz:secrets:${sheet.id}`)
      .setLabel('Segredos')
      .setStyle(sheet.secrets?.trim() ? ButtonStyle.Success : ButtonStyle.Secondary)
      .setDisabled(!isSecretsEditable(sheet)),
  );

  const row2Components = [];
  if (showSovereignBtn) {
    row2Components.push(
      new ButtonBuilder()
        .setCustomId(`rp:wiz:lord-toggle:${sheet.id}`)
        .setLabel(sheet.wantsSovereign ? `${leaderLabel}: Sim` : `Assumir ${leaderLabel} (Opcional)`)
        .setStyle(sheet.wantsSovereign ? ButtonStyle.Success : ButtonStyle.Secondary),
    );
  }
  row2Components.push(
    new ButtonBuilder()
      .setCustomId(`rp:wiz:submit:${sheet.id}`)
      .setLabel('Enviar Ficha')
      .setStyle(ButtonStyle.Success)
      .setDisabled(!isDraftLike || !evalResult.ready),
  );

  const row2 = new ActionRowBuilder().addComponents(...row2Components);

  return { embeds: [embed], components: [row1, row2] };
}

function buildSheetSummaryEmbed(sheet, house, { includeStoryPreview = true, includeSecrets = true } = {}) {
  const embed = new EmbedBuilder()
    .setColor(sheet.status === SHEET_STATUSES.ATIVA ? 0x2e8b57 : 0x5865f2)
    .setTitle(`Ficha — ${house?.name || sheet.houseName}`)
    .setDescription(
      [
        `**Jogador:** <@${sheet.userId}> (\`${sheet.userId}\`)`,
        sheet.identity?.name?.trim() ? `**Nome:** ${sheet.identity.name.trim()}` : null,
        `**Casa:** ${house?.name || sheet.houseName}`,
        sheet.wantsSovereign ? `**Posto:** 👑 ${house?.isRoyal ? 'Rei/Rainha' : 'Lorde Soberano'}` : null,
        `**Status:** ${STATUS_LABELS[sheet.status] || sheet.status}`,
        sheet.protocol ? `**Protocolo:** \`${sheet.protocol}\`` : null,
        sheet.threadId ? `**Tópico:** <#${sheet.threadId}>` : null,
      ]
        .filter(Boolean)
        .join('\n'),
    )
    .addFields(
      {
        name: 'Atributos',
        value: formatAttributesMultiline(sheet.attributes).slice(0, 1024),
      },
      {
        name: `Habilidades (${sheet.skills.length}/${REQUIRED_SKILLS_COUNT})`,
        value: formatSkillsInline(sheet.skills).slice(0, 1024),
      },
      {
        name: 'Bênção Inicial',
        value: formatBlessingsInline(sheet.blessings).slice(0, 1024),
      },
      ...(includeSecrets && sheet.secrets?.trim()
        ? [{ name: 'Segredos', value: sheet.secrets.trim().slice(0, 1024) }]
        : []),
    )
    .setTimestamp();

  if (includeStoryPreview && sheet.storySnapshot?.text) {
    const rawText = sheet.storySnapshot.text;
    const preview =
      rawText.length > 950
        ? `${rawText.slice(0, 950)}...\n_(${rawText.length} caracteres no total)_`
        : rawText;
    embed.addFields({ name: 'História / Registro', value: preview.slice(0, 1024) });
  }

  return embed;
}

function buildCharacterPanelPayload(sheet, house) {
  const embed = buildSheetSummaryEmbed(sheet, house, { includeStoryPreview: true });
  return { embeds: [embed], components: [] };
}

async function createPrivateSheetThread(guild, config, sheet, house) {
  if (!guild) return null;
  const parentId = config.registrationChannelId || config.vacanciesChannelId;
  if (!parentId) return null;
  const parent = await guild.channels.fetch(parentId).catch(() => null);
  if (!parent?.threads?.create) return null;

  const member =
    guild.members.cache.get(sheet.userId) ||
    (await guild.members.fetch(sheet.userId).catch(() => null));
  const rawLabel = member?.displayName || member?.user?.username || String(sheet.userId);
  const slug = String(rawLabel)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  const safeName = `ficha-${slug || String(sheet.userId).slice(0, 20)}`;

  const payload = buildWizardMessagePayload(sheet, house);
  const welcomeText = `<@${sheet.userId}> Bem-vindo ao seu tópico privado de ficha na **${house?.name || sheet.houseName}**! Use os botões abaixo para classificar seus atributos, escolher suas 5 habilidades, definir sua bênção inicial, registrar seus segredos e enviar sua ficha para aprovação.`;

  const thread = await parent.threads.create({
    name: safeName,
    type: ChannelType.PrivateThread,
    invitable: false,
    reason: `Tópico privado de ficha RP para ${sheet.userId}`,
  });

  await thread.members.add(sheet.userId).catch(() => {});
  const controlMsg = await thread.send({ content: welcomeText, ...payload });
  if (controlMsg) {
    await controlMsg.pin().catch(() => {});
  }

  const updated = await updateSheetRecord(guild.id, sheet.id, {
    threadId: thread.id,
    controlMessageId: controlMsg?.id || '',
  });
  return { thread, sheet: updated };
}

async function addApproversToThread(guild, thread, approverRoleId) {
  if (!guild || !thread || !approverRoleId) return;
  try {
    let role = guild.roles.cache.get(approverRoleId);
    if (!role) role = await guild.roles.fetch(approverRoleId).catch(() => null);
    if (!role) return;
    if (role.members.size === 0) {
      await guild.members.fetch().catch(() => {});
    }
    const members = [...role.members.values()].slice(0, 25);
    for (const member of members) {
      if (member.user?.bot) continue;
      await thread.members.add(member.id).catch(() => {});
    }
  } catch (error) {
    console.warn('[Corvo] Não foi possível adicionar aprovadores ao tópico privado:', error.message ?? error);
  }
}

async function removeApproversFromThread(guild, thread, approverRoleId) {
  if (!guild || !thread || !approverRoleId) return;
  try {
    let role = guild.roles.cache.get(approverRoleId);
    if (!role) role = await guild.roles.fetch(approverRoleId).catch(() => null);
    if (!role) return;
    const members = [...role.members.values()];
    for (const member of members) {
      if (member.user?.bot) continue;
      await thread.members.remove(member.id).catch(() => {});
    }
  } catch (error) {
    console.warn('[Corvo] Não foi possível remover aprovadores do tópico:', error.message ?? error);
  }
}

async function notifyApproversInPrivateThread(guild, config, sheet, house) {
  if (!guild || !sheet?.threadId) return;
  const thread = await resolveThread(guild, sheet.threadId);
  if (!thread) return;

  if (config.approverRoleId) {
    await addApproversToThread(guild, thread, config.approverRoleId);
  }

  const mention = config.approverRoleId ? `<@&${config.approverRoleId}>` : 'Equipe de Aprovação';
  const allowedMentions = config.approverRoleId ? { roles: [config.approverRoleId] } : { parse: [] };

  await thread
    .send({
      content: `${mention} A ficha de <@${sheet.userId}> na **${house?.name || sheet.houseName}** foi concluída e está pronta para avaliação. Use \`/aprovado\` ou \`/reprovado\` neste tópico.`,
      allowedMentions,
    })
    .catch((err) => {
      console.error('[Corvo] Falha ao marcar aprovadores no tópico privado:', err.message ?? err);
    });
}

async function getBlessingHoldersMap(guildId) {
  const sheets = await listGuildSheets(guildId, ACTIVE_STATUSES);
  const holders = {};
  for (const s of sheets) {
    for (const raw of s.blessings || []) {
      const id = normalizeBlessingId(raw);
      if (!id) continue;
      if (!holders[id]) holders[id] = [];
      holders[id].push({ userId: String(s.userId), name: String(s.identity?.name || '').trim() });
    }
  }
  return holders;
}

async function getBlessingOccupancyMap(guildId, { excludeSheetId = '' } = {}) {
  const sheets = await listGuildSheets(guildId, ACTIVE_STATUSES);
  const counts = {};
  for (const s of sheets) {
    if (excludeSheetId && String(s.id) === String(excludeSheetId)) continue;
    for (const raw of s.blessings || []) {
      const id = normalizeBlessingId(raw);
      if (id) counts[id] = (counts[id] || 0) + 1;
    }
  }
  return counts;
}

async function openPetition({ client, guild, userId, houseId, allowStaffOnly = false }) {
  const guildId = String(guild.id);
  const emptyIdentity = { name: '', age: null, region: '', religion: '', epithet: '' };

  return withKeyLock(`user:${guildId}:${userId}`, async () => {
    const existing = await getActiveSheetByUser(guildId, userId);
    if (existing) {
      throw Object.assign(
        new Error(
          `Você já possui um cadastro ativo (${STATUS_LABELS[existing.status] || existing.status}) na **${existing.houseName}**.`,
        ),
        { status: 409 },
      );
    }

    const house = await getRpHouseById(guildId, houseId);
    if (!house || !house.playable) {
      throw Object.assign(new Error('Esta casa não está disponível como Casa Jogável.'), { status: 400 });
    }
    if (house.requiresApproval && !allowStaffOnly) {
      throw Object.assign(
        new Error(`A **${house.name}** está indisponível para seleção em petições.`),
        { status: 403 },
      );
    }
    if (!hasAvailableSlot(house)) {
      throw Object.assign(new Error(`A **${house.name}** está lotada no momento.`), { status: 409 });
    }

    const slotBreakdown = getHouseSlotBreakdown(house);
    const mustBeSovereign = slotBreakdown.onlyLordSlotLeft;

    const config = await getGuildRpConfig(guildId);
    const expiresAt = new Date(Date.now() + (config.reservationTtlHours || 48) * 3600_000);
    const preId = crypto.randomUUID();

    await reserveHouseSlot({
      guildId,
      houseId: house.id,
      userId,
      sheetId: preId,
      characterName: '',
      expiresAt,
    });

    if (mustBeSovereign) {
      await setHouseMemberLordFlag({
        guildId,
        houseId: house.id,
        userId,
        isLord: true,
      }).catch(() => {});
    }

    let sheet;
    try {
      sheet = await createSheetRecord({
        id: preId,
        guildId,
        userId,
        houseId: house.id,
        houseName: house.name,
        status: SHEET_STATUSES.RASCUNHO,
        isImported: false,
        wantsSovereign: mustBeSovereign,
        reservationExpiresAt: expiresAt,
        identity: emptyIdentity,
        attributes: {},
        skills: [],
        blessings: [],
        unlockedSteps: [...WIZARD_STEPS],
      });
    } catch (error) {
      await releaseHouseSlot({
        guildId,
        houseId: house.id,
        userId,
        characterName: '',
        reason: 'rollback',
        archiveToPast: false,
      }).catch(() => {});
      throw error;
    }

    let thread = null;
    let threadError = '';
    try {
      const created = await createPrivateSheetThread(guild, config, sheet, house);
      if (created) {
        thread = created.thread;
        sheet = created.sheet;
      }
    } catch (error) {
      threadError = error?.message || 'Sem permissão para criar tópico privado no canal de registro.';
      console.error('[Corvo] Falha ao criar tópico privado de ficha:', threadError);
    }

    if (config.awaitingSheetRoleId) {
      await syncMemberRoles(guild, userId, {
        addRoleIds: [config.awaitingSheetRoleId],
      });
    }

    await refreshVacancyBoard(client, guildId).catch(() => {});
    await writeAuditLog(client, guildId, {
      actorId: userId,
      targetUserId: userId,
      sheetId: sheet.id,
      houseId: house.id,
      action: 'PETITION_OPENED',
      summary: `Vaga reservada para <@${userId}> na **${house.name}**${thread ? ` (tópico <#${thread.id}>)` : ''}.`,
    });

    return {
      sheet,
      house,
      thread,
      threadError,
      registrationChannelId: config.registrationChannelId || '',
    };
  });
}

async function saveIdentityStep({ client, guild, userId, sheetId, identityInput }) {
  const guildId = String(guild.id);
  const sheet = await getSheetById(guildId, sheetId);
  if (!sheet || sheet.userId !== userId) {
    throw Object.assign(new Error('Você só pode editar a sua própria ficha.'), { status: 403 });
  }
  if (!isStepEditable(sheet, 'identity')) {
    throw Object.assign(new Error('Esta ficha está travada e não pode mais ser editada.'), { status: 400 });
  }

  const check = validateIdentity(identityInput);
  if (!check.valid) {
    throw Object.assign(new Error(check.errors.join('\n')), { status: 400 });
  }

  const updated = await updateSheetRecord(guildId, sheet.id, {
    identity: check.data,
  });
  await refreshWizardMessage(client, guildId, updated);
  return updated;
}

async function saveSingleAttributeGrade({ client, guild, userId, sheetId, attrKey, gradeValue }) {
  const guildId = String(guild.id);
  const sheet = await getSheetById(guildId, sheetId);
  if (!sheet || sheet.userId !== userId) {
    throw Object.assign(new Error('Você só pode editar a sua própria ficha.'), { status: 403 });
  }
  if (!isStepEditable(sheet, 'attributes')) {
    throw Object.assign(new Error('Esta ficha está travada e não pode mais ser editada.'), { status: 400 });
  }
  if (!ATTRIBUTE_KEYS.includes(attrKey)) {
    throw Object.assign(new Error('Atributo inválido.'), { status: 400 });
  }
  const normalizedGrade = normalizeAttributeGrade(gradeValue);
  if (!normalizedGrade) {
    throw Object.assign(new Error('Classificação inválida.'), { status: 400 });
  }

  const nextAttrs = normalizeAttributeGrades(sheet.attributes);
  const previousGradeOnThisAttr = nextAttrs[attrKey];
  const conflictKey = ATTRIBUTE_KEYS.find((k) => k !== attrKey && nextAttrs[k] === normalizedGrade);

  nextAttrs[attrKey] = normalizedGrade;
  if (conflictKey) {
    // Troca automaticamente com o atributo anterior para evitar duplicata sem travar o jogador
    nextAttrs[conflictKey] = previousGradeOnThisAttr || '';
  }

  const weakKey = getWeakAttributeKey(nextAttrs);
  let nextSkills = sheet.skills || [];
  let removedBlockedSkills = [];
  if (weakKey) {
    removedBlockedSkills = nextSkills.filter((s) => s.attribute === weakKey);
    if (removedBlockedSkills.length > 0) {
      nextSkills = nextSkills.filter((s) => s.attribute !== weakKey);
    }
  }

  const updated = await updateSheetRecord(guildId, sheet.id, {
    attributes: nextAttrs,
    skills: nextSkills,
  });
  await refreshWizardMessage(client, guildId, updated);
  return { sheet: updated, swappedWith: conflictKey || null, removedBlockedSkills };
}

async function saveAttributesModalStep({ client, guild, userId, sheetId, attributesInput }) {
  const guildId = String(guild.id);
  const sheet = await getSheetById(guildId, sheetId);
  if (!sheet || sheet.userId !== userId) {
    throw Object.assign(new Error('Você só pode editar a sua própria ficha.'), { status: 403 });
  }
  if (!isStepEditable(sheet, 'attributes')) {
    throw Object.assign(new Error('Esta ficha está travada e não pode mais ser editada.'), { status: 400 });
  }

  const check = validateAttributeGrades(attributesInput);
  if (!check.valid) {
    throw Object.assign(new Error(check.errors.join('\n')), { status: 400 });
  }

  let nextSkills = sheet.skills || [];
  if (check.weakAttributeKey) {
    nextSkills = nextSkills.filter((s) => s.attribute !== check.weakAttributeKey);
  }

  const updated = await updateSheetRecord(guildId, sheet.id, {
    attributes: check.data,
    skills: nextSkills,
  });
  await refreshWizardMessage(client, guildId, updated);
  return updated;
}

async function saveSkillsForAttribute({ client, guild, userId, sheetId, attrKey, selectedSkillIds = [] }) {
  const guildId = String(guild.id);
  const sheet = await getSheetById(guildId, sheetId);
  if (!sheet || sheet.userId !== userId) {
    throw Object.assign(new Error('Você só pode editar a sua própria ficha.'), { status: 403 });
  }
  if (!isStepEditable(sheet, 'skills')) {
    throw Object.assign(new Error('Esta ficha está travada e não pode mais ser editada.'), { status: 400 });
  }

  const attrCheck = validateAttributeGrades(sheet.attributes);
  if (!attrCheck.valid) {
    throw Object.assign(
      new Error('Classifique primeiro todos os 5 atributos (Excelente, Ótimo, Bom, Mediano e Péssimo) antes de escolher as habilidades.'),
      { status: 400 },
    );
  }
  if (attrKey === attrCheck.weakAttributeKey) {
    const label = ATTRIBUTE_MAP.get(attrKey)?.label || attrKey;
    throw Object.assign(
      new Error(`Habilidades de **${label}** (Péssimo) ficam fora da seleção inicial.`),
      { status: 400 },
    );
  }

  const otherSkills = (sheet.skills || []).filter((s) => s.attribute !== attrKey);
  const pickedForAttr = [];
  for (const id of selectedSkillIds) {
    const spec = SKILLS_BY_ID.get(String(id));
    if (spec && spec.attribute === attrKey) {
      pickedForAttr.push({
        id: spec.id,
        name: spec.name,
        attribute: spec.attribute,
        bonus: spec.bonus,
        level: 0,
      });
    }
  }

  const combined = [...otherSkills, ...pickedForAttr];
  if (combined.length > REQUIRED_SKILLS_COUNT) {
    throw Object.assign(
      new Error(
        `Limite máximo de **${REQUIRED_SKILLS_COUNT} habilidades** excedido (você tentou ficar com ${combined.length}). Desmarque alguma habilidade em outro atributo primeiro.`,
      ),
      { status: 400 },
    );
  }

  const updated = await updateSheetRecord(guildId, sheet.id, { skills: combined });
  await refreshWizardMessage(client, guildId, updated);
  return updated;
}

async function refreshWizardMessage(client, guildId, sheet) {
  if (!client || !sheet?.threadId) return;
  const guild = client.guilds.cache.get(guildId) || (await client.guilds.fetch(guildId).catch(() => null));
  if (!guild) return;
  const thread = await resolveThread(guild, sheet.threadId);
  if (!thread) return;

  const house = await getRpHouseById(guildId, sheet.houseId);
  const payload = buildWizardMessagePayload(sheet, house);

  if (sheet.controlMessageId) {
    const msg = await thread.messages.fetch(sheet.controlMessageId).catch(() => null);
    if (msg) {
      await msg.edit(payload).catch(() => {});
      return;
    }
  }
  const sent = await thread.send(payload).catch(() => null);
  if (sent) {
    await updateSheetRecord(guildId, sheet.id, { controlMessageId: sent.id });
  }
}

async function saveBlessingStep({ client, guild, userId, sheetId, blessingId }) {
  const guildId = String(guild.id);
  return withKeyLock(`blessings:${guildId}`, async () => {
    const sheet = await getSheetById(guildId, sheetId);
    if (!sheet || sheet.userId !== userId) {
      throw Object.assign(new Error('Você só pode editar a sua própria ficha.'), { status: 403 });
    }
    if (!isStepEditable(sheet, 'blessing')) {
      throw Object.assign(new Error('Esta ficha está travada e não pode mais ser editada.'), { status: 400 });
    }

    const cleanId = normalizeBlessingId(blessingId);
    if (!blessingId || blessingId === '__clear__') {
      const updated = await updateSheetRecord(guildId, sheet.id, { blessings: [] });
      await refreshWizardMessage(client, guildId, updated);
      void refreshBlessingsBoard(client, guildId).catch(() => {});
      return updated;
    }

    const spec = getBlessingSpec(cleanId);
    if (!spec) {
      throw Object.assign(new Error('Bênção inválida.'), { status: 400 });
    }

    const [config, occupancy] = await Promise.all([
      getGuildRpConfig(guildId),
      getBlessingOccupancyMap(guildId, { excludeSheetId: sheet.id }),
    ]);

    const limit = config.blessingSlots?.[spec.id];
    const used = occupancy[spec.id] || 0;
    if (typeof limit === 'number') {
      if (limit === 0) {
        throw Object.assign(new Error(`A bênção **${spec.label}** está fechada no momento (0 vagas).`), { status: 409 });
      }
      if (used >= limit) {
        throw Object.assign(
          new Error(`A bênção **${spec.label}** já atingiu o limite de vagas (${used}/${limit}).`),
          { status: 409 },
        );
      }
    }

    const updated = await updateSheetRecord(guildId, sheet.id, { blessings: [spec.id] });
    await refreshWizardMessage(client, guildId, updated);
    void refreshBlessingsBoard(client, guildId).catch(() => {});
    return updated;
  });
}

function isNameEditable(sheet) {
  if (!sheet) return false;
  return isStepEditable(sheet, 'identity') || sheet.status === SHEET_STATUSES.EM_ANALISE;
}

async function saveNameStep({ client, guild, userId, sheetId, characterName }) {
  const guildId = String(guild.id);
  const sheet = await getSheetById(guildId, sheetId);
  if (!sheet || sheet.userId !== userId) {
    throw Object.assign(new Error('Você só pode editar o nome da sua própria ficha.'), { status: 403 });
  }
  if (!isNameEditable(sheet)) {
    throw Object.assign(
      new Error('O nome do personagem não pode mais ser alterado após a aprovação da ficha.'),
      { status: 400 },
    );
  }

  const cleanName = String(characterName || '').trim().slice(0, 80);
  const updated = await updateSheetRecord(guildId, sheet.id, {
    identity: { ...sheet.identity, name: cleanName },
  });
  await updateHouseMemberName({
    guildId,
    houseId: updated.houseId,
    userId: updated.userId,
    characterName: cleanName,
  }).catch(() => {});
  await refreshWizardMessage(client, guildId, updated);
  if (updated.status === SHEET_STATUSES.ATIVA) {
    await refreshVacancyBoard(client, guildId).catch(() => {});
  }
  return updated;
}

async function saveSecretsStep({ client, guild, userId, sheetId, secretsText }) {
  const guildId = String(guild.id);
  const sheet = await getSheetById(guildId, sheetId);
  if (!sheet || sheet.userId !== userId) {
    throw Object.assign(new Error('Você só pode editar os segredos da sua própria ficha.'), { status: 403 });
  }
  if (!isSecretsEditable(sheet)) {
    throw Object.assign(
      new Error('Os segredos não podem mais ser alterados após a aprovação ou encerramento da ficha.'),
      { status: 400 },
    );
  }

  const cleanSecrets = String(secretsText || '').trim().slice(0, 2000);
  const updated = await updateSheetRecord(guildId, sheet.id, { secrets: cleanSecrets });
  await refreshWizardMessage(client, guildId, updated);
  return updated;
}

async function toggleSovereignChoice({ client, guild, userId, sheetId }) {
  const guildId = String(guild.id);
  const sheet = await getSheetById(guildId, sheetId);
  if (!sheet || sheet.userId !== userId) {
    throw Object.assign(new Error('Você só pode editar a sua própria ficha.'), { status: 403 });
  }
  if (!isStepEditable(sheet, 'sovereign')) {
    throw Object.assign(new Error('Esta ficha está travada e não pode mais ser editada.'), { status: 400 });
  }

  const nextVal = !Boolean(sheet.wantsSovereign);
  const house = await getRpHouseById(guildId, sheet.houseId);
  if (nextVal && house?.noLord) {
    throw Object.assign(
      new Error(`A **${house.name}** está configurada como **Sem Lorde** e não possui posto de Lorde/Lady Soberano(a).`),
      { status: 400 },
    );
  }
  if (!nextVal) {
    const breakdown = getHouseSlotBreakdown(house, { excludeUserId: userId });
    if (breakdown.memberFull) {
      throw Object.assign(
        new Error(
          `As ${breakdown.memberMax} vagas de membro comum em **${sheet.houseName}** já estão ocupadas; a vaga restante é exclusiva para **Lorde/Lady Soberano(a)**.`,
        ),
        { status: 409 },
      );
    }
  }
  await setHouseMemberLordFlag({
    guildId,
    houseId: sheet.houseId,
    userId,
    isLord: nextVal,
  });

  const updated = await updateSheetRecord(guildId, sheet.id, { wantsSovereign: nextVal });
  await refreshWizardMessage(client, guildId, updated);
  await refreshVacancyBoard(client, guildId).catch(() => {});
  return updated;
}

function stripOocLines(content) {
  return String(content || '')
    .split('\n')
    .filter((line) => {
      const trimmed = line.trim();
      if (!trimmed) return true;
      return !trimmed.startsWith('//') && !trimmed.startsWith('((');
    })
    .join('\n')
    .trim();
}

async function captureThreadMessagesQuietly(guild, sheet) {
  const thread = await resolveThread(guild, sheet.threadId);
  if (!thread) return null;

  const collected = [];
  let beforeId;
  for (let page = 0; page < 3; page += 1) {
    const batch = await thread.messages
      .fetch({ limit: 100, ...(beforeId ? { before: beforeId } : {}) })
      .catch(() => null);
    if (!batch || batch.size === 0) break;
    for (const msg of batch.values()) {
      if (msg.author?.id === sheet.userId && !msg.author.bot && msg.content) {
        collected.push(msg);
      }
    }
    beforeId = batch.last()?.id;
    if (batch.size < 100) break;
  }

  collected.sort((a, b) => a.createdTimestamp - b.createdTimestamp);
  const parts = [];
  const messageIds = [];
  for (const msg of collected) {
    const clean = stripOocLines(msg.content);
    if (clean) {
      parts.push(clean);
      messageIds.push(msg.id);
    }
  }
  const text = parts.join('\n\n').trim().slice(0, 16000);
  if (!text) return null;
  return {
    text,
    messageIds,
    charCount: text.length,
    capturedAt: new Date(),
  };
}

async function submitSheetForReview({ client, guild, userId, sheetId }) {
  const guildId = String(guild.id);
  const sheet = await getSheetById(guildId, sheetId);
  if (!sheet || sheet.userId !== userId) {
    throw Object.assign(new Error('Você só pode enviar a sua própria ficha.'), { status: 403 });
  }
  if (
    sheet.status !== SHEET_STATUSES.RASCUNHO &&
    sheet.status !== SHEET_STATUSES.AJUSTES_SOLICITADOS
  ) {
    throw Object.assign(new Error('Esta ficha não está disponível para envio.'), { status: 400 });
  }

  const evalResult = evaluateSheetCompleteness(sheet);
  if (!evalResult.ready) {
    throw Object.assign(new Error(`Ficha incompleta:\n• ${evalResult.errors.join('\n• ')}`), { status: 400 });
  }

  const [config, house, capturedStory] = await Promise.all([
    getGuildRpConfig(guildId),
    getRpHouseById(guildId, sheet.houseId),
    captureThreadMessagesQuietly(guild, sheet),
  ]);

  if (!sheet.wantsSovereign && house) {
    const breakdown = getHouseSlotBreakdown(house, { excludeUserId: userId });
    if (breakdown.onlyLordSlotLeft) {
      throw Object.assign(
        new Error(
          `As ${breakdown.memberMax} vagas de membro comum em **${house.name}** já estão ocupadas. Marque **Lorde Soberano** para ocupar a vaga restante.`,
        ),
        { status: 409 },
      );
    }
  }

  const protocol = sheet.protocol || generateProtocol();
  const patch = {
    protocol,
    status: SHEET_STATUSES.EM_ANALISE,
    unlockedSteps: [],
    staffFeedback: '',
  };
  if (capturedStory) {
    patch.storySnapshot = capturedStory;
  }

  const updated = await updateSheetRecord(guildId, sheet.id, patch);
  await refreshWizardMessage(client, guildId, updated);

  await notifyApproversInPrivateThread(guild, config, updated, house);

  await writeAuditLog(client, guildId, {
    actorId: userId,
    targetUserId: userId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'SHEET_SUBMITTED',
    summary: `Ficha de <@${userId}> na **${updated.houseName}** (\`${protocol}\`) enviada para avaliação.`,
  });

  return updated;
}

function getLeaderTitleForHouse(house) {
  return house?.isRoyal ? 'Rei/Rainha' : 'Soberano/Soberana';
}

function getSovereignRoleId(config, house = null) {
  return config?.titleRoles?.[getLeaderTitleForHouse(house)] || '';
}

function getAllLeaderRoleIds(config) {
  return [config?.titleRoles?.['Soberano/Soberana'], config?.titleRoles?.['Rei/Rainha']].filter(Boolean);
}

async function approveSheet({
  client,
  guild,
  actorId,
  sheetId,
  lockThread = true,
  announceInThread = lockThread,
}) {
  const guildId = String(guild.id);
  const sheet = await getSheetById(guildId, sheetId);
  if (!sheet) throw Object.assign(new Error('Ficha não encontrada.'), { status: 404 });

  if (sheet.status === SHEET_STATUSES.ATIVA) {
    throw Object.assign(new Error('Esta ficha já foi aprovada.'), { status: 400 });
  }
  if (
    sheet.status !== SHEET_STATUSES.EM_ANALISE &&
    sheet.status !== SHEET_STATUSES.RASCUNHO &&
    sheet.status !== SHEET_STATUSES.AJUSTES_SOLICITADOS
  ) {
    throw Object.assign(new Error(`Esta ficha não pode ser aprovada no status atual (${STATUS_LABELS[sheet.status] || sheet.status}).`), { status: 400 });
  }

  const [config, existingHouse] = await Promise.all([
    getGuildRpConfig(guildId),
    getRpHouseById(guildId, sheet.houseId),
  ]);

  const effectiveWantsSovereign = existingHouse?.noLord ? false : Boolean(sheet.wantsSovereign);
  const leaderTitle = getLeaderTitleForHouse(existingHouse);
  const nextTitle =
    effectiveWantsSovereign && !sheet.classification?.title
      ? leaderTitle
      : sheet.classification?.title || '';

  const house = await confirmHouseMember({
    guildId,
    houseId: sheet.houseId,
    userId: sheet.userId,
    sheetId: sheet.id,
    characterName: sheet.identity.name,
    title: nextTitle,
    isLord: effectiveWantsSovereign,
  });

  const protocol = sheet.protocol || generateProtocol();
  const approvePatch = {
    protocol,
    status: SHEET_STATUSES.ATIVA,
    wantsSovereign: effectiveWantsSovereign,
    reservationExpiresAt: null,
    ttlWarnedAt: null,
    unlockedSteps: [],
    staffFeedback: '',
    reviewedBy: actorId,
    reviewedAt: new Date(),
  };
  if (nextTitle && nextTitle !== sheet.classification?.title) {
    approvePatch.classification = { ...sheet.classification, title: nextTitle };
  }
  const updated = await updateSheetRecord(guildId, sheet.id, approvePatch);

  const houseRoleId = house?.roleId || existingHouse?.roleId || '';
  const sovereignRoleId = updated.wantsSovereign ? getSovereignRoleId(config, existingHouse) : '';
  const roleSync = await syncMemberRoles(guild, updated.userId, {
    removeRoleIds: [config.awaitingSheetRoleId],
    addRoleIds: [houseRoleId, sovereignRoleId, config.activeCharacterRoleId],
  });

  await refreshWizardMessage(client, guildId, updated);
  if (announceInThread && updated.threadId) {
    try {
      const thread = await guild.channels.fetch(updated.threadId).catch(() => null);
      if (thread?.isThread?.()) {
        const regMention = config.registrationChannelId ? `<#${config.registrationChannelId}>` : 'o canal de **registro**';
        await thread.send({
          content: `<@${updated.userId}> sua ficha na **${(house || existingHouse)?.name || updated.houseName}** foi **aprovada** por <@${actorId}>! Agora crie a sua **ficha pública** em ${regMention}.`,
        });
      }
    } catch (err) {
      console.warn('[Corvo] Falha ao anunciar aprovação no tópico privado:', err.message);
    }
  }
  if (lockThread && updated.threadId) {
    await setThreadLockState(guild, updated.threadId, true, false, 'Ficha aprovada — tópico travado para edição');
  }
  if (updated.threadId) {
    const approvedThread = await resolveThread(guild, updated.threadId);
    const approverCfg = await getGuildRpConfig(guildId);
    if (approvedThread && approverCfg.approverRoleId) {
      await removeApproversFromThread(guild, approvedThread, approverCfg.approverRoleId);
    }
  }

  await refreshVacancyBoard(client, guildId).catch(() => {});
  if (updated.wantsSovereign && updated.houseId) {
    void grantHouseThreadAccessQuietly(client, guild, updated.houseId, updated.userId, { announce: true });
  }
  await writeAuditLog(client, guildId, {
    actorId,
    targetUserId: updated.userId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'SHEET_APPROVED',
    summary: `Ficha de <@${updated.userId}> (${updated.houseName} • \`${protocol}\`) aprovada por <@${actorId}>.`,
  });

  return {
    sheet: updated,
    house: house || existingHouse,
    houseRoleId,
    sovereignRoleId,
    roleSync,
  };
}

async function rejectSheet({ client, guild, actorId, sheetId, reason = '', closeThread = true }) {
  const guildId = String(guild.id);
  const sheet = await getSheetById(guildId, sheetId);
  if (!sheet) throw Object.assign(new Error('Ficha não encontrada.'), { status: 404 });

  if (
    sheet.status === SHEET_STATUSES.REPROVADA ||
    sheet.status === SHEET_STATUSES.ARQUIVADA ||
    sheet.status === SHEET_STATUSES.EXPIRADA
  ) {
    throw Object.assign(new Error('Esta ficha já foi encerrada/reprovada.'), { status: 400 });
  }

  const cleanReason = String(reason || '').trim() || 'Ficha reprovada pela equipe de avaliação.';
  const [config, house] = await Promise.all([
    getGuildRpConfig(guildId),
    getRpHouseById(guildId, sheet.houseId),
  ]);

  const updated = await updateSheetRecord(guildId, sheet.id, {
    status: SHEET_STATUSES.REPROVADA,
    staffFeedback: cleanReason.slice(0, 1500),
    reviewedBy: actorId,
    reviewedAt: new Date(),
    archiveReason: 'reprovada',
    archivedAt: new Date(),
    unlockedSteps: [],
  });

  await releaseHouseSlot({
    guildId,
    houseId: updated.houseId,
    userId: updated.userId,
    characterName: updated.identity?.name || '',
    reason: 'reprovada',
    archiveToPast: true,
  });

  await syncMemberRoles(guild, updated.userId, {
    removeRoleIds: [
      config.awaitingSheetRoleId,
      config.activeCharacterRoleId,
      house?.roleId,
      ...(sheet.wantsSovereign ? getAllLeaderRoleIds(config) : []),
    ],
  });

  await refreshWizardMessage(client, guildId, updated);
  if (closeThread && updated.threadId) {
    await setThreadLockState(guild, updated.threadId, true, true, 'Ficha reprovada — tópico fechado');
  }

  await refreshVacancyBoard(client, guildId).catch(() => {});
  void refreshBlessingsBoard(client, guildId).catch(() => {});
  await writeAuditLog(client, guildId, {
    actorId,
    targetUserId: updated.userId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'SHEET_REJECTED',
    summary: `Ficha de <@${updated.userId}> na **${updated.houseName}** reprovada: ${cleanReason.slice(0, 300)}`,
  });

  return { sheet: updated, house, reason: cleanReason };
}

async function lockApprovedThread(guild, threadId) {
  if (!guild || !threadId) return null;
  return setThreadLockState(guild, threadId, true, false, 'Ficha aprovada — tópico aberto apenas para leitura');
}

async function closeRejectedThread(guild, threadId) {
  if (!guild || !threadId) return null;
  return setThreadLockState(guild, threadId, true, true, 'Ficha reprovada — tópico fechado');
}

async function resetPlayerSheet({ client, guild, actorId, targetUserId, archiveToPast = true }) {
  const guildId = String(guild.id);
  const sheet = await getActiveSheetByUser(guildId, targetUserId);
  if (!sheet) {
    throw Object.assign(new Error('Este jogador não possui petição ou ficha ativa.'), { status: 404 });
  }

  const [config, house] = await Promise.all([
    getGuildRpConfig(guildId),
    getRpHouseById(guildId, sheet.houseId),
  ]);

  const updated = await updateSheetRecord(guildId, sheet.id, {
    status: SHEET_STATUSES.ARQUIVADA,
    archiveReason: 'reset_admin',
    archivedAt: new Date(),
    unlockedSteps: [],
    pendingRevision: null,
  });

  await releaseHouseSlot({
    guildId,
    houseId: updated.houseId,
    userId: targetUserId,
    characterName: updated.identity?.name || '',
    reason: 'resetado',
    archiveToPast,
  });

  await syncMemberRoles(guild, targetUserId, {
    removeRoleIds: [
      config.awaitingSheetRoleId,
      config.activeCharacterRoleId,
      house?.roleId,
      ...(sheet.wantsSovereign ? getAllLeaderRoleIds(config) : []),
    ],
  });

  if (updated.threadId) {
    const thread = await resolveThread(guild, updated.threadId);
    if (thread) {
      await thread.send(`Ficha resetada administrativamente por <@${actorId}>.`).catch(() => {});
    }
    await setThreadLockState(guild, updated.threadId, true, true, 'Reset administrativo de ficha');
  }

  await refreshVacancyBoard(client, guildId).catch(() => {});
  void refreshBlessingsBoard(client, guildId).catch(() => {});
  await writeAuditLog(client, guildId, {
    actorId,
    targetUserId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'ADMIN_RESET',
    summary: `Cadastro de <@${targetUserId}> na **${updated.houseName}** resetado.`,
  });

  return updated;
}

async function resetAllGuildSheets({ client, guild, actorId }) {
  const guildId = String(guild.id);
  return withKeyLock(`reset-all:${guildId}`, async () => {
    const [config, houses, activeSheets] = await Promise.all([
      getGuildRpConfig(guildId),
      listRpHouses(guildId),
      listGuildSheets(guildId, ACTIVE_STATUSES),
    ]);

    const houseById = new Map(houses.map((h) => [String(h.id), h]));
    const leaderRoleIds = getAllLeaderRoleIds(config);
    const archivedAt = new Date();

    let resetCount = 0;
    let threadsClosed = 0;
    let rolesSynced = 0;

    for (const sheet of activeSheets) {
      await updateSheetRecord(guildId, sheet.id, {
        status: SHEET_STATUSES.ARQUIVADA,
        archiveReason: 'reset_global',
        archivedAt,
        unlockedSteps: [],
        pendingRevision: null,
        reservationExpiresAt: null,
        ttlWarnedAt: null,
      });
      resetCount += 1;

      const house = houseById.get(String(sheet.houseId));
      const roleRes = await syncMemberRoles(guild, sheet.userId, {
        removeRoleIds: [
          config.awaitingSheetRoleId,
          config.activeCharacterRoleId,
          house?.roleId,
          ...(sheet.wantsSovereign ? leaderRoleIds : []),
        ],
      }).catch(() => ({ ok: false }));
      if (roleRes?.ok) rolesSynced += 1;

      if (sheet.threadId) {
        const thread = await resolveThread(guild, sheet.threadId);
        if (thread) {
          await thread
            .send(`Todas as fichas foram resetadas globalmente por <@${actorId}>.`)
            .catch(() => {});
        }
        const closed = await setThreadLockState(
          guild,
          sheet.threadId,
          true,
          true,
          'Reset global de fichas',
        ).catch(() => false);
        if (closed) threadsClosed += 1;
      }
    }

    const reconciledHouses = await reconcileHouseCounters(guildId, []);
    await refreshVacancyBoard(client, guildId).catch(() => {});
    void refreshBlessingsBoard(client, guildId).catch(() => {});
    await writeAuditLog(client, guildId, {
      actorId,
      action: 'GLOBAL_RESET_SHEETS',
      summary: `Reset global de fichas executado por <@${actorId}>: ${resetCount} ficha(s) arquivada(s), ${threadsClosed} tópico(s) encerrado(s) e ${reconciledHouses} casas reconciliadas.`,
    });

    return {
      resetCount,
      threadsClosed,
      rolesSynced,
      reconciledHouses,
    };
  });
}

async function closePlayerSheet({ client, guild, actorId, targetUserId, reason }) {
  const guildId = String(guild.id);
  const validReason = reason === 'morte' || reason === 'aposentadoria' ? reason : 'aposentadoria';
  const sheet = await getActiveSheetByUser(guildId, targetUserId);
  if (!sheet) {
    throw Object.assign(new Error('Este jogador não possui personagem ativo.'), { status: 404 });
  }

  const [config, house] = await Promise.all([
    getGuildRpConfig(guildId),
    getRpHouseById(guildId, sheet.houseId),
  ]);

  const updated = await updateSheetRecord(guildId, sheet.id, {
    status: SHEET_STATUSES.ARQUIVADA,
    archiveReason: validReason,
    archivedAt: new Date(),
    unlockedSteps: [],
    pendingRevision: null,
  });

  await releaseHouseSlot({
    guildId,
    houseId: updated.houseId,
    userId: targetUserId,
    characterName: updated.identity?.name || '',
    reason: validReason,
    archiveToPast: true,
  });

  await syncMemberRoles(guild, targetUserId, {
    removeRoleIds: [
      config.awaitingSheetRoleId,
      config.activeCharacterRoleId,
      house?.roleId,
      ...(sheet.wantsSovereign ? getAllLeaderRoleIds(config) : []),
    ],
  });

  if (updated.threadId) {
    const thread = await resolveThread(guild, updated.threadId);
    if (thread) {
      await thread
        .send(`Cadastro de <@${targetUserId}> arquivado (${validReason}) por <@${actorId}>. A vaga na **${updated.houseName}** foi liberada.`)
        .catch(() => {});
    }
    await setThreadLockState(guild, updated.threadId, true, true, `Encerramento de personagem (${validReason})`);
  }

  await refreshVacancyBoard(client, guildId).catch(() => {});
  void refreshBlessingsBoard(client, guildId).catch(() => {});
  await writeAuditLog(client, guildId, {
    actorId,
    targetUserId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: validReason === 'morte' ? 'CHARACTER_DEATH' : 'CHARACTER_RETIRED',
    summary: `Cadastro de <@${targetUserId}> arquivado (${validReason}).`,
  });

  return updated;
}

async function expireSheetByTtl({ client, guild, sheet }) {
  const guildId = String(guild.id);
  const config = await getGuildRpConfig(guildId);

  const updated = await updateSheetRecord(guildId, sheet.id, {
    status: SHEET_STATUSES.EXPIRADA,
    archiveReason: 'ttl_expirado',
    archivedAt: new Date(),
    unlockedSteps: [],
  });

  await releaseHouseSlot({
    guildId,
    houseId: updated.houseId,
    userId: updated.userId,
    characterName: updated.identity?.name || '',
    reason: 'expirada',
    archiveToPast: true,
  });

  await syncMemberRoles(guild, updated.userId, {
    removeRoleIds: [config.awaitingSheetRoleId],
  });

  if (updated.threadId) {
    const thread = await resolveThread(guild, updated.threadId);
    if (thread) {
      await thread
        .send(`<@${updated.userId}> O prazo para entrega da ficha expirou. A vaga na **${updated.houseName}** foi liberada automaticamente.`)
        .catch(() => {});
    }
    await setThreadLockState(guild, updated.threadId, true, true, 'Prazo de ficha expirado (TTL)');
  }

  await refreshVacancyBoard(client, guildId).catch(() => {});
  void refreshBlessingsBoard(client, guildId).catch(() => {});
  await writeAuditLog(client, guildId, {
    actorId: 'system',
    targetUserId: updated.userId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'TTL_EXPIRED',
    summary: `Reserva de <@${updated.userId}> na **${updated.houseName}** expirou por TTL.`,
  });

  return updated;
}

async function repairGuildRpSystem(client, guild) {
  const guildId = String(guild.id);
  const warnings = inspectBotPermissions(guild);
  const config = await getGuildRpConfig(guildId);
  let activeSheets = await listGuildSheets(guildId, ACTIVE_STATUSES);

  let removedDeparted = 0;
  if (config.removeSlotOnLeave) {
    const remaining = [];
    for (const sheet of activeSheets) {
      let departed = false;
      try {
        await guild.members.fetch(sheet.userId);
      } catch (err) {
        if (Number(err?.code) === 10007) {
          departed = true;
        }
      }
      if (departed) {
        await handleGuildMemberLeave(client, { guild, id: sheet.userId });
        removedDeparted += 1;
      } else {
        remaining.push(sheet);
      }
    }
    activeSheets = remaining;
    if (removedDeparted > 0) {
      warnings.push(`${removedDeparted} vaga(s) liberada(s) de membros que saíram do servidor.`);
    }
  }

  const reconciledHouses = await reconcileHouseCounters(guildId, activeSheets);
  const boardResult = await refreshVacancyBoard(client, guildId);
  if (!boardResult.updated && boardResult.reason) {
    warnings.push(boardResult.reason);
  }
  if (config.blessingsBoardChannelId) {
    const blessingsBoardResult = await refreshBlessingsBoard(client, guildId);
    if (!blessingsBoardResult.updated && blessingsBoardResult.reason) {
      warnings.push(blessingsBoardResult.reason);
    }
  }

  let syncedRoles = 0;
  let recreatedThreads = 0;

  for (const sheet of activeSheets) {
    const house = await getRpHouseById(guildId, sheet.houseId);
    if (sheet.status === SHEET_STATUSES.ATIVA || sheet.status === SHEET_STATUSES.EM_REVISAO) {
      await syncMemberRoles(guild, sheet.userId, {
        removeRoleIds: [config.awaitingSheetRoleId],
        addRoleIds: [
          house?.roleId,
          sheet.wantsSovereign ? getSovereignRoleId(config, house) : '',
          config.activeCharacterRoleId,
        ],
      });
      syncedRoles += 1;
    } else if (
      sheet.status === SHEET_STATUSES.RASCUNHO ||
      sheet.status === SHEET_STATUSES.EM_ANALISE ||
      sheet.status === SHEET_STATUSES.AJUSTES_SOLICITADOS
    ) {
      if (config.awaitingSheetRoleId) {
        await syncMemberRoles(guild, sheet.userId, {
          addRoleIds: [config.awaitingSheetRoleId],
        });
        syncedRoles += 1;
      }

      const existingThread = await resolveThread(guild, sheet.threadId);
      if (!existingThread) {
        const recreated = await createPrivateSheetThread(guild, config, sheet, house).catch(() => null);
        if (recreated) {
          recreatedThreads += 1;
        }
      }
    }
  }

  await writeAuditLog(client, guildId, {
    actorId: 'system',
    action: 'SYSTEM_REPAIR',
    summary: `Auto-reparo concluído: ${reconciledHouses} casas reconciliadas, ${syncedRoles} perfis de cargos ressincronizados, ${recreatedThreads} tópicos órfãos recriados.`,
  });

  return {
    reconciledHouses,
    syncedRoles,
    recreatedThreads,
    boardPages: boardResult.pages || 0,
    warnings,
  };
}

function resolveRoleMappedTitle(member, titleRoles = {}) {
  if (!member?.roles?.cache) return null;
  let best = null;
  for (const [title, roleId] of Object.entries(titleRoles)) {
    if (!member.roles.cache.has(roleId)) continue;
    const spec = getTitleSpec(title);
    if (spec && (!best || spec.pointCap > best.pointCap)) best = spec;
  }
  return best;
}

async function syncTitleFromRoles(client, member) {
  const guild = member?.guild;
  if (!guild || !member?.id) return null;
  const config = await getGuildRpConfig(guild.id);
  const spec = resolveRoleMappedTitle(member, config.titleRoles);
  if (!spec) return null;
  const sheet = await getActiveSheetByUser(guild.id, member.id);
  if (!sheet || sheet.classification?.title === spec.id) return null;

  const updated = await updateSheetRecord(guild.id, sheet.id, {
    classification: { ...sheet.classification, title: spec.id },
  });

  if (updated.status === SHEET_STATUSES.ATIVA) {
    await confirmHouseMember({
      guildId: guild.id,
      houseId: updated.houseId,
      userId: updated.userId,
      sheetId: updated.id,
      characterName: updated.identity.name,
      title: spec.id,
    });
    await refreshVacancyBoard(client, guild.id).catch(() => {});
  } else {
    await refreshWizardMessage(client, guild.id, updated);
  }
  return updated;
}

async function handleGuildMemberLeave(client, member) {
  const guild = member?.guild;
  const userId = String(member?.id || member?.user?.id || '');
  if (!guild || !userId) return { released: false };

  const config = await getGuildRpConfig(guild.id);
  if (!config.removeSlotOnLeave) {
    return { released: false, skippedByConfig: true };
  }

  return withKeyLock(`user:${guild.id}:${userId}`, async () => {
    const releasedHouseIds = new Set();
    let releasedSheet = null;

    const sheet = await getActiveSheetByUser(guild.id, userId);
    if (sheet) {
      const wasApproved =
        sheet.status === SHEET_STATUSES.ATIVA || sheet.status === SHEET_STATUSES.EM_REVISAO;
      await updateSheetRecord(guild.id, sheet.id, {
        status: wasApproved ? SHEET_STATUSES.ARQUIVADA : SHEET_STATUSES.EXPIRADA,
        archiveReason: 'saida_servidor',
        archivedAt: new Date(),
        unlockedSteps: [],
        pendingRevision: null,
        reservationExpiresAt: null,
        ttlWarnedAt: null,
      });

      if (sheet.houseId) {
        await releaseHouseSlot({
          guildId: guild.id,
          houseId: sheet.houseId,
          userId,
          characterName: sheet.identity?.name || '',
          reason: 'saiu do servidor',
          archiveToPast: true,
        });
        releasedHouseIds.add(String(sheet.houseId));
      }

      if (sheet.threadId) {
        const thread = await resolveThread(guild, sheet.threadId);
        if (thread) {
          await thread
            .send(`Jogador <@${userId}> saiu do servidor. A vaga em **${sheet.houseName}** foi liberada automaticamente.`)
            .catch(() => {});
        }
        await setThreadLockState(guild, sheet.threadId, true, true, 'Jogador saiu do servidor');
      }

      releasedSheet = sheet;
    }

    // Defensive sweep: remove any remaining slot reference for this user across all houses
    const allHouses = await listRpHouses(guild.id);
    for (const house of allHouses) {
      if (releasedHouseIds.has(String(house.id))) continue;
      const inHouse =
        (house.activeMembers || []).some((m) => String(m.userId) === userId) ||
        (house.pendingMembers || []).some((m) => String(m.userId) === userId);
      if (inHouse) {
        await releaseHouseSlot({
          guildId: guild.id,
          houseId: house.id,
          userId,
          characterName: '',
          reason: 'saiu do servidor',
          archiveToPast: true,
        });
        releasedHouseIds.add(String(house.id));
      }
    }

    if (!releasedSheet && releasedHouseIds.size === 0) {
      return { released: false };
    }

    await refreshVacancyBoard(client, guild.id).catch(() => {});
    void refreshBlessingsBoard(client, guild.id).catch(() => {});
    void refreshHouseBoardsByIdsQuietly(client, guild.id, [...releasedHouseIds]);

    await writeAuditLog(client, guild.id, {
      actorId: 'system',
      targetUserId: userId,
      sheetId: releasedSheet?.id || '',
      houseId: releasedSheet?.houseId || [...releasedHouseIds][0] || '',
      action: 'MEMBER_LEFT_SLOT_RELEASED',
      summary: `<@${userId}> saiu do servidor e teve sua vaga removida automaticamente${releasedSheet?.houseName ? ` (**${releasedSheet.houseName}**)` : ''}.`,
    });

    return { released: true, sheetId: releasedSheet?.id || '', releasedHouseIds: [...releasedHouseIds] };
  });
}

const PENDING_CREATION_STATUSES = [
  SHEET_STATUSES.PETICAO_PENDENTE,
  SHEET_STATUSES.RASCUNHO,
  SHEET_STATUSES.AJUSTES_SOLICITADOS,
];

const ANALYSIS_MANAGEMENT_STATUSES = [
  ...PENDING_CREATION_STATUSES,
  SHEET_STATUSES.EM_ANALISE,
  SHEET_STATUSES.EM_REVISAO,
];

async function resolveDiscordProfile(client, guild, userId) {
  const id = String(userId || '');
  if (!id) return { displayName: 'Desconhecido', username: '', avatarUrl: '' };

  const member =
    guild?.members?.cache?.get(id) ||
    (guild ? await guild.members.fetch(id).catch(() => null) : null);
  if (member) {
    return {
      displayName: member.displayName || member.user?.globalName || member.user?.username || id,
      username: member.user?.username || '',
      avatarUrl: member.displayAvatarURL({ size: 64, extension: 'png' }),
    };
  }

  const user =
    client?.users?.cache?.get(id) ||
    (client ? await client.users.fetch(id).catch(() => null) : null);
  if (user) {
    return {
      displayName: user.globalName || user.username || id,
      username: user.username || '',
      avatarUrl: user.displayAvatarURL({ size: 64, extension: 'png' }),
    };
  }

  return { displayName: `Usuário ${id}`, username: '', avatarUrl: '' };
}

async function listPlayersInAnalysis(client, guild) {
  const guildId = String(guild.id);
  const now = Date.now();
  const sheets = await listGuildSheets(guildId, ANALYSIS_MANAGEMENT_STATUSES);

  const players = await Promise.all(
    sheets.map(async (sheet) => {
      const profile = await resolveDiscordProfile(client, guild, sheet.userId);
      const createdMs = sheet.createdAt ? new Date(sheet.createdAt).getTime() : now;
      const pendingSinceMs = Math.max(0, now - (Number.isFinite(createdMs) ? createdMs : now));
      const isPendingCreation = PENDING_CREATION_STATUSES.includes(sheet.status);
      const evalResult = evaluateSheetCompleteness(sheet);

      return {
        userId: sheet.userId,
        displayName: profile.displayName,
        username: profile.username,
        avatarUrl: profile.avatarUrl,
        sheetId: sheet.id,
        protocol: sheet.protocol || '',
        characterName: sheet.identity?.name || '',
        houseId: sheet.houseId,
        houseName: sheet.houseName || 'Sem casa',
        status: sheet.status,
        statusLabel: STATUS_LABELS[sheet.status] || sheet.status,
        stage: isPendingCreation ? 'pending_creation' : 'awaiting_approval',
        threadId: sheet.threadId || '',
        hasThread: Boolean(sheet.threadId),
        threadUrl: sheet.threadId
          ? `https://discord.com/channels/${guildId}/${sheet.threadId}`
          : '',
        createdAt: sheet.createdAt ? new Date(sheet.createdAt).toISOString() : new Date(now).toISOString(),
        updatedAt: sheet.updatedAt ? new Date(sheet.updatedAt).toISOString() : new Date(now).toISOString(),
        pendingSinceMs,
        over24h: isPendingCreation && pendingSinceMs >= 24 * 3600_000,
        dmWarnedAt: sheet.ttlWarnedAt ? new Date(sheet.ttlWarnedAt).toISOString() : null,
        reservationExpiresAt: sheet.reservationExpiresAt
          ? new Date(sheet.reservationExpiresAt).toISOString()
          : null,
        progress: {
          attributes: evalResult.steps.attributes,
          skillsCount: sheet.skills.length,
          skillsRequired: REQUIRED_SKILLS_COUNT,
          ready: evalResult.ready,
        },
      };
    }),
  );

  players.sort((a, b) => b.pendingSinceMs - a.pendingSinceMs);

  const summary = {
    total: players.length,
    pendingCreation: players.filter((p) => p.stage === 'pending_creation').length,
    awaitingApproval: players.filter((p) => p.stage === 'awaiting_approval').length,
    over24h: players.filter((p) => p.over24h).length,
    dmSent: players.filter((p) => Boolean(p.dmWarnedAt)).length,
  };

  return {
    guildId,
    guildName: guild.name || '',
    serverNow: new Date(now).toISOString(),
    summary,
    players,
  };
}

async function adminUnlockSheet({ client, guild, actorId, targetUserId, step = 'all' }) {
  const guildId = String(guild.id);
  const sheet = await getActiveSheetByUser(guildId, targetUserId);
  if (!sheet) {
    throw Object.assign(new Error('Este jogador não possui ficha ativa para desbloquear.'), { status: 404 });
  }

  const validSteps = ['identity', 'attributes', 'skills', 'blessing', 'secrets', 'sovereign'];
  const unlockedSteps =
    step === 'all' || !validSteps.includes(step) ? [...validSteps] : [step];

  const updated = await updateSheetRecord(guildId, sheet.id, {
    status: SHEET_STATUSES.AJUSTES_SOLICITADOS,
    unlockedSteps,
    staffFeedback: `Ficha desbloqueada manualmente por <@${actorId}> para edição (${step === 'all' ? 'completa' : STEP_LABELS[step] || step}).`,
  });

  if (updated.threadId) {
    const thread = await setThreadLockState(guild, updated.threadId, false, false, 'Ficha desbloqueada por admin');
    if (thread) {
      await thread
        .send(`<@${targetUserId}> Sua ficha foi **desbloqueada** por <@${actorId}> para edições. Use o painel acima e clique em **Enviar Ficha** ao concluir.`)
        .catch(() => {});
    }
  }
  await refreshWizardMessage(client, guildId, updated);
  await writeAuditLog(client, guildId, {
    actorId,
    targetUserId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'ADMIN_UNLOCK_SHEET',
    summary: `Ficha de <@${targetUserId}> desbloqueada (${unlockedSteps.join(', ')}).`,
  });
  return updated;
}

async function adminLockSheet({ client, guild, actorId, targetUserId }) {
  const guildId = String(guild.id);
  const sheet = await getActiveSheetByUser(guildId, targetUserId);
  if (!sheet) {
    throw Object.assign(new Error('Este jogador não possui ficha ativa para bloquear.'), { status: 404 });
  }

  const nextStatus = sheet.reviewedAt ? SHEET_STATUSES.ATIVA : SHEET_STATUSES.EM_ANALISE;
  const updated = await updateSheetRecord(guildId, sheet.id, {
    status: nextStatus,
    unlockedSteps: [],
    staffFeedback: '',
  });

  await refreshWizardMessage(client, guildId, updated);
  if (updated.threadId) {
    await setThreadLockState(guild, updated.threadId, true, false, 'Ficha bloqueada por admin');
  }
  await writeAuditLog(client, guildId, {
    actorId,
    targetUserId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'ADMIN_LOCK_SHEET',
    summary: `Ficha de <@${targetUserId}> travada manualmente (${nextStatus}).`,
  });
  return updated;
}

async function adminAddPlayerToHouse({
  client,
  guild,
  actorId,
  targetUserId,
  houseId,
  isSovereign = false,
  autoApprove = false,
}) {
  if (isSovereign) {
    const targetHouse = await getRpHouseById(guild.id, houseId);
    if (targetHouse?.noLord) {
      throw Object.assign(
        new Error(`A **${targetHouse.name}** está configurada como **Sem Lorde** e não possui vaga de Lorde/Lady Soberano(a).`),
        { status: 400 },
      );
    }
  }

  const result = await openPetition({
    client,
    guild,
    userId: targetUserId,
    houseId,
    allowStaffOnly: true,
  });

  let sheet = result.sheet;
  let house = result.house;

  if (isSovereign) {
    await setHouseMemberLordFlag({
      guildId: guild.id,
      houseId: house.id,
      userId: targetUserId,
      isLord: true,
    });
    sheet = await updateSheetRecord(guild.id, sheet.id, { wantsSovereign: true });
    await refreshWizardMessage(client, guild.id, sheet);
  }

  if (autoApprove) {
    const approved = await approveSheet({
      client,
      guild,
      actorId,
      sheetId: sheet.id,
      lockThread: true,
    });
    sheet = approved.sheet;
    house = approved.house;
  } else {
    await refreshVacancyBoard(client, guild.id).catch(() => {});
  }

  await writeAuditLog(client, guild.id, {
    actorId,
    targetUserId,
    sheetId: sheet.id,
    houseId: house.id,
    action: 'ADMIN_ADD_SLOT',
    summary: `<@${targetUserId}> adicionado manualmente à **${house.name}**${isSovereign ? ' (Lorde Soberano)' : ''}${autoApprove ? ' [aprovado direto]' : ''}.`,
  });

  return { sheet, house, thread: result.thread, threadError: result.threadError };
}

async function adminTransferPlayerHouse({
  client,
  guild,
  actorId,
  targetUserId,
  newHouseId,
  isSovereign = false,
}) {
  const guildId = String(guild.id);
  return withKeyLock(`user:${guildId}:${targetUserId}`, async () => {
    const sheet = await getActiveSheetByUser(guildId, targetUserId);
    if (!sheet) {
      throw Object.assign(new Error('Este jogador não possui vaga/ficha ativa para transferir.'), { status: 404 });
    }
    if (String(sheet.houseId) === String(newHouseId)) {
      throw Object.assign(new Error('Este jogador já pertence a essa Casa.'), { status: 400 });
    }

    const [config, oldHouse, newHouse] = await Promise.all([
      getGuildRpConfig(guildId),
      getRpHouseById(guildId, sheet.houseId),
      getRpHouseById(guildId, newHouseId),
    ]);
    if (!newHouse || !newHouse.playable) {
      throw Object.assign(new Error('A nova casa selecionada não está marcada como jogável.'), { status: 400 });
    }
    if (!hasAvailableSlot(newHouse)) {
      throw Object.assign(new Error(`A **${newHouse.name}** está lotada no momento.`), { status: 409 });
    }
    if (isSovereign && newHouse.noLord) {
      throw Object.assign(
        new Error(`A **${newHouse.name}** está configurada como **Sem Lorde** e não possui vaga de Lorde/Lady Soberano(a).`),
        { status: 400 },
      );
    }
    if (isSovereign && hasLordOccupied(newHouse, { excludeUserId: targetUserId })) {
      throw Object.assign(new Error(`A vaga de Lorde Soberano em **${newHouse.name}** já está ocupada.`), { status: 409 });
    }

    await reserveHouseSlot({
      guildId,
      houseId: newHouse.id,
      userId: targetUserId,
      sheetId: sheet.id,
      characterName: sheet.identity?.name || '',
      expiresAt: sheet.reservationExpiresAt,
    });

    if (sheet.status === SHEET_STATUSES.ATIVA || sheet.status === SHEET_STATUSES.EM_REVISAO) {
      await confirmHouseMember({
        guildId,
        houseId: newHouse.id,
        userId: targetUserId,
        sheetId: sheet.id,
        characterName: sheet.identity?.name || '',
        title: sheet.classification?.title || '',
        isLord: Boolean(isSovereign),
      });
    } else if (isSovereign) {
      await setHouseMemberLordFlag({
        guildId,
        houseId: newHouse.id,
        userId: targetUserId,
        isLord: true,
      });
    }

    await releaseHouseSlot({
      guildId,
      houseId: sheet.houseId,
      userId: targetUserId,
      characterName: sheet.identity?.name || '',
      reason: `transferido para ${newHouse.name}`,
      archiveToPast: true,
    });

    const updated = await updateSheetRecord(guildId, sheet.id, {
      houseId: newHouse.id,
      houseName: newHouse.name,
      wantsSovereign: Boolean(isSovereign),
    });

    if (sheet.status === SHEET_STATUSES.ATIVA || sheet.status === SHEET_STATUSES.EM_REVISAO) {
      const oldLeaderRoleId = getSovereignRoleId(config, oldHouse);
      const newLeaderRoleId = getSovereignRoleId(config, newHouse);
      const removeLeaderRole =
        sheet.wantsSovereign && (!isSovereign || oldLeaderRoleId !== newLeaderRoleId) ? oldLeaderRoleId : '';
      await syncMemberRoles(guild, targetUserId, {
        removeRoleIds: [oldHouse?.roleId, removeLeaderRole],
        addRoleIds: [newHouse.roleId, isSovereign ? newLeaderRoleId : '', config.activeCharacterRoleId],
      });
    }

    await refreshWizardMessage(client, guildId, updated);
    await refreshVacancyBoard(client, guildId).catch(() => {});
    await writeAuditLog(client, guildId, {
      actorId,
      targetUserId,
      sheetId: updated.id,
      houseId: newHouse.id,
      action: 'ADMIN_TRANSFER_HOUSE',
      summary: `<@${targetUserId}> transferido de **${oldHouse?.name || sheet.houseName}** para **${newHouse.name}**.`,
    });
    return { sheet: updated, oldHouse, newHouse };
  });
}

async function adminSetAttributes({ client, guild, actorId, targetUserId, attributesInput }) {
  const guildId = String(guild.id);
  const sheet = await getActiveSheetByUser(guildId, targetUserId);
  if (!sheet) {
    throw Object.assign(new Error('Este jogador não possui ficha ativa.'), { status: 404 });
  }
  const check = validateAttributeGrades(attributesInput);
  if (!check.valid) {
    throw Object.assign(new Error(check.errors.join('\n')), { status: 400 });
  }
  const updated = await updateSheetRecord(guildId, sheet.id, { attributes: check.data });
  await refreshWizardMessage(client, guildId, updated);
  await writeAuditLog(client, guildId, {
    actorId,
    targetUserId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'ADMIN_EDIT_ATTRIBUTES',
    summary: `Atributos de <@${targetUserId}> atualizados manualmente por <@${actorId}>.`,
  });
  return updated;
}

async function adminEditSkills({ client, guild, actorId, targetUserId, action, skillId = '' }) {
  const guildId = String(guild.id);
  const sheet = await getActiveSheetByUser(guildId, targetUserId);
  if (!sheet) {
    throw Object.assign(new Error('Este jogador não possui ficha ativa.'), { status: 404 });
  }
  let nextSkills = [...(sheet.skills || [])];
  if (action === 'limpar') {
    nextSkills = [];
  } else if (action === 'remover') {
    const cleanId = String(skillId || '').trim();
    const before = nextSkills.length;
    nextSkills = nextSkills.filter((s) => s.id !== cleanId);
    if (nextSkills.length === before) {
      throw Object.assign(new Error('Esta habilidade não está na ficha do jogador.'), { status: 400 });
    }
  } else if (action === 'adicionar') {
    const spec = SKILLS_BY_ID.get(String(skillId || '').trim());
    if (!spec) {
      throw Object.assign(new Error('Habilidade inválida. Selecione na lista de autocompletar.'), { status: 400 });
    }
    if (!nextSkills.some((s) => s.id === spec.id)) {
      nextSkills.push({
        id: spec.id,
        name: spec.name,
        attribute: spec.attribute,
        bonus: spec.bonus,
        level: 0,
      });
    }
  } else {
    throw Object.assign(new Error('Ação de habilidade inválida.'), { status: 400 });
  }

  const updated = await updateSheetRecord(guildId, sheet.id, { skills: nextSkills });
  await refreshWizardMessage(client, guildId, updated);
  await writeAuditLog(client, guildId, {
    actorId,
    targetUserId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'ADMIN_EDIT_SKILLS',
    summary: `Habilidades de <@${targetUserId}> editadas manualmente (${action}${skillId ? `: ${skillId}` : ''}).`,
  });
  return updated;
}

async function adminSetBlessing({ client, guild, actorId, targetUserId, blessingId = '' }) {
  const guildId = String(guild.id);
  const sheet = await getActiveSheetByUser(guildId, targetUserId);
  if (!sheet) {
    throw Object.assign(new Error('Este jogador não possui ficha ativa.'), { status: 404 });
  }
  const isClear = !blessingId || blessingId === 'nenhuma' || blessingId === '__clear__';
  let nextBlessings = [];
  if (!isClear) {
    const spec = getBlessingSpec(blessingId);
    if (!spec) {
      throw Object.assign(new Error('Bênção inválida. Selecione na lista de autocompletar ou use "nenhuma".'), { status: 400 });
    }
    nextBlessings = [spec.id];
  }

  const updated = await updateSheetRecord(guildId, sheet.id, { blessings: nextBlessings });
  await refreshWizardMessage(client, guildId, updated);
  void refreshBlessingsBoard(client, guildId).catch(() => {});
  await writeAuditLog(client, guildId, {
    actorId,
    targetUserId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'ADMIN_EDIT_BLESSING',
    summary: `Bênção de <@${targetUserId}> definida manualmente: ${nextBlessings[0] || 'nenhuma'}.`,
  });
  return updated;
}

async function adminSetSecrets({ client, guild, actorId, targetUserId, secrets = '' }) {
  const guildId = String(guild.id);
  const sheet = await getActiveSheetByUser(guildId, targetUserId);
  if (!sheet) {
    throw Object.assign(new Error('Este jogador não possui ficha ativa.'), { status: 404 });
  }
  const clean = String(secrets || '').trim().slice(0, 2000);
  const updated = await updateSheetRecord(guildId, sheet.id, { secrets: clean });
  await refreshWizardMessage(client, guildId, updated);
  await writeAuditLog(client, guildId, {
    actorId,
    targetUserId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'ADMIN_EDIT_SECRETS',
    summary: `Segredos de <@${targetUserId}> atualizados manualmente por <@${actorId}>.`,
  });
  return updated;
}

async function adminSetSovereign({ client, guild, actorId, targetUserId, isSovereign }) {
  const guildId = String(guild.id);
  const sheet = await getActiveSheetByUser(guildId, targetUserId);
  if (!sheet) {
    throw Object.assign(new Error('Este jogador não possui ficha ativa.'), { status: 404 });
  }
  const want = Boolean(isSovereign);
  await setHouseMemberLordFlag({
    guildId,
    houseId: sheet.houseId,
    userId: targetUserId,
    isLord: want,
  });
  const updated = await updateSheetRecord(guildId, sheet.id, { wantsSovereign: want });
  if (sheet.status === SHEET_STATUSES.ATIVA || sheet.status === SHEET_STATUSES.EM_REVISAO) {
    const [config, house] = await Promise.all([
      getGuildRpConfig(guildId),
      getRpHouseById(guildId, sheet.houseId),
    ]);
    const leaderRoleId = getSovereignRoleId(config, house);
    if (leaderRoleId) {
      await syncMemberRoles(guild, targetUserId, {
        addRoleIds: want ? [leaderRoleId] : [],
        removeRoleIds: want ? [] : [leaderRoleId],
      });
    }
  }
  await refreshWizardMessage(client, guildId, updated);
  await refreshVacancyBoard(client, guildId).catch(() => {});
  if (want && sheet.houseId) {
    void grantHouseThreadAccessQuietly(client, guild, sheet.houseId, targetUserId, { announce: true });
  } else if (sheet.houseId) {
    void refreshHouseBoardsByIdsQuietly(client, guildId, [sheet.houseId]);
  }
  await writeAuditLog(client, guildId, {
    actorId,
    targetUserId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'ADMIN_EDIT_SOVEREIGN',
    summary: `Status de Lorde Soberano de <@${targetUserId}> em **${updated.houseName}** definido como **${want ? 'Sim' : 'Não'}**.`,
  });
  return updated;
}

module.exports = {
  getActiveSheetByUser,
  getSheetById,
  getSheetByThreadId,
  listGuildSheets,
  listPendingQueue,
  listExpirableSheets,
  listPlayersInAnalysis,
  getBlessingOccupancyMap,
  getBlessingHoldersMap,
  isNameEditable,
  isSecretsEditable,
  updateSheetRecord,
  buildWizardMessagePayload,
  buildSheetSummaryEmbed,
  buildCharacterPanelPayload,
  openPetition,
  saveIdentityStep,
  saveSingleAttributeGrade,
  saveAttributesModalStep,
  saveSkillsForAttribute,
  saveBlessingStep,
  saveNameStep,
  saveSecretsStep,
  toggleSovereignChoice,
  submitSheetForReview,
  approveSheet,
  rejectSheet,
  lockApprovedThread,
  closeRejectedThread,
  resetPlayerSheet,
  resetAllGuildSheets,
  closePlayerSheet,
  expireSheetByTtl,
  repairGuildRpSystem,
  handleGuildMemberLeave,
  syncTitleFromRoles,
  resolveRoleMappedTitle,
  resolveThread,
  adminUnlockSheet,
  adminLockSheet,
  adminAddPlayerToHouse,
  adminTransferPlayerHouse,
  adminSetAttributes,
  adminEditSkills,
  adminSetBlessing,
  adminSetSecrets,
  adminSetSovereign,
};
