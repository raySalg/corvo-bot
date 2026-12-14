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
  getRpHouseById,
  hasAvailableSlot,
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
  if (sheet.status === SHEET_STATUSES.RASCUNHO) return true;
  if (sheet.status === SHEET_STATUSES.AJUSTES_SOLICITADOS) {
    return Array.isArray(sheet.unlockedSteps) && sheet.unlockedSteps.includes(step);
  }
  return false;
}

function buildWizardMessagePayload(sheet, house) {
  const evalResult = evaluateSheetCompleteness(sheet);
  const isDraftLike =
    sheet.status === SHEET_STATUSES.RASCUNHO ||
    sheet.status === SHEET_STATUSES.AJUSTES_SOLICITADOS;

  const idParts = [
    `**${sheet.identity?.name || 'Sem nome'}**${sheet.identity?.epithet ? `, "${sheet.identity.epithet}"` : ''}`,
    sheet.identity?.age ? `Idade: ${sheet.identity.age}` : null,
    sheet.identity?.region ? `Região: ${sheet.identity.region}` : null,
    sheet.identity?.religion ? `Religião: ${sheet.identity.religion}` : null,
  ].filter(Boolean);

  const lines = [
    `**Jogador:** <@${sheet.userId}> (\`${sheet.userId}\`)`,
    `**Casa:** ${house?.name || sheet.houseName}`,
    `**Status:** ${STATUS_LABELS[sheet.status] || sheet.status}${sheet.protocol ? ` • **Protocolo:** \`${sheet.protocol}\`` : ''}`,
  ];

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
      'Preencha seus **Atributos** (1 classificação por atributo conforme o sistema), escolha **5 Habilidades** (exceto do atributo Péssimo), escreva a história/detalhes do personagem neste tópico e clique em **Enviar Ficha**.',
    );
  } else if (sheet.status === SHEET_STATUSES.EM_ANALISE) {
    lines.push('', 'Ficha enviada para avaliação. Um aprovador usará `/aprovado` ou `/reprovado` neste tópico.');
  } else if (sheet.status === SHEET_STATUSES.ATIVA) {
    lines.push('', 'Ficha aprovada e travada para edição. Este tópico permanece aberto apenas para consulta.');
  }

  const color =
    sheet.status === SHEET_STATUSES.ATIVA
      ? 0x2e8b57
      : sheet.status === SHEET_STATUSES.REPROVADA
        ? 0xd9534f
        : evalResult.ready
          ? 0x2e8b57
          : 0xb8860b;

  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(`Ficha de Personagem — ${sheet.identity?.name || 'Novo Personagem'}`)
    .setDescription(lines.join('\n'))
    .addFields(
      {
        name: `Identidade ${evalResult.steps.identity ? '(OK)' : '(Pendente)'}`,
        value: idParts.join(' • ').slice(0, 1024),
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
        name: 'Bênção Inicial',
        value: formatBlessingsInline(sheet.blessings).slice(0, 1024),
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

  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`rp:wiz:id:${sheet.id}`)
      .setLabel('Identidade')
      .setStyle(evalResult.steps.identity ? ButtonStyle.Success : ButtonStyle.Secondary)
      .setDisabled(!isStepEditable(sheet, 'identity')),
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
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(!isStepEditable(sheet, 'blessing')),
  );

  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`rp:wiz:submit:${sheet.id}`)
      .setLabel('Enviar Ficha')
      .setStyle(ButtonStyle.Success)
      .setDisabled(!isDraftLike || !evalResult.ready),
  );

  return { embeds: [embed], components: [row1, row2] };
}

function buildSheetSummaryEmbed(sheet, house, { includeStoryPreview = true } = {}) {
  const idParts = [
    sheet.identity?.age ? `Idade: **${sheet.identity.age}**` : null,
    sheet.identity?.region ? `Região: **${sheet.identity.region}**` : null,
    sheet.identity?.religion ? `Religião: **${sheet.identity.religion}**` : null,
  ].filter(Boolean);

  const embed = new EmbedBuilder()
    .setColor(sheet.status === SHEET_STATUSES.ATIVA ? 0x2e8b57 : 0x5865f2)
    .setTitle(`${sheet.identity?.name || 'Personagem sem nome'}${sheet.identity?.epithet ? `, "${sheet.identity.epithet}"` : ''}`)
    .setDescription(
      [
        `**Jogador:** <@${sheet.userId}> (\`${sheet.userId}\`)`,
        `**Casa:** ${house?.name || sheet.houseName}`,
        `**Status:** ${STATUS_LABELS[sheet.status] || sheet.status}`,
        sheet.protocol ? `**Protocolo:** \`${sheet.protocol}\`` : null,
        sheet.threadId ? `**Tópico:** <#${sheet.threadId}>` : null,
      ]
        .filter(Boolean)
        .join('\n'),
    )
    .addFields(
      ...(idParts.length > 0 ? [{ name: 'Identidade', value: idParts.join(' • ').slice(0, 1024) }] : []),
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

async function createPublicSheetThread(guild, config, sheet, house) {
  if (!guild) return null;
  const parentId = config.registrationChannelId || config.vacanciesChannelId;
  if (!parentId) return null;
  const parent = await guild.channels.fetch(parentId).catch(() => null);
  if (!parent?.threads?.create) return null;

  const safeName = `ficha-${(sheet.identity?.name || 'personagem')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50) || 'rp'}`;

  const payload = buildWizardMessagePayload(sheet, house);
  const welcomeText = `<@${sheet.userId}> Use os botões abaixo para classificar seus atributos, definir suas 5 habilidades e enviar sua ficha para aprovação.`;

  let thread;
  let controlMsg = null;

  if (parent.type === ChannelType.GuildForum || parent.type === ChannelType.GuildMedia) {
    thread = await parent.threads.create({
      name: safeName,
      message: { content: welcomeText, ...payload },
      reason: `Tópico público de ficha RP para ${sheet.userId}`,
    });
    controlMsg = await thread.fetchStarterMessage().catch(() => null);
  } else {
    thread = await parent.threads.create({
      name: safeName,
      type: ChannelType.PublicThread,
      reason: `Tópico público de ficha RP para ${sheet.userId}`,
    });
    controlMsg = await thread.send({ content: welcomeText, ...payload });
  }

  if (controlMsg) {
    await controlMsg.pin().catch(() => {});
  }

  const updated = await updateSheetRecord(guild.id, sheet.id, {
    threadId: thread.id,
    controlMessageId: controlMsg?.id || '',
  });
  return { thread, sheet: updated };
}

async function attachPlayerPublicThread(client, thread) {
  if (!client || !thread?.guildId || !thread.isThread?.()) return null;
  if (
    thread.type !== ChannelType.PublicThread &&
    thread.type !== ChannelType.AnnouncementThread
  ) {
    return null;
  }

  let ownerId = thread.ownerId || '';
  if (!ownerId) {
    const starter = await thread.fetchStarterMessage().catch(() => null);
    ownerId = starter?.author?.id || '';
  }
  if (!ownerId || ownerId === client.user?.id) return null;

  const guildId = String(thread.guildId);
  const config = await getGuildRpConfig(guildId);
  if (!config.registrationChannelId || String(thread.parentId) !== String(config.registrationChannelId)) {
    return null;
  }

  return withKeyLock(`user:${guildId}:${ownerId}`, async () => {
    const sheet = await getActiveSheetByUser(guildId, ownerId);
    if (!sheet) return null;
    if (
      sheet.status !== SHEET_STATUSES.PETICAO_PENDENTE &&
      sheet.status !== SHEET_STATUSES.RASCUNHO &&
      sheet.status !== SHEET_STATUSES.AJUSTES_SOLICITADOS
    ) {
      return null;
    }

    if (sheet.threadId && sheet.threadId === thread.id) {
      return { sheet, thread, alreadyAttached: true };
    }
    if (sheet.threadId) {
      const existing = await resolveThread(thread.guild, sheet.threadId);
      if (existing && !existing.archived && !existing.locked) {
        return null;
      }
    }

    await thread.join().catch(() => {});
    const house = await getRpHouseById(guildId, sheet.houseId);
    const payload = buildWizardMessagePayload(sheet, house);
    const welcomeText = `<@${sheet.userId}> Tópico público vinculado à sua reserva na **${house?.name || sheet.houseName}**! Use os botões abaixo para classificar seus atributos, definir suas 5 habilidades e enviar sua ficha para aprovação.`;

    let controlMsg = null;
    try {
      controlMsg = await thread.send({ content: welcomeText, ...payload });
    } catch {
      await new Promise((r) => setTimeout(r, 700));
      controlMsg = await thread.send({ content: welcomeText, ...payload }).catch(() => null);
    }
    if (controlMsg) {
      await controlMsg.pin().catch(() => {});
    }

    const updated = await updateSheetRecord(guildId, sheet.id, {
      threadId: thread.id,
      controlMessageId: controlMsg?.id || '',
    });

    await writeAuditLog(client, guildId, {
      actorId: ownerId,
      targetUserId: ownerId,
      sheetId: updated.id,
      houseId: updated.houseId,
      action: 'PUBLIC_THREAD_ATTACHED',
      summary: `Jogador abriu o tópico público <#${thread.id}> para a ficha **${updated.identity?.name || 'Sem nome'}**.`,
    });

    return { sheet: updated, thread, alreadyAttached: false };
  });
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

async function notifyApproversInRegistrationChannel(client, guild, config, sheet, house) {
  const channelId = config.registrationChannelId || config.vacanciesChannelId;
  const mention = config.approverRoleId ? `<@&${config.approverRoleId}>` : 'Equipe de Aprovação';
  const allowedMentions = config.approverRoleId ? { roles: [config.approverRoleId] } : { parse: [] };

  const embed = buildSheetSummaryEmbed(sheet, house, { includeStoryPreview: false });
  embed.setTitle(`Nova Ficha para Avaliação — ${sheet.identity?.name || 'Personagem'}`);
  embed.setColor(0xd99b26);
  embed.setFooter({ text: 'Use /aprovado ou /reprovado dentro do tópico público da ficha.' });

  const components = sheet.threadId
    ? [
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setStyle(ButtonStyle.Link)
            .setLabel('Abrir tópico da ficha')
            .setURL(`https://discord.com/channels/${guild.id}/${sheet.threadId}`),
        ),
      ]
    : [];

  let notifiedInChannel = false;
  if (channelId) {
    const channel = await client.channels.fetch(channelId).catch(() => null);
    if (
      channel?.isTextBased?.() &&
      channel.type !== ChannelType.GuildForum &&
      channel.type !== ChannelType.GuildMedia
    ) {
      await channel
        .send({
          content: `${mention} Nova ficha enviada por <@${sheet.userId}> para **${house?.name || sheet.houseName}** (${sheet.threadId ? `<#${sheet.threadId}>` : 'sem tópico'}).`,
          embeds: [embed],
          components,
          allowedMentions,
        })
        .then(() => {
          notifiedInChannel = true;
        })
        .catch((err) => {
          console.error('[Corvo] Falha ao notificar aprovadores no chat_registro:', err.message ?? err);
        });
    }
  }

  if (!notifiedInChannel && sheet.threadId) {
    const thread = await resolveThread(guild, sheet.threadId);
    if (thread) {
      await thread
        .send({
          content: `${mention} Ficha de <@${sheet.userId}> enviada para avaliação! Use \`/aprovado\` ou \`/reprovado\` neste tópico.`,
          embeds: [embed],
          allowedMentions,
        })
        .catch((err) => {
          console.error('[Corvo] Falha ao notificar aprovadores no tópico da ficha:', err.message ?? err);
        });
    }
  }
}

async function openPetition({ client, guild, userId, houseId, identityInput = {}, characterName = '' }) {
  const guildId = String(guild.id);
  const idCheck = validateIdentity({
    ...identityInput,
    name: identityInput?.name ?? characterName,
  });
  if (!idCheck.valid) {
    throw Object.assign(new Error(idCheck.errors.join('\n')), { status: 400 });
  }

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
    if (!hasAvailableSlot(house)) {
      throw Object.assign(new Error(`A **${house.name}** está lotada no momento.`), { status: 409 });
    }

    const config = await getGuildRpConfig(guildId);
    const expiresAt = new Date(Date.now() + (config.reservationTtlHours || 48) * 3600_000);
    const preId = crypto.randomUUID();

    await reserveHouseSlot({
      guildId,
      houseId: house.id,
      userId,
      sheetId: preId,
      characterName: idCheck.data.name,
      expiresAt,
    });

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
        reservationExpiresAt: expiresAt,
        identity: idCheck.data,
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
        characterName: idCheck.data.name,
        reason: 'rollback',
        archiveToPast: false,
      }).catch(() => {});
      throw error;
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
      summary: `Vaga reservada para **${idCheck.data.name}** na **${house.name}** (aguardando jogador abrir tópico público).`,
    });

    return {
      sheet,
      house,
      thread: null,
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

async function saveBlessingStep({ client, guild, userId, sheetId, blessingId }) {
  const guildId = String(guild.id);
  const sheet = await getSheetById(guildId, sheetId);
  if (!sheet || sheet.userId !== userId) {
    throw Object.assign(new Error('Você só pode editar a sua própria ficha.'), { status: 403 });
  }
  if (!isStepEditable(sheet, 'blessing')) {
    throw Object.assign(new Error('Esta ficha está travada e não pode mais ser editada.'), { status: 400 });
  }

  const check = validateBlessingsSelection(blessingId ? [blessingId] : []);
  if (!check.valid) {
    throw Object.assign(new Error(check.errors.join('\n')), { status: 400 });
  }

  const updated = await updateSheetRecord(guildId, sheet.id, { blessings: check.data });
  await refreshWizardMessage(client, guildId, updated);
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

  await notifyApproversInRegistrationChannel(client, guild, config, updated, house);

  await writeAuditLog(client, guildId, {
    actorId: userId,
    targetUserId: userId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'SHEET_SUBMITTED',
    summary: `Ficha **${updated.identity.name}** (\`${protocol}\`) enviada para avaliação.`,
  });

  return updated;
}

async function approveSheet({ client, guild, actorId, sheetId, lockThread = true }) {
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

  const house = await confirmHouseMember({
    guildId,
    houseId: sheet.houseId,
    userId: sheet.userId,
    sheetId: sheet.id,
    characterName: sheet.identity.name,
    title: sheet.classification?.title || '',
  });

  const protocol = sheet.protocol || generateProtocol();
  const updated = await updateSheetRecord(guildId, sheet.id, {
    protocol,
    status: SHEET_STATUSES.ATIVA,
    reservationExpiresAt: null,
    ttlWarnedAt: null,
    unlockedSteps: [],
    staffFeedback: '',
    reviewedBy: actorId,
    reviewedAt: new Date(),
  });

  const houseRoleId = house?.roleId || existingHouse?.roleId || '';
  const roleSync = await syncMemberRoles(guild, updated.userId, {
    removeRoleIds: [config.awaitingSheetRoleId],
    addRoleIds: [houseRoleId, config.activeCharacterRoleId],
  });

  await refreshWizardMessage(client, guildId, updated);
  if (lockThread && updated.threadId) {
    await setThreadLockState(guild, updated.threadId, true, false, 'Ficha aprovada — tópico travado para edição');
  }

  await refreshVacancyBoard(client, guildId).catch(() => {});
  await writeAuditLog(client, guildId, {
    actorId,
    targetUserId: updated.userId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'SHEET_APPROVED',
    summary: `Ficha **${updated.identity.name}** (${updated.houseName} • \`${protocol}\`) aprovada por <@${actorId}>.`,
  });

  return {
    sheet: updated,
    house: house || existingHouse,
    houseRoleId,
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
    removeRoleIds: [config.awaitingSheetRoleId, config.activeCharacterRoleId, house?.roleId],
  });

  await refreshWizardMessage(client, guildId, updated);
  if (closeThread && updated.threadId) {
    await setThreadLockState(guild, updated.threadId, true, true, 'Ficha reprovada — tópico fechado');
  }

  await refreshVacancyBoard(client, guildId).catch(() => {});
  await writeAuditLog(client, guildId, {
    actorId,
    targetUserId: updated.userId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'SHEET_REJECTED',
    summary: `Ficha de **${updated.identity?.name || 'Sem nome'}** na **${updated.houseName}** reprovada: ${cleanReason.slice(0, 300)}`,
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
    removeRoleIds: [config.awaitingSheetRoleId, config.activeCharacterRoleId, house?.roleId],
  });

  if (updated.threadId) {
    const thread = await resolveThread(guild, updated.threadId);
    if (thread) {
      await thread.send(`Ficha resetada administrativamente por <@${actorId}>.`).catch(() => {});
    }
    await setThreadLockState(guild, updated.threadId, true, true, 'Reset administrativo de ficha');
  }

  await refreshVacancyBoard(client, guildId).catch(() => {});
  await writeAuditLog(client, guildId, {
    actorId,
    targetUserId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'ADMIN_RESET',
    summary: `Cadastro de **${updated.identity?.name || 'Sem nome'}** na **${updated.houseName}** resetado.`,
  });

  return updated;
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
    removeRoleIds: [config.awaitingSheetRoleId, config.activeCharacterRoleId, house?.roleId],
  });

  if (updated.threadId) {
    const thread = await resolveThread(guild, updated.threadId);
    if (thread) {
      await thread
        .send(`**${updated.identity?.name}** foi arquivado (${validReason}) por <@${actorId}>. A vaga na **${updated.houseName}** foi liberada.`)
        .catch(() => {});
    }
    await setThreadLockState(guild, updated.threadId, true, true, `Encerramento de personagem (${validReason})`);
  }

  await refreshVacancyBoard(client, guildId).catch(() => {});
  await writeAuditLog(client, guildId, {
    actorId,
    targetUserId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: validReason === 'morte' ? 'CHARACTER_DEATH' : 'CHARACTER_RETIRED',
    summary: `**${updated.identity?.name}** arquivado (${validReason}).`,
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
  await writeAuditLog(client, guildId, {
    actorId: 'system',
    targetUserId: updated.userId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'TTL_EXPIRED',
    summary: `Reserva de **${updated.identity?.name || 'Sem nome'}** na **${updated.houseName}** expirou por TTL.`,
  });

  return updated;
}

async function repairGuildRpSystem(client, guild) {
  const guildId = String(guild.id);
  const warnings = inspectBotPermissions(guild);
  const config = await getGuildRpConfig(guildId);
  const activeSheets = await listGuildSheets(guildId, ACTIVE_STATUSES);

  const reconciledHouses = await reconcileHouseCounters(guildId, activeSheets);
  const boardResult = await refreshVacancyBoard(client, guildId);
  if (!boardResult.updated && boardResult.reason) {
    warnings.push(boardResult.reason);
  }

  let syncedRoles = 0;
  let recreatedThreads = 0;

  for (const sheet of activeSheets) {
    const house = await getRpHouseById(guildId, sheet.houseId);
    if (sheet.status === SHEET_STATUSES.ATIVA || sheet.status === SHEET_STATUSES.EM_REVISAO) {
      await syncMemberRoles(guild, sheet.userId, {
        removeRoleIds: [config.awaitingSheetRoleId],
        addRoleIds: [house?.roleId, config.activeCharacterRoleId],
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

      if (sheet.threadId) {
        const existingThread = await resolveThread(guild, sheet.threadId);
        if (!existingThread) {
          const recreated = await createPublicSheetThread(guild, config, sheet, house);
          if (recreated) {
            recreatedThreads += 1;
          }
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
  const userId = member?.id;
  if (!guild || !userId) return;

  const sheet = await getActiveSheetByUser(guild.id, userId);
  if (!sheet) return;

  if (
    sheet.status === SHEET_STATUSES.PETICAO_PENDENTE ||
    sheet.status === SHEET_STATUSES.RASCUNHO ||
    sheet.status === SHEET_STATUSES.EM_ANALISE ||
    sheet.status === SHEET_STATUSES.AJUSTES_SOLICITADOS
  ) {
    await updateSheetRecord(guild.id, sheet.id, {
      status: SHEET_STATUSES.EXPIRADA,
      archiveReason: 'saida_servidor',
      archivedAt: new Date(),
      unlockedSteps: [],
    });
    await releaseHouseSlot({
      guildId: guild.id,
      houseId: sheet.houseId,
      userId,
      characterName: sheet.identity?.name || '',
      reason: 'saiu do servidor',
      archiveToPast: true,
    });
    if (sheet.threadId) {
      await setThreadLockState(guild, sheet.threadId, true, true, 'Jogador saiu do servidor');
    }
    await refreshVacancyBoard(client, guild.id).catch(() => {});
  }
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
        characterName: sheet.identity?.name || 'Sem nome',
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
          identity: evalResult.steps.identity,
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

module.exports = {
  getActiveSheetByUser,
  getSheetById,
  getSheetByThreadId,
  listGuildSheets,
  listPendingQueue,
  listExpirableSheets,
  listPlayersInAnalysis,
  updateSheetRecord,
  buildWizardMessagePayload,
  buildSheetSummaryEmbed,
  buildCharacterPanelPayload,
  openPetition,
  attachPlayerPublicThread,
  saveIdentityStep,
  saveSingleAttributeGrade,
  saveAttributesModalStep,
  saveSkillsForAttribute,
  saveBlessingStep,
  submitSheetForReview,
  approveSheet,
  rejectSheet,
  lockApprovedThread,
  closeRejectedThread,
  resetPlayerSheet,
  closePlayerSheet,
  expireSheetByTtl,
  repairGuildRpSystem,
  handleGuildMemberLeave,
  syncTitleFromRoles,
  resolveRoleMappedTitle,
  resolveThread,
};
