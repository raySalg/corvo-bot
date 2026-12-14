const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { isDatabaseReady } = require('../config/database');
const {
  ChannelType,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');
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
  publishOrUpdateStartHerePanel,
  writeAuditLog,
} = require('./rpConfigService');
const { refreshVacancyBoard } = require('./rpVacancyBoard');
const { withKeyLock } = require('./rpMutex');
const {
  SHEET_STATUSES,
  STATUS_LABELS,
  WIZARD_STEPS,
  STEP_LABELS,
  RANKS,
  ARCHETYPES,
  getTitleSpec,
  validateTitleSelection,
  validateIdentity,
  validateAttributesForTitle,
  validateStory,
  evaluateSheetCompleteness,
  generateProtocol,
  formatAttributesInline,
  buildRevisionDiff,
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
    attributes: {
      martial: Number(plain.attributes?.martial) || 0,
      intrigue: Number(plain.attributes?.intrigue) || 0,
      diplomacy: Number(plain.attributes?.diplomacy) || 0,
      vigor: Number(plain.attributes?.vigor) || 0,
      erudition: Number(plain.attributes?.erudition) || 0,
    },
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
  if (!guild || !userId) return;
  const member = await guild.members.fetch(userId).catch(() => null);
  if (!member) return;

  for (const roleId of removeRoleIds.filter(Boolean)) {
    if (!member.roles.cache.has(roleId)) continue;
    const role = await guild.roles.fetch(roleId).catch(() => null);
    if (role?.editable) {
      await member.roles.remove(role, 'Sincronização automática de ficha RP').catch(() => {});
    }
  }

  for (const roleId of addRoleIds.filter(Boolean)) {
    if (member.roles.cache.has(roleId)) continue;
    const role = await guild.roles.fetch(roleId).catch(() => null);
    if (role?.editable) {
      await member.roles.add(role, 'Sincronização automática de ficha RP').catch(() => {});
    }
  }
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
      await thread.setArchived(true, reason || 'Arquivamento de tópico RP');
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

function buildWizardMessagePayload(sheet, house, config = {}) {
  const evalResult = evaluateSheetCompleteness(sheet, config);
  const titleSpec = getTitleSpec(sheet.classification?.title);
  const isDraftLike =
    sheet.status === SHEET_STATUSES.RASCUNHO ||
    sheet.status === SHEET_STATUSES.AJUSTES_SOLICITADOS;

  const stepIcon = (step) => {
    if (sheet.status === SHEET_STATUSES.AJUSTES_SOLICITADOS && sheet.unlockedSteps.includes(step)) {
      return '🛠️';
    }
    return evalResult.steps[step] ? '✅' : '⬜';
  };

  const idSummary = sheet.identity?.name
    ? `**${sheet.identity.name}**${sheet.identity.epithet ? `, "${sheet.identity.epithet}"` : ''} • Idade: ${sheet.identity.age ?? '—'} • Região: ${sheet.identity.region || '—'} • Religião: ${sheet.identity.religion || '—'}`
    : 'Não preenchido';

  const clsSummary = sheet.classification?.title
    ? `Título: **${sheet.classification.title}** • Rank: **${sheet.classification.rank || '—'}** • Arquétipo: **${sheet.classification.archetype || '—'}**`
    : 'Não preenchido';

  const attrSummary = titleSpec
    ? `${formatAttributesInline(sheet.attributes)} (\`${evalResult.attributeTotal}/${evalResult.attributeCap}\`, máx. ${titleSpec.maxPerAttr}/atrib.)`
    : 'Defina o Título primeiro na Etapa 2.';

  const storySummary =
    sheet.storySnapshot?.charCount > 0
      ? `Snapshot salvo (${sheet.storySnapshot.charCount} caracteres).`
      : `Escreva a história do personagem aqui no tópico (mín. ${config.storyMinChars || 150} caracteres) e clique em **4. Capturar História**. Linhas iniciadas por \`//\` ou \`((\` são ignoradas.`;

  const lines = [
    `**Jogador:** <@${sheet.userId}> • **Casa:** ${house?.name || sheet.houseName}`,
    `**Status:** ${STATUS_LABELS[sheet.status] || sheet.status}${sheet.protocol ? ` • **Protocolo:** \`${sheet.protocol}\`` : ''}${sheet.isImported ? ' • 📦 *Ficha Importada*' : ''}`,
  ];

  if (sheet.reservationExpiresAt && isDraftLike) {
    const unix = Math.floor(new Date(sheet.reservationExpiresAt).getTime() / 1000);
    lines.push(`**Prazo de entrega (TTL):** <t:${unix}:F> (<t:${unix}:R>)`);
  }

  if (sheet.status === SHEET_STATUSES.AJUSTES_SOLICITADOS && sheet.staffFeedback) {
    const unlockedLabels = sheet.unlockedSteps.map((s) => STEP_LABELS[s] || s).join(', ');
    lines.push('', `> ⚠️ **Ajustes solicitados pela Staff:** ${sheet.staffFeedback}`, `> **Etapas liberadas:** ${unlockedLabels}`);
  }

  const embed = new EmbedBuilder()
    .setColor(evalResult.ready ? 0x2e8b57 : 0xb8860b)
    .setTitle(`📜 Criação Guiada de Ficha — ${sheet.identity?.name || 'Novo Personagem'}`)
    .setDescription(lines.join('\n'))
    .addFields(
      { name: `${stepIcon('identity')} 1. Identidade`, value: idSummary.slice(0, 1024) },
      { name: `${stepIcon('classification')} 2. Classificação`, value: clsSummary.slice(0, 1024) },
      { name: `${stepIcon('attributes')} 3. Atributos`, value: attrSummary.slice(0, 1024) },
      { name: `${stepIcon('story')} 4. História via Tópico`, value: storySummary.slice(0, 1024) },
    )
    .setFooter({
      text: evalResult.ready
        ? 'Todas as 4 etapas válidas — pronto para clicar em Entregar Ficha.'
        : `Pendente: ${evalResult.missingSteps.map((s) => STEP_LABELS[s]).join(' • ')}`,
    })
    .setTimestamp();

  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`rp:wiz:id:${sheet.id}`)
      .setLabel('1. Identidade')
      .setStyle(evalResult.steps.identity ? ButtonStyle.Success : ButtonStyle.Secondary)
      .setDisabled(!isStepEditable(sheet, 'identity')),
    new ButtonBuilder()
      .setCustomId(`rp:wiz:cls:${sheet.id}`)
      .setLabel('2. Classificação')
      .setStyle(evalResult.steps.classification ? ButtonStyle.Success : ButtonStyle.Secondary)
      .setDisabled(!isStepEditable(sheet, 'classification')),
    new ButtonBuilder()
      .setCustomId(`rp:wiz:attr:${sheet.id}`)
      .setLabel('3. Atributos')
      .setStyle(evalResult.steps.attributes ? ButtonStyle.Success : ButtonStyle.Secondary)
      .setDisabled(!isStepEditable(sheet, 'attributes')),
    new ButtonBuilder()
      .setCustomId(`rp:wiz:story:${sheet.id}`)
      .setLabel('4. Capturar História')
      .setStyle(evalResult.steps.story ? ButtonStyle.Success : ButtonStyle.Secondary)
      .setDisabled(!isStepEditable(sheet, 'story')),
  );

  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`rp:wiz:submit:${sheet.id}`)
      .setLabel('Entregar Ficha')
      .setStyle(ButtonStyle.Primary)
      .setDisabled(!isDraftLike || !evalResult.ready),
  );

  return { embeds: [embed], components: [row1, row2] };
}

function buildSheetSummaryEmbed(sheet, house, config = {}, { includeStoryPreview = true, includeRevisionDiff = false } = {}) {
  const evalResult = evaluateSheetCompleteness(sheet, config);
  const embed = new EmbedBuilder()
    .setColor(sheet.status === SHEET_STATUSES.ATIVA ? 0x2e8b57 : 0x5865f2)
    .setTitle(`🛡️ ${sheet.identity?.name || 'Personagem sem nome'}${sheet.identity?.epithet ? `, "${sheet.identity.epithet}"` : ''}`)
    .setDescription(
      [
        `**Jogador:** <@${sheet.userId}>`,
        `**Casa:** ${house?.name || sheet.houseName}`,
        `**Status:** ${STATUS_LABELS[sheet.status] || sheet.status}`,
        sheet.protocol ? `**Protocolo:** \`${sheet.protocol}\`` : null,
        sheet.isImported ? '**Origem:** Ficha Importada' : null,
        sheet.threadId ? `**Tópico:** <#${sheet.threadId}>` : null,
      ]
        .filter(Boolean)
        .join('\n'),
    )
    .addFields(
      {
        name: 'Identidade',
        value: `Idade: **${sheet.identity?.age ?? '—'}** • Região: **${sheet.identity?.region || '—'}** • Religião: **${sheet.identity?.religion || '—'}**`,
      },
      {
        name: 'Classificação',
        value: `Título: **${sheet.classification?.title || '—'}** • Rank: **${sheet.classification?.rank || '—'}** • Arquétipo: **${sheet.classification?.archetype || '—'}**`,
      },
      {
        name: `Atributos (${evalResult.attributeTotal}/${evalResult.attributeCap})`,
        value: formatAttributesInline(sheet.attributes),
      },
    )
    .setTimestamp();

  if (includeStoryPreview) {
    const rawText = sheet.storySnapshot?.text || '';
    const preview =
      rawText.length > 950
        ? `${rawText.slice(0, 950)}...\n_(${rawText.length} caracteres no total)_`
        : rawText || 'História não capturada.';
    embed.addFields({ name: 'História (Snapshot)', value: preview.slice(0, 1024) });
  }

  if (includeRevisionDiff && sheet.pendingRevision?.diffSummary) {
    embed.addFields({
      name: '🔄 Alterações Solicitadas na Revisão (Diff)',
      value: `${sheet.pendingRevision.diffSummary}\n${sheet.pendingRevision.reason ? `\n**Motivo:** ${sheet.pendingRevision.reason}` : ''}`.slice(0, 1024),
    });
  }

  return embed;
}

function buildCharacterPanelPayload(sheet, house, config = {}) {
  const embed = buildSheetSummaryEmbed(sheet, house, config, {
    includeStoryPreview: true,
    includeRevisionDiff: sheet.status === SHEET_STATUSES.EM_REVISAO,
  });

  const components = [];
  if (sheet.status === SHEET_STATUSES.ATIVA || sheet.status === SHEET_STATUSES.EM_REVISAO) {
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`rp:rev:open:${sheet.id}`)
        .setLabel(sheet.status === SHEET_STATUSES.EM_REVISAO ? 'Revisão em Análise' : 'Revisar')
        .setStyle(ButtonStyle.Primary)
        .setDisabled(sheet.status === SHEET_STATUSES.EM_REVISAO),
    );
    components.push(row);
  }

  return { embeds: [embed], components };
}

async function createPrivateSheetThread(guild, config, sheet, house) {
  if (!guild) return null;
  const parentId = config.startHereChannelId || config.vacanciesChannelId;
  if (!parentId) return null;
  const parent = await guild.channels.fetch(parentId).catch(() => null);
  if (!parent?.threads?.create) return null;

  const safeName = `ficha-${(sheet.identity?.name || 'personagem')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50) || 'rp'}`;

  const thread = await parent.threads.create({
    name: safeName,
    type: ChannelType.PrivateThread,
    invitable: false,
    reason: `Tópico privado de ficha RP para ${sheet.userId}`,
  });

  await thread.members.add(sheet.userId).catch(() => {});
  const payload = buildWizardMessagePayload(sheet, house, config);
  const controlMsg = await thread.send({
    content: `<@${sheet.userId}> Bem-vindo ao seu tópico privado de criação de ficha!`,
    ...payload,
  });
  await controlMsg.pin().catch(() => {});

  const updated = await updateSheetRecord(guild.id, sheet.id, {
    threadId: thread.id,
    controlMessageId: controlMsg.id,
  });
  return { thread, sheet: updated };
}

async function refreshWizardMessage(client, guildId, sheet) {
  if (!client || !sheet?.threadId) return;
  const guild = client.guilds.cache.get(guildId) || (await client.guilds.fetch(guildId).catch(() => null));
  if (!guild) return;
  const thread = await resolveThread(guild, sheet.threadId);
  if (!thread) return;

  const [house, config] = await Promise.all([
    getRpHouseById(guildId, sheet.houseId),
    getGuildRpConfig(guildId),
  ]);
  const payload = buildWizardMessagePayload(sheet, house, config);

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

async function notifyStaffQueue(client, guildId, title, description) {
  if (!client || !guildId) return;
  const config = await getGuildRpConfig(guildId);
  if (!config.staffQueueChannelId) return;
  const channel = await client.channels.fetch(config.staffQueueChannelId).catch(() => null);
  if (!channel?.isTextBased?.()) return;

  const embed = new EmbedBuilder()
    .setColor(0xd99b26)
    .setTitle(title)
    .setDescription(`${description}\n\nUse \`/fila-pendente\` para analisar com 1 clique.`)
    .setTimestamp();

  await channel.send({ embeds: [embed] }).catch(() => {});
}

async function openPetition({ client, guild, userId, houseId, characterName, isImported = false }) {
  const guildId = String(guild.id);
  const cleanName = String(characterName || '').trim();
  if (cleanName.length < 2 || cleanName.length > 80) {
    throw Object.assign(new Error('O nome do personagem deve ter entre 2 e 80 caracteres.'), { status: 400 });
  }

  return withKeyLock(`user:${guildId}:${userId}`, async () => {
    const existing = await getActiveSheetByUser(guildId, userId);
    if (existing) {
      throw Object.assign(
        new Error(
          `Você já possui um cadastro ativo (${STATUS_LABELS[existing.status] || existing.status}) na **${existing.houseName}**. Use **Meu Cadastro** para acompanhar.`,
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
    const initialStatus = house.requiresApproval
      ? SHEET_STATUSES.PETICAO_PENDENTE
      : SHEET_STATUSES.RASCUNHO;

    const preId = crypto.randomUUID();
    const sheetIdStr = String(preId);

    await reserveHouseSlot({
      guildId,
      houseId: house.id,
      userId,
      sheetId: sheetIdStr,
      characterName: cleanName,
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
        status: initialStatus,
        isImported: Boolean(isImported),
        reservationExpiresAt: initialStatus === SHEET_STATUSES.RASCUNHO ? expiresAt : null,
        identity: { name: cleanName },
        unlockedSteps: [...WIZARD_STEPS],
      });
    } catch (error) {
      await releaseHouseSlot({
        guildId,
        houseId: house.id,
        userId,
        characterName: cleanName,
        reason: 'rollback',
        archiveToPast: false,
      }).catch(() => {});
      throw error;
    }

    let thread = null;
    if (initialStatus === SHEET_STATUSES.RASCUNHO) {
      const created = await createPrivateSheetThread(guild, config, sheet, house);
      if (created) {
        thread = created.thread;
        sheet = created.sheet;
      }
      await syncMemberRoles(guild, userId, {
        addRoleIds: [config.awaitingSheetRoleId],
      });
    } else {
      await notifyStaffQueue(
        client,
        guildId,
        '🛡️ Nova Petição Restrita Aguardando Aprovação',
        `**Jogador:** <@${userId}>\n**Casa:** ${house.name}\n**Personagem:** ${cleanName}${isImported ? '\n**Tipo:** Importação de ficha antiga' : ''}`,
      );
    }

    await refreshVacancyBoard(client, guildId).catch(() => {});
    await writeAuditLog(client, guildId, {
      actorId: userId,
      targetUserId: userId,
      sheetId: sheet.id,
      houseId: house.id,
      action: isImported ? 'IMPORT_PETITION_OPENED' : 'PETITION_OPENED',
      summary: `Petição aberta para **${cleanName}** na **${house.name}** (status: ${initialStatus}).`,
    });

    const openerMember = await guild.members?.fetch?.(userId).catch(() => null);
    if (openerMember) {
      const synced = await syncTitleFromRoles(client, openerMember).catch(() => null);
      if (synced) sheet = synced;
    }

    return { sheet, house, thread };
  });
}

async function approvePendingPetition({ client, guild, actorId, sheetId }) {
  const guildId = String(guild.id);
  const sheet = await getSheetById(guildId, sheetId);
  if (!sheet || sheet.status !== SHEET_STATUSES.PETICAO_PENDENTE) {
    throw Object.assign(new Error('Petição não está mais pendente.'), { status: 400 });
  }

  const [house, config] = await Promise.all([
    getRpHouseById(guildId, sheet.houseId),
    getGuildRpConfig(guildId),
  ]);
  const expiresAt = new Date(Date.now() + (config.reservationTtlHours || 48) * 3600_000);

  let updated = await updateSheetRecord(guildId, sheet.id, {
    status: SHEET_STATUSES.RASCUNHO,
    reservationExpiresAt: expiresAt,
    ttlWarnedAt: null,
    unlockedSteps: [...WIZARD_STEPS],
    reviewedBy: actorId,
    reviewedAt: new Date(),
  });

  const created = await createPrivateSheetThread(guild, config, updated, house);
  if (created) {
    updated = created.sheet;
  }

  await syncMemberRoles(guild, updated.userId, {
    addRoleIds: [config.awaitingSheetRoleId],
  });
  await refreshVacancyBoard(client, guildId).catch(() => {});
  await writeAuditLog(client, guildId, {
    actorId,
    targetUserId: updated.userId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'PETITION_APPROVED',
    summary: `Petição de **${updated.identity.name}** na **${updated.houseName}** aprovada. Tópico privado criado.`,
  });

  return { sheet: updated, house };
}

async function saveIdentityStep({ client, guild, userId, sheetId, identityInput }) {
  const guildId = String(guild.id);
  const sheet = await getSheetById(guildId, sheetId);
  if (!sheet || sheet.userId !== userId) {
    throw Object.assign(new Error('Você só pode editar a sua própria ficha.'), { status: 403 });
  }
  if (!isStepEditable(sheet, 'identity')) {
    throw Object.assign(new Error('A etapa de Identidade está bloqueada no estado atual da ficha.'), { status: 400 });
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

  const previous = sheet.classification?.title || '—';
  const updated = await updateSheetRecord(guild.id, sheet.id, {
    classification: { ...sheet.classification, title: spec.id },
  });

  if (updated.status === SHEET_STATUSES.ATIVA || updated.status === SHEET_STATUSES.EM_REVISAO) {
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

  await writeAuditLog(client, guild.id, {
    actorId: 'system',
    targetUserId: member.id,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'TITLE_ROLE_SYNC',
    summary: `Título de **${updated.identity?.name || 'Sem nome'}** atualizado por cargo do Discord: ${previous} → **${spec.label}**.`,
  });
  return updated;
}

async function saveClassificationField({ client, guild, userId, sheetId, field, value, allowStaffOnly = false }) {
  const guildId = String(guild.id);
  const sheet = await getSheetById(guildId, sheetId);
  if (!sheet || (!allowStaffOnly && sheet.userId !== userId)) {
    throw Object.assign(new Error('Você só pode editar a sua própria ficha.'), { status: 403 });
  }
  if (!allowStaffOnly && !isStepEditable(sheet, 'classification')) {
    throw Object.assign(new Error('A etapa de Classificação está bloqueada no estado atual da ficha.'), { status: 400 });
  }
  if (field === 'title' && !allowStaffOnly) {
    const config = await getGuildRpConfig(guildId);
    const member = await guild.members?.fetch?.(sheet.userId).catch(() => null);
    const mapped = resolveRoleMappedTitle(member, config.titleRoles);
    if (mapped) {
      throw Object.assign(
        new Error(`Seu Título é definido pelo cargo do Discord: **${mapped.label}**.`),
        { status: 400 },
      );
    }
  }

  const next = { ...sheet.classification };
  if (field === 'title') {
    const check = validateTitleSelection(value, allowStaffOnly);
    if (!check.valid) throw Object.assign(new Error(check.error), { status: 400 });
    next.title = check.spec.id;
  } else if (field === 'rank') {
    if (!RANKS.includes(value)) throw Object.assign(new Error('Rank inválido.'), { status: 400 });
    next.rank = value;
  } else if (field === 'archetype') {
    if (!ARCHETYPES.includes(value)) throw Object.assign(new Error('Arquétipo inválido.'), { status: 400 });
    next.archetype = value;
  } else {
    throw Object.assign(new Error('Campo de classificação inválido.'), { status: 400 });
  }

  const updated = await updateSheetRecord(guildId, sheet.id, { classification: next });
  await refreshWizardMessage(client, guildId, updated);
  return updated;
}

async function saveAttributesStep({ client, guild, userId, sheetId, attributesInput }) {
  const guildId = String(guild.id);
  const sheet = await getSheetById(guildId, sheetId);
  if (!sheet || sheet.userId !== userId) {
    throw Object.assign(new Error('Você só pode editar a sua própria ficha.'), { status: 403 });
  }
  if (!isStepEditable(sheet, 'attributes')) {
    throw Object.assign(new Error('A etapa de Atributos está bloqueada no estado atual da ficha.'), { status: 400 });
  }

  const check = validateAttributesForTitle(attributesInput, sheet.classification?.title);
  if (!check.valid) {
    throw Object.assign(new Error(check.errors.join('\n')), { status: 400 });
  }

  const updated = await updateSheetRecord(guildId, sheet.id, { attributes: check.data });
  await refreshWizardMessage(client, guildId, updated);
  return { sheet: updated, total: check.total, pointCap: check.pointCap };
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

async function readPlayerStoryFromThread(guild, sheet, config) {
  const thread = await resolveThread(guild, sheet.threadId);
  if (!thread) {
    throw Object.assign(new Error('Tópico privado não encontrado. Peça à Staff para executar /reparar-sistema.'), { status: 404 });
  }

  const collected = [];
  let beforeId;
  for (let page = 0; page < 5; page += 1) {
    const batch = await thread.messages.fetch({ limit: 100, ...(beforeId ? { before: beforeId } : {}) });
    if (batch.size === 0) break;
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

  const text = parts.join('\n\n').trim();
  const validation = validateStory({ text }, config.storyMinChars, config.storyMaxChars);
  return {
    text,
    messageIds,
    charCount: text.length,
    valid: validation.valid,
    errors: validation.errors,
  };
}

async function previewStoryCapture({ guild, userId, sheetId }) {
  const guildId = String(guild.id);
  const sheet = await getSheetById(guildId, sheetId);
  if (!sheet || sheet.userId !== userId) {
    throw Object.assign(new Error('Você só pode capturar a história da sua própria ficha.'), { status: 403 });
  }
  if (!isStepEditable(sheet, 'story')) {
    throw Object.assign(new Error('A etapa de História está bloqueada no estado atual da ficha.'), { status: 400 });
  }
  const config = await getGuildRpConfig(guildId);
  return readPlayerStoryFromThread(guild, sheet, config);
}

async function confirmStorySnapshot({ client, guild, userId, sheetId }) {
  const guildId = String(guild.id);
  const sheet = await getSheetById(guildId, sheetId);
  if (!sheet || sheet.userId !== userId) {
    throw Object.assign(new Error('Você só pode salvar a história da sua própria ficha.'), { status: 403 });
  }
  if (!isStepEditable(sheet, 'story')) {
    throw Object.assign(new Error('A etapa de História está bloqueada no estado atual da ficha.'), { status: 400 });
  }

  const config = await getGuildRpConfig(guildId);
  const capture = await readPlayerStoryFromThread(guild, sheet, config);
  if (!capture.valid) {
    throw Object.assign(new Error(capture.errors.join('\n')), { status: 400 });
  }

  const updated = await updateSheetRecord(guildId, sheet.id, {
    storySnapshot: {
      text: capture.text,
      messageIds: capture.messageIds,
      charCount: capture.charCount,
      capturedAt: new Date(),
    },
  });
  await refreshWizardMessage(client, guildId, updated);
  return { sheet: updated, capture };
}

async function submitSheetForReview({ client, guild, userId, sheetId }) {
  const guildId = String(guild.id);
  const sheet = await getSheetById(guildId, sheetId);
  if (!sheet || sheet.userId !== userId) {
    throw Object.assign(new Error('Você só pode entregar a sua própria ficha.'), { status: 403 });
  }
  if (
    sheet.status !== SHEET_STATUSES.RASCUNHO &&
    sheet.status !== SHEET_STATUSES.AJUSTES_SOLICITADOS
  ) {
    throw Object.assign(new Error('Esta ficha não está disponível para entrega.'), { status: 400 });
  }

  const config = await getGuildRpConfig(guildId);
  const evalResult = evaluateSheetCompleteness(sheet, config);
  if (!evalResult.ready) {
    throw Object.assign(new Error(`Ficha incompleta:\n• ${evalResult.errors.join('\n• ')}`), { status: 400 });
  }

  const protocol = sheet.protocol || generateProtocol();
  const updated = await updateSheetRecord(guildId, sheet.id, {
    protocol,
    status: SHEET_STATUSES.EM_ANALISE,
    unlockedSteps: [],
    staffFeedback: '',
  });

  await setThreadLockState(guild, updated.threadId, true, false, 'Ficha entregue para análise da Staff');
  await refreshWizardMessage(client, guildId, updated);

  await notifyStaffQueue(
    client,
    guildId,
    '📥 Nova Ficha Entregue para Análise',
    [
      `**Protocolo:** \`${protocol}\``,
      `**Jogador:** <@${updated.userId}>`,
      `**Personagem:** ${updated.identity.name} (${updated.classification.title})`,
      `**Casa:** ${updated.houseName}`,
      updated.threadId ? `**Tópico:** <#${updated.threadId}>` : null,
    ]
      .filter(Boolean)
      .join('\n'),
  );

  await writeAuditLog(client, guildId, {
    actorId: userId,
    targetUserId: userId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'SHEET_SUBMITTED',
    summary: `Ficha **${updated.identity.name}** (\`${protocol}\`) entregue para análise.`,
  });

  return updated;
}

async function approveRevision({ client, guild, actorId, sheetId }) {
  const guildId = String(guild.id);
  const sheet = await getSheetById(guildId, sheetId);
  if (!sheet || sheet.status !== SHEET_STATUSES.EM_REVISAO || !sheet.pendingRevision) {
    throw Object.assign(new Error('Nenhuma revisão pendente encontrada para esta ficha.'), { status: 400 });
  }

  const rev = sheet.pendingRevision;
  const nextIdentity = { ...sheet.identity };
  if (rev.proposedIdentity) {
    if (rev.proposedIdentity.name) nextIdentity.name = rev.proposedIdentity.name;
    if (Number.isInteger(rev.proposedIdentity.age)) nextIdentity.age = rev.proposedIdentity.age;
    if (rev.proposedIdentity.epithet !== undefined) nextIdentity.epithet = rev.proposedIdentity.epithet;
    if (rev.proposedIdentity.religion) nextIdentity.religion = rev.proposedIdentity.religion;
  }

  const nextAttributes = rev.proposedAttributes
    ? { ...sheet.attributes, ...rev.proposedAttributes }
    : sheet.attributes;

  const nextStory = { ...sheet.storySnapshot };
  if (rev.proposedStoryText && rev.proposedStoryText.trim()) {
    nextStory.text = `${nextStory.text}\n\n---\n${rev.proposedStoryText.trim()}`.trim();
    nextStory.charCount = nextStory.text.length;
    nextStory.capturedAt = new Date();
  }

  const updated = await updateSheetRecord(guildId, sheet.id, {
    status: SHEET_STATUSES.ATIVA,
    identity: nextIdentity,
    attributes: nextAttributes,
    storySnapshot: nextStory,
    pendingRevision: null,
    reviewedBy: actorId,
    reviewedAt: new Date(),
  });

  const house = await confirmHouseMember({
    guildId,
    houseId: updated.houseId,
    userId: updated.userId,
    sheetId: updated.id,
    characterName: updated.identity.name,
    title: updated.classification.title,
  });

  const thread = await resolveThread(guild, updated.threadId);
  if (thread) {
    await thread.send(`✅ <@${updated.userId}> Sua **revisão de ficha** foi aprovada por <@${actorId}>!`).catch(() => {});
  }

  await refreshVacancyBoard(client, guildId).catch(() => {});
  await writeAuditLog(client, guildId, {
    actorId,
    targetUserId: updated.userId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'REVISION_APPROVED',
    summary: `Revisão aprovada para **${updated.identity.name}** (\`${updated.protocol}\`).`,
  });

  return { sheet: updated, house };
}

async function approveSheet({ client, guild, actorId, sheetId }) {
  const guildId = String(guild.id);
  const sheet = await getSheetById(guildId, sheetId);
  if (!sheet) throw Object.assign(new Error('Ficha não encontrada.'), { status: 404 });

  if (sheet.status === SHEET_STATUSES.PETICAO_PENDENTE) {
    return approvePendingPetition({ client, guild, actorId, sheetId });
  }
  if (sheet.status === SHEET_STATUSES.EM_REVISAO) {
    return approveRevision({ client, guild, actorId, sheetId });
  }
  if (sheet.status !== SHEET_STATUSES.EM_ANALISE) {
    throw Object.assign(new Error('Esta ficha não está aguardando aprovação.'), { status: 400 });
  }

  const config = await getGuildRpConfig(guildId);
  const house = await confirmHouseMember({
    guildId,
    houseId: sheet.houseId,
    userId: sheet.userId,
    sheetId: sheet.id,
    characterName: sheet.identity.name,
    title: sheet.classification.title,
  });

  const updated = await updateSheetRecord(guildId, sheet.id, {
    status: SHEET_STATUSES.ATIVA,
    reservationExpiresAt: null,
    ttlWarnedAt: null,
    unlockedSteps: [],
    staffFeedback: '',
    reviewedBy: actorId,
    reviewedAt: new Date(),
  });

  await syncMemberRoles(guild, updated.userId, {
    removeRoleIds: [config.awaitingSheetRoleId],
    addRoleIds: [config.activeCharacterRoleId, house?.roleId],
  });

  const thread = await setThreadLockState(guild, updated.threadId, false, false, 'Ficha aprovada pela Staff');
  await refreshWizardMessage(client, guildId, updated);
  if (thread) {
    const panel = buildCharacterPanelPayload(updated, house, config);
    await thread
      .send({
        content: `🎉 <@${updated.userId}> Sua ficha foi **APROVADA** por <@${actorId}>! Seu personagem agora está ativo em Westeros.`,
        ...panel,
      })
      .catch(() => {});
  }

  await refreshVacancyBoard(client, guildId).catch(() => {});
  await writeAuditLog(client, guildId, {
    actorId,
    targetUserId: updated.userId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'SHEET_APPROVED',
    summary: `Ficha **${updated.identity.name}** (${updated.classification.title} • ${updated.houseName} • \`${updated.protocol}\`) aprovada.`,
  });

  return { sheet: updated, house };
}

async function requestSheetChanges({ client, guild, actorId, sheetId, errorSteps, feedback }) {
  const guildId = String(guild.id);
  const sheet = await getSheetById(guildId, sheetId);
  if (!sheet || sheet.status !== SHEET_STATUSES.EM_ANALISE) {
    throw Object.assign(new Error('Apenas fichas em análise podem receber pedido de alterações.'), { status: 400 });
  }

  const validSteps = [...new Set((errorSteps || []).filter((s) => WIZARD_STEPS.includes(s)))];
  if (validSteps.length === 0) {
    throw Object.assign(new Error('Selecione ao menos uma etapa que precisa de ajustes.'), { status: 400 });
  }

  const cleanFeedback = String(feedback || '').trim();
  if (cleanFeedback.length < 5) {
    throw Object.assign(new Error('Informe um parecer claro (mín. 5 caracteres).'), { status: 400 });
  }

  const config = await getGuildRpConfig(guildId);
  const expiresAt = new Date(Date.now() + (config.reservationTtlHours || 48) * 3600_000);

  const updated = await updateSheetRecord(guildId, sheet.id, {
    status: SHEET_STATUSES.AJUSTES_SOLICITADOS,
    unlockedSteps: validSteps,
    staffFeedback: cleanFeedback.slice(0, 1500),
    reservationExpiresAt: expiresAt,
    ttlWarnedAt: null,
    reviewedBy: actorId,
    reviewedAt: new Date(),
  });

  const thread = await setThreadLockState(guild, updated.threadId, false, false, 'Ajustes solicitados pela Staff');
  await refreshWizardMessage(client, guildId, updated);

  if (thread) {
    const stepList = validSteps.map((s) => `• **${STEP_LABELS[s]}**`).join('\n');
    await thread
      .send(
        `🛠️ <@${updated.userId}> A Staff (<@${actorId}>) solicitou ajustes na sua ficha:\n\n> ${cleanFeedback}\n\n**Etapas destravadas para correção:**\n${stepList}\n\nApós ajustar, clique novamente em **Entregar Ficha**.`,
      )
      .catch(() => {});
  }

  await writeAuditLog(client, guildId, {
    actorId,
    targetUserId: updated.userId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'CHANGES_REQUESTED',
    summary: `Ajustes solicitados em **${updated.identity.name}** (${validSteps.join(', ')}): ${cleanFeedback.slice(0, 300)}`,
  });

  return updated;
}

async function rejectSheet({ client, guild, actorId, sheetId, reason }) {
  const guildId = String(guild.id);
  const sheet = await getSheetById(guildId, sheetId);
  if (!sheet) throw Object.assign(new Error('Ficha não encontrada.'), { status: 404 });

  const cleanReason = String(reason || '').trim();
  if (cleanReason.length < 5) {
    throw Object.assign(new Error('Informe a justificativa da reprovação (mín. 5 caracteres).'), { status: 400 });
  }

  if (sheet.status === SHEET_STATUSES.EM_REVISAO) {
    const updated = await updateSheetRecord(guildId, sheet.id, {
      status: SHEET_STATUSES.ATIVA,
      pendingRevision: null,
      staffFeedback: cleanReason.slice(0, 1500),
      reviewedBy: actorId,
      reviewedAt: new Date(),
    });
    const thread = await resolveThread(guild, updated.threadId);
    if (thread) {
      await thread
        .send(`❌ <@${updated.userId}> Sua solicitação de revisão foi recusada por <@${actorId}>:\n> ${cleanReason}\nSua ficha atual permanece **ativa** sem alterações.`)
        .catch(() => {});
    }
    await writeAuditLog(client, guildId, {
      actorId,
      targetUserId: updated.userId,
      sheetId: updated.id,
      houseId: updated.houseId,
      action: 'REVISION_REJECTED',
      summary: `Revisão recusada para **${updated.identity.name}**: ${cleanReason.slice(0, 300)}`,
    });
    return updated;
  }

  if (
    sheet.status !== SHEET_STATUSES.PETICAO_PENDENTE &&
    sheet.status !== SHEET_STATUSES.EM_ANALISE
  ) {
    throw Object.assign(new Error('Esta ficha não está em estado reprovável na fila.'), { status: 400 });
  }

  const config = await getGuildRpConfig(guildId);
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
    removeRoleIds: [config.awaitingSheetRoleId],
  });

  const thread = await resolveThread(guild, updated.threadId);
  if (thread) {
    await thread
      .send(`❌ <@${updated.userId}> Sua ficha/petição foi **reprovada** por <@${actorId}>:\n> ${cleanReason}\nSua vaga na **${updated.houseName}** foi liberada.`)
      .catch(() => {});
    await setThreadLockState(guild, updated.threadId, true, true, 'Ficha reprovada pela Staff');
  }

  await refreshVacancyBoard(client, guildId).catch(() => {});
  await writeAuditLog(client, guildId, {
    actorId,
    targetUserId: updated.userId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'SHEET_REJECTED',
    summary: `Ficha/petição de **${updated.identity?.name || 'Sem nome'}** na **${updated.houseName}** reprovada: ${cleanReason.slice(0, 300)}`,
  });

  return updated;
}

async function requestPlayerRevision({
  client,
  guild,
  userId,
  sheetId,
  proposedIdentity = null,
  proposedAttributes = null,
  proposedStoryText = '',
  reason = '',
}) {
  const guildId = String(guild.id);
  const sheet = await getSheetById(guildId, sheetId);
  if (!sheet || sheet.userId !== userId) {
    throw Object.assign(new Error('Você só pode revisar a sua própria ficha.'), { status: 403 });
  }
  if (sheet.status !== SHEET_STATUSES.ATIVA) {
    throw Object.assign(new Error('Apenas fichas ATIVAS podem solicitar revisão.'), { status: 400 });
  }

  if (proposedIdentity) {
    const mergedIdentity = {
      ...sheet.identity,
      ...(proposedIdentity.name ? { name: proposedIdentity.name } : {}),
      ...(Number.isInteger(proposedIdentity.age) ? { age: proposedIdentity.age } : {}),
      ...(proposedIdentity.epithet !== undefined ? { epithet: proposedIdentity.epithet } : {}),
      ...(proposedIdentity.religion ? { religion: proposedIdentity.religion } : {}),
    };
    const idCheck = validateIdentity(mergedIdentity);
    if (!idCheck.valid) {
      throw Object.assign(new Error(idCheck.errors.join('\n')), { status: 400 });
    }
  }

  if (proposedAttributes) {
    const attrCheck = validateAttributesForTitle(proposedAttributes, sheet.classification?.title);
    if (!attrCheck.valid) {
      throw Object.assign(new Error(attrCheck.errors.join('\n')), { status: 400 });
    }
  }

  const diffSummary = buildRevisionDiff(sheet, {
    proposedIdentity,
    proposedAttributes,
    proposedStoryText,
  });

  if (!diffSummary) {
    throw Object.assign(new Error('Nenhuma alteração detectada em relação à ficha atual.'), { status: 400 });
  }

  const updated = await updateSheetRecord(guildId, sheet.id, {
    status: SHEET_STATUSES.EM_REVISAO,
    pendingRevision: {
      proposedIdentity,
      proposedAttributes,
      proposedStoryText: String(proposedStoryText || '').trim().slice(0, 4000),
      reason: String(reason || '').trim().slice(0, 400),
      diffSummary,
      requestedAt: new Date(),
    },
  });

  await notifyStaffQueue(
    client,
    guildId,
    '🔄 Revisão de Ficha Ativa Solicitada',
    `**Jogador:** <@${userId}>\n**Personagem:** ${updated.identity.name} (\`${updated.protocol}\`)\n**Alterações:**\n${diffSummary}`,
  );

  await writeAuditLog(client, guildId, {
    actorId: userId,
    targetUserId: userId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'REVISION_REQUESTED',
    summary: `Revisão solicitada para **${updated.identity.name}**:\n${diffSummary}`,
  });

  return updated;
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
      await thread.send(`♻️ Ficha resetada administrativamente por <@${actorId}>.`).catch(() => {});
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
    summary: `Cadastro de **${updated.identity?.name || 'Sem nome'}** na **${updated.houseName}** resetado (${archiveToPast ? 'movido para Reservas anteriores' : 'limpo sem histórico'}).`,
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
      const label = validReason === 'morte' ? '⚰️ Morte em RP' : '🕯️ Aposentadoria';
      await thread
        .send(`${label} — **${updated.identity?.name}** foi arquivado no memorial da **${updated.houseName}** por <@${actorId}>. A vaga foi liberada para um novo personagem.`)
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
    summary: `**${updated.identity?.name}** arquivado no memorial da **${updated.houseName}** (${validReason}).`,
  });

  return updated;
}

async function adminEditSheet({ client, guild, actorId, targetUserId, updates = {} }) {
  const guildId = String(guild.id);
  const sheet = await getActiveSheetByUser(guildId, targetUserId);
  if (!sheet) {
    throw Object.assign(new Error('Este jogador não possui ficha ativa para editar.'), { status: 404 });
  }

  const nextIdentity = { ...sheet.identity };
  const nextClassification = { ...sheet.classification };
  let nextAttributes = { ...sheet.attributes };

  if (updates.name !== undefined && updates.name !== null) {
    nextIdentity.name = String(updates.name).trim();
  }
  if (updates.age !== undefined && updates.age !== null) {
    nextIdentity.age = Number(updates.age);
  }
  if (updates.epithet !== undefined && updates.epithet !== null) {
    nextIdentity.epithet = String(updates.epithet).trim();
  }
  if (updates.region !== undefined && updates.region !== null) {
    nextIdentity.region = String(updates.region).trim();
  }
  if (updates.religion !== undefined && updates.religion !== null) {
    nextIdentity.religion = String(updates.religion).trim();
  }

  if (updates.title) {
    const titleCheck = validateTitleSelection(updates.title, true);
    if (!titleCheck.valid) {
      throw Object.assign(new Error(titleCheck.error), { status: 400 });
    }
    nextClassification.title = titleCheck.spec.id;
  }
  if (updates.rank) {
    if (!RANKS.includes(updates.rank)) {
      throw Object.assign(new Error('Rank inválido.'), { status: 400 });
    }
    nextClassification.rank = updates.rank;
  }
  if (updates.archetype) {
    if (!ARCHETYPES.includes(updates.archetype)) {
      throw Object.assign(new Error('Arquétipo inválido.'), { status: 400 });
    }
    nextClassification.archetype = updates.archetype;
  }

  if (updates.attributes) {
    const effectiveTitle = nextClassification.title || sheet.classification?.title;
    const attrCheck = validateAttributesForTitle(updates.attributes, effectiveTitle);
    if (!attrCheck.valid) {
      throw Object.assign(new Error(attrCheck.errors.join('\n')), { status: 400 });
    }
    nextAttributes = attrCheck.data;
  }

  const updated = await updateSheetRecord(guildId, sheet.id, {
    identity: nextIdentity,
    classification: nextClassification,
    attributes: nextAttributes,
    reviewedBy: actorId,
    reviewedAt: new Date(),
  });

  if (updated.status === SHEET_STATUSES.ATIVA || updated.status === SHEET_STATUSES.EM_REVISAO) {
    await confirmHouseMember({
      guildId,
      houseId: updated.houseId,
      userId: updated.userId,
      sheetId: updated.id,
      characterName: updated.identity.name,
      title: updated.classification.title,
    });
  } else {
    await refreshWizardMessage(client, guildId, updated);
  }

  await refreshVacancyBoard(client, guildId).catch(() => {});
  await writeAuditLog(client, guildId, {
    actorId,
    targetUserId,
    sheetId: updated.id,
    houseId: updated.houseId,
    action: 'ADMIN_EDIT',
    summary: `Edição administrativa em **${updated.identity.name}** (Título: **${updated.classification.title || '—'}**).`,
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
        .send(`⏳ <@${updated.userId}> O prazo para entrega da ficha expirou. A vaga na **${updated.houseName}** foi liberada automaticamente e você poderá abrir uma nova petição quando desejar.`)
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
    summary: `Reserva de **${updated.identity?.name || 'Sem nome'}** na **${updated.houseName}** expirou por TTL e a vaga foi liberada.`,
  });

  return updated;
}

async function repairGuildRpSystem(client, guild) {
  const guildId = String(guild.id);
  const warnings = inspectBotPermissions(guild);
  let config = await getGuildRpConfig(guildId);
  const activeSheets = await listGuildSheets(guildId, ACTIVE_STATUSES);

  const reconciledHouses = await reconcileHouseCounters(guildId, activeSheets);
  config = await publishOrUpdateStartHerePanel(guild, config);
  const boardResult = await refreshVacancyBoard(client, guildId);

  let syncedRoles = 0;
  let recreatedThreads = 0;

  for (const sheet of activeSheets) {
    const house = await getRpHouseById(guildId, sheet.houseId);
    if (sheet.status === SHEET_STATUSES.ATIVA || sheet.status === SHEET_STATUSES.EM_REVISAO) {
      await syncMemberRoles(guild, sheet.userId, {
        removeRoleIds: [config.awaitingSheetRoleId],
        addRoleIds: [config.activeCharacterRoleId, house?.roleId],
      });
      syncedRoles += 1;
    } else if (
      sheet.status === SHEET_STATUSES.RASCUNHO ||
      sheet.status === SHEET_STATUSES.EM_ANALISE ||
      sheet.status === SHEET_STATUSES.AJUSTES_SOLICITADOS
    ) {
      await syncMemberRoles(guild, sheet.userId, {
        addRoleIds: [config.awaitingSheetRoleId],
      });
      syncedRoles += 1;

      const existingThread = await resolveThread(guild, sheet.threadId);
      if (!existingThread) {
        const recreated = await createPrivateSheetThread(guild, config, sheet, house);
        if (recreated) {
          recreatedThreads += 1;
          if (sheet.status === SHEET_STATUSES.EM_ANALISE) {
            await setThreadLockState(guild, recreated.thread.id, true, false, 'Reconstrução de tópico em análise');
          }
        }
      }
    }
  }

  await writeAuditLog(client, guildId, {
    actorId: 'system',
    action: 'SYSTEM_REPAIR',
    summary: `Auto-reparo concluído: ${reconciledHouses} casas reconciliadas, ${syncedRoles} perfis de cargos ressincronizados, ${recreatedThreads} tópicos órfãos recriados, quadro (${boardResult.pages} pág.).`,
  });

  return {
    reconciledHouses,
    syncedRoles,
    recreatedThreads,
    boardPages: boardResult.pages || 0,
    warnings,
  };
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
    await writeAuditLog(client, guild.id, {
      actorId: 'system',
      targetUserId: userId,
      sheetId: sheet.id,
      houseId: sheet.houseId,
      action: 'MEMBER_LEFT_PENDING',
      summary: `Jogador saiu do servidor durante o cadastro de **${sheet.identity?.name || 'Sem nome'}**. Vaga na **${sheet.houseName}** liberada automaticamente.`,
    });
    return;
  }

  await writeAuditLog(client, guild.id, {
    actorId: 'system',
    targetUserId: userId,
    sheetId: sheet.id,
    houseId: sheet.houseId,
    action: 'MEMBER_LEFT_ACTIVE',
    summary: `⚠️ Jogador com personagem **ATIVO** (**${sheet.identity?.name}** — **${sheet.houseName}**) saiu do servidor. Use \`/configurar-ficha encerrar\` ou \`resetar\` caso deseje liberar a vaga.`,
  });
}

module.exports = {
  getActiveSheetByUser,
  getSheetById,
  listGuildSheets,
  listPendingQueue,
  listExpirableSheets,
  updateSheetRecord,
  buildWizardMessagePayload,
  buildSheetSummaryEmbed,
  buildCharacterPanelPayload,
  openPetition,
  approvePendingPetition,
  saveIdentityStep,
  saveClassificationField,
  saveAttributesStep,
  previewStoryCapture,
  confirmStorySnapshot,
  submitSheetForReview,
  approveSheet,
  approveRevision,
  requestSheetChanges,
  rejectSheet,
  requestPlayerRevision,
  resetPlayerSheet,
  closePlayerSheet,
  adminEditSheet,
  expireSheetByTtl,
  repairGuildRpSystem,
  handleGuildMemberLeave,
  syncTitleFromRoles,
  resolveRoleMappedTitle,
  resolveThread,
};
