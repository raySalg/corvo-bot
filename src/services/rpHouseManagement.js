const fs = require('node:fs');
const path = require('node:path');
const { ChannelType, ThreadAutoArchiveDuration } = require('discord.js');
const { isDatabaseReady } = require('../config/database');
const { RpHouseManagement } = require('../models/RpHouseManagement');
const { CharacterSheet } = require('../models/CharacterSheet');
const { listRpHouses, getRpHouseById, updateRpHouse } = require('./rpHouses');
const { getGuildRpConfig, writeAuditLog } = require('./rpConfigService');
const { withKeyLock } = require('./rpMutex');
const {
  HOUSE_INITIAL_POINTS_BUDGET,
  DEBT_INFLUENCE_PENALTY,
  ATTRIBUTE_LABELS,
  calculateInvestmentCost,
  computeHouseMetrics,
  formatInt,
  formatGold,
  formatHouseManagementSheet,
  parseHouseManagementForm,
} = require('../constants/houseManagementRules');

const FALLBACK_FILE = path.join(__dirname, '..', '..', 'data', 'rp-house-management.json');
const memoryStore = new Map();

function loadFallbackStore() {
  try {
    if (!fs.existsSync(FALLBACK_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(FALLBACK_FILE, 'utf8'));
    if (raw && typeof raw === 'object') {
      for (const [key, value] of Object.entries(raw)) {
        if (value && typeof value === 'object') {
          memoryStore.set(key, value);
        }
      }
    }
  } catch {
  }
}

function persistFallbackStore() {
  try {
    fs.mkdirSync(path.dirname(FALLBACK_FILE), { recursive: true });
    fs.writeFileSync(FALLBACK_FILE, JSON.stringify(Object.fromEntries(memoryStore.entries()), null, 2), 'utf8');
  } catch {
  }
}

loadFallbackStore();

function fallbackKey(guildId, houseId) {
  return `${String(guildId)}:${String(houseId)}`;
}

function defaultManagementRecord(guildId, houseId) {
  return {
    houseId: String(houseId),
    guildId: String(guildId),
    suserano: '',
    vassalos: '',
    defesa: 0,
    influencia: 0,
    lei: 0,
    poder: 0,
    populacao: 0,
    riqueza: 0,
    terras: 0,
    infantariaMob: 0,
    infantariaNaoMob: 0,
    arqueirosMob: 0,
    arqueirosNaoMob: 0,
    cavalariaMob: 0,
    cavalariaNaoMob: 0,
    marinheirosMob: 0,
    marinheirosNaoMob: 0,
    navios: 0,
    tesouro: 0,
    tributosRecebidos: 0,
    tributosPagosManual: null,
    isentoTributo: false,
    bloqueioNaval: false,
    semanasNegativas: 0,
    boardChannelId: '',
    boardMessageId: '',
    updatedBy: '',
    createdAt: null,
    updatedAt: null,
  };
}

function normalizeRecord(raw, guildId, houseId) {
  const base = defaultManagementRecord(guildId, houseId);
  if (!raw) return base;
  return {
    ...base,
    ...raw,
    houseId: String(houseId),
    guildId: String(guildId),
    suserano: String(raw.suserano ?? ''),
    vassalos: String(raw.vassalos ?? ''),
    defesa: Math.max(0, Math.min(100, Math.round(Number(raw.defesa) || 0))),
    influencia: Math.max(0, Math.min(100, Math.round(Number(raw.influencia) || 0))),
    lei: Math.max(0, Math.min(100, Math.round(Number(raw.lei) || 0))),
    poder: Math.max(0, Math.min(100, Math.round(Number(raw.poder) || 0))),
    populacao: Math.max(0, Math.min(100, Math.round(Number(raw.populacao) || 0))),
    riqueza: Math.max(0, Math.min(100, Math.round(Number(raw.riqueza) || 0))),
    terras: Math.max(0, Math.min(100, Math.round(Number(raw.terras) || 0))),
    infantariaMob: Math.max(0, Math.round(Number(raw.infantariaMob) || 0)),
    infantariaNaoMob: Math.max(0, Math.round(Number(raw.infantariaNaoMob) || 0)),
    arqueirosMob: Math.max(0, Math.round(Number(raw.arqueirosMob) || 0)),
    arqueirosNaoMob: Math.max(0, Math.round(Number(raw.arqueirosNaoMob) || 0)),
    cavalariaMob: Math.max(0, Math.round(Number(raw.cavalariaMob) || 0)),
    cavalariaNaoMob: Math.max(0, Math.round(Number(raw.cavalariaNaoMob) || 0)),
    marinheirosMob: Math.max(0, Math.round(Number(raw.marinheirosMob) || 0)),
    marinheirosNaoMob: Math.max(0, Math.round(Number(raw.marinheirosNaoMob) || 0)),
    navios: Math.max(0, Math.round(Number(raw.navios) || 0)),
    tesouro: Math.round(Number(raw.tesouro) || 0),
    tributosRecebidos: Math.max(0, Math.round(Number(raw.tributosRecebidos) || 0)),
    tributosPagosManual:
      raw.tributosPagosManual === null || raw.tributosPagosManual === undefined
        ? null
        : Math.max(0, Math.round(Number(raw.tributosPagosManual) || 0)),
    isentoTributo: Boolean(raw.isentoTributo),
    bloqueioNaval: Boolean(raw.bloqueioNaval),
    semanasNegativas: Math.max(0, Math.round(Number(raw.semanasNegativas) || 0)),
    boardChannelId: String(raw.boardChannelId ?? ''),
    boardMessageId: String(raw.boardMessageId ?? ''),
    updatedBy: String(raw.updatedBy ?? ''),
  };
}

function getMemberRoleIdSet(member) {
  const set = new Set();
  const roles = member?.roles;
  if (!roles) return set;
  if (roles.cache?.keys) {
    for (const id of roles.cache.keys()) set.add(String(id));
  } else if (Array.isArray(roles)) {
    for (const id of roles) set.add(String(id));
  } else if (roles instanceof Set) {
    for (const id of roles) set.add(String(id));
  }
  return set;
}

function findRegisteredLordUserId(house) {
  const active = Array.isArray(house?.activeMembers) ? house.activeMembers : [];
  const activeLord = active.find((m) => Boolean(m?.isLord) && m?.userId);
  if (activeLord) return String(activeLord.userId);
  const pending = Array.isArray(house?.pendingMembers) ? house.pendingMembers : [];
  const pendingLord = pending.find((m) => Boolean(m?.isLord) && m?.userId);
  return pendingLord ? String(pendingLord.userId) : '';
}

function checkSovereignAuthorization({ userId, memberRoleIds, house, config }) {
  if (!house) {
    return { ok: false, reason: 'Casa não encontrada.' };
  }
  if (house.noLord) {
    return {
      ok: false,
      reason: `A **${house.name}** está configurada como **Sem Lorde** e não possui soberano autorizado a editar a gestão.`,
    };
  }

  const leaderTitle = house.isRoyal ? 'Rei/Rainha' : 'Soberano/Soberana';
  const requiredLeaderRoleId = String(config?.titleRoles?.[leaderTitle] || '').trim();
  const houseRoleId = String(house.roleId || '').trim();

  if (!houseRoleId) {
    return {
      ok: false,
      reason: `A **${house.name}** ainda não possui cargo do Discord vinculado. Configure em *Configurações de RP → Casas* ou \`/configurar-fichas cargo-casa\`.`,
    };
  }
  if (!requiredLeaderRoleId) {
    return {
      ok: false,
      reason: `Nenhum cargo do Discord está vinculado a **${leaderTitle}**. Configure em *Configurações de RP → Cargos*.`,
    };
  }

  const hasHouseRole = memberRoleIds.has(houseRoleId);
  const hasLeaderRole = memberRoleIds.has(requiredLeaderRoleId);

  if (!hasHouseRole || !hasLeaderRole) {
    return {
      ok: false,
      reason: `Apenas quem possui o cargo de **${leaderTitle}** (<@&${requiredLeaderRoleId}>) e o cargo da casa (<@&${houseRoleId}>) pode editar a gestão de **${house.name}**.`,
    };
  }

  const registeredLordId = findRegisteredLordUserId(house);
  if (registeredLordId && registeredLordId !== String(userId)) {
    return {
      ok: false,
      reason: `Apenas o soberano registrado de **${house.name}** (<@${registeredLordId}>) pode editar esta gestão.`,
    };
  }

  return { ok: true };
}

function getDefaultHierarchyLabels(house, allHouses = []) {
  let defaultSuserano = '';
  let defaultVassalos = '';

  if (house.isRoyal) {
    defaultSuserano = 'Nenhum (Coroa)';
  } else if (house.sovereign) {
    const royal = allHouses.find((h) => h.isRoyal && h.id !== house.id);
    defaultSuserano = royal ? `${royal.name} (Coroa)` : 'Coroa';
  } else if (house.regionId && house.regionId !== 'none') {
    const regionSov = allHouses.find(
      (h) => h.regionId === house.regionId && h.sovereign && h.id !== house.id,
    );
    if (regionSov) defaultSuserano = regionSov.name;
  }

  if (house.sovereign && house.regionId && house.regionId !== 'none') {
    const playableVassals = allHouses
      .filter((h) => h.regionId === house.regionId && h.playable && !h.sovereign && h.id !== house.id)
      .map((h) => h.name);
    if (playableVassals.length > 0) {
      defaultVassalos = playableVassals.join(', ');
    }
  }

  return { defaultSuserano, defaultVassalos };
}

async function resolveHouseForMember({ guildId, userId, member, requestedHouseId = '', requireEdit = false }) {
  const [allHouses, config] = await Promise.all([listRpHouses(guildId), getGuildRpConfig(guildId)]);
  const memberRoleIds = getMemberRoleIdSet(member);

  let house = null;
  if (requestedHouseId) {
    house =
      allHouses.find((h) => String(h.id) === String(requestedHouseId)) ||
      allHouses.find((h) => h.name.toLowerCase() === String(requestedHouseId).trim().toLowerCase()) ||
      null;
    if (!house) {
      throw Object.assign(new Error('Casa não encontrada. Selecione uma opção da lista.'), { status: 404 });
    }
  } else {
    const authorizedHouses = allHouses.filter(
      (h) => checkSovereignAuthorization({ userId, memberRoleIds, house: h, config }).ok,
    );

    if (authorizedHouses.length === 1) {
      house = authorizedHouses[0];
    } else if (authorizedHouses.length > 1) {
      const exactLord = authorizedHouses.find((h) => findRegisteredLordUserId(h) === String(userId));
      if (exactLord) {
        house = exactLord;
      } else {
        throw Object.assign(
          new Error('Você possui permissão em mais de uma casa. Informe qual deseja acessar no campo `casa`.'),
          { status: 400 },
        );
      }
    } else if (!requireEdit) {
      const memberHouse =
        allHouses.find(
          (h) =>
            (h.activeMembers || []).some((m) => String(m.userId) === String(userId)) ||
            (h.pendingMembers || []).some((m) => String(m.userId) === String(userId)),
        ) || allHouses.find((h) => h.roleId && memberRoleIds.has(String(h.roleId)));
      if (memberHouse) {
        house = memberHouse;
      } else {
        throw Object.assign(
          new Error('Informe o campo `casa` para visualizar a gestão da Casa desejada.'),
          { status: 400 },
        );
      }
    } else {
      throw Object.assign(
        new Error('Você não possui o cargo de **Soberano/Soberana** (ou **Rei/Rainha**) vinculado a uma casa para editar a gestão.'),
        { status: 403 },
      );
    }
  }

  if (requireEdit) {
    const auth = checkSovereignAuthorization({ userId, memberRoleIds, house, config });
    if (!auth.ok) {
      throw Object.assign(new Error(auth.reason), { status: 403 });
    }
  }

  return { house, allHouses, config };
}

async function getHouseManagementRecord(guildId, houseId) {
  if (!isDatabaseReady()) {
    return normalizeRecord(memoryStore.get(fallbackKey(guildId, houseId)), guildId, houseId);
  }
  const row = await RpHouseManagement.findByHouseId(guildId, houseId);
  return normalizeRecord(row, guildId, houseId);
}

async function saveHouseManagementRecord(guildId, houseId, nextRecord) {
  const normalized = normalizeRecord(nextRecord, guildId, houseId);
  if (!isDatabaseReady()) {
    memoryStore.set(fallbackKey(guildId, houseId), {
      ...normalized,
      updatedAt: new Date().toISOString(),
    });
    persistFallbackStore();
    return normalized;
  }
  const saved = await RpHouseManagement.upsert(guildId, houseId, normalized);
  return normalizeRecord(saved, guildId, houseId);
}

async function resolveAutomaticIdentification(guildId, house, allHouses = [], actorId = '') {
  const hierarchy = getDefaultHierarchyLabels(house, allHouses);
  if (house.noLord) {
    return { ...hierarchy, resolvedLord: 'Sem Lorde' };
  }

  const active = Array.isArray(house.activeMembers) ? house.activeMembers : [];
  const pending = Array.isArray(house.pendingMembers) ? house.pendingMembers : [];
  const lordEntry =
    active.find((m) => Boolean(m?.isLord)) ||
    pending.find((m) => Boolean(m?.isLord)) ||
    null;

  let resolvedLord = String(lordEntry?.characterName || '').trim();
  const lookupUserId = String(lordEntry?.userId || actorId || '').trim();

  if (!resolvedLord && lookupUserId && isDatabaseReady()) {
    try {
      const sheet = await CharacterSheet.findActiveByUser(guildId, lookupUserId);
      if (sheet && String(sheet.houseId) === String(house.id) && sheet.identity?.name?.trim()) {
        resolvedLord = sheet.identity.name.trim();
      }
    } catch {
      // ignore sheet lookup failure and fallback to house.lord
    }
  }

  if (!resolvedLord) {
    resolvedLord = String(house.lord || '').trim();
  }

  return { ...hierarchy, resolvedLord };
}

async function refreshHouseManagementBoard(client, guildId, house, record, allHouses = null, { actorId = '', config = null } = {}) {
  if (!client) return { updated: false, created: false };

  const houses = allHouses || (await listRpHouses(guildId));
  const ident = await resolveAutomaticIdentification(guildId, house, houses, actorId);
  const content = formatHouseManagementSheet(house, record, ident).slice(0, 2000);

  if (record?.boardChannelId && record?.boardMessageId) {
    try {
      const channel = await client.channels.fetch(record.boardChannelId).catch(() => null);
      if (channel?.isTextBased?.()) {
        if (channel.isThread?.() && channel.archived) {
          await channel.setArchived(false).catch(() => {});
        }
        const message = await channel.messages.fetch(record.boardMessageId).catch(() => null);
        if (message) {
          await message.edit({ content });
          return { updated: true, created: false, channelId: channel.id, messageId: message.id };
        }
      }
    } catch {
      // Fallback to auto-creating a thread if configured
    }
  }

  const guildConfig = config || (await getGuildRpConfig(guildId));
  if (!guildConfig?.houseManagementChannelId) {
    return { updated: false, created: false, missingChannel: true };
  }

  try {
    const parent = await client.channels.fetch(guildConfig.houseManagementChannelId).catch(() => null);
    if (!parent?.threads?.create) {
      return {
        updated: false,
        created: false,
        error: `O canal configurado em \`chat_gestao_casas\` (<#${guildConfig.houseManagementChannelId}>) não suporta criação de tópicos.`,
      };
    }

    const threadName = `${house.name}${house.seat ? ` — ${house.seat}` : ''}`.slice(0, 100);
    let thread;
    let messageId = '';

    if (parent.type === ChannelType.GuildForum || parent.type === ChannelType.GuildMedia) {
      thread = await parent.threads.create({
        name: threadName,
        autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
        message: { content },
        reason: `Tópico de gestão criado automaticamente para ${house.name}`,
      });
      const starter = await thread.fetchStarterMessage().catch(() => null);
      messageId = starter?.id || thread.id;
    } else {
      thread = await parent.threads.create({
        name: threadName,
        type: ChannelType.PublicThread,
        autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
        reason: `Tópico de gestão criado automaticamente para ${house.name}`,
      });
      const posted = await thread.send({ content });
      await posted.pin().catch(() => {});
      messageId = posted.id;
    }

    if (actorId) {
      await thread.members.add(String(actorId)).catch(() => {});
    }

    await saveHouseManagementRecord(guildId, house.id, {
      ...record,
      boardChannelId: thread.id,
      boardMessageId: messageId,
      updatedBy: actorId ? String(actorId) : record.updatedBy,
    });

    await writeAuditLog(client, guildId, {
      actorId: actorId || 'system',
      houseId: house.id,
      action: 'HOUSE_MGMT_THREAD_CREATED',
      summary: `Tópico de gestão de **${house.name}** criado automaticamente em <#${thread.id}>${actorId ? ` por <@${actorId}>` : ''}.`,
    });

    return { updated: true, created: true, channelId: thread.id, messageId };
  } catch (error) {
    return {
      updated: false,
      created: false,
      error: `Não foi possível criar o tópico em <#${guildConfig.houseManagementChannelId}>: ${error.message || error}`,
    };
  }
}

async function ensureHouseManagementThread({ client, guildId, house, actorId, config = null, allHouses = null }) {
  return withKeyLock(`house-mgmt:${guildId}:${house.id}`, async () => {
    const current = await getHouseManagementRecord(guildId, house.id);
    const board = await refreshHouseManagementBoard(client, guildId, house, current, allHouses, {
      actorId,
      config,
    });
    const refreshed = board.created ? await getHouseManagementRecord(guildId, house.id) : current;
    return { record: refreshed, board };
  });
}

async function buildFormattedSheetForHouse(guildId, house, allHouses = null, actorId = '') {
  const [record, houses] = await Promise.all([
    getHouseManagementRecord(guildId, house.id),
    allHouses ? Promise.resolve(allHouses) : listRpHouses(guildId),
  ]);
  const ident = await resolveAutomaticIdentification(guildId, house, houses, actorId);
  return {
    record,
    metrics: computeHouseMetrics(record, house),
    content: formatHouseManagementSheet(house, record, ident),
  };
}

async function publishHouseManagementBoard({ client, guildId, house, channel, actorId, allHouses = null }) {
  return withKeyLock(`house-mgmt:${guildId}:${house.id}`, async () => {
    const houses = allHouses || (await listRpHouses(guildId));
    const current = await getHouseManagementRecord(guildId, house.id);
    const hierarchy = getDefaultHierarchyLabels(house, houses);
    const content = formatHouseManagementSheet(house, current, hierarchy).slice(0, 2000);

    const posted = await channel.send({ content });
    const saved = await saveHouseManagementRecord(guildId, house.id, {
      ...current,
      boardChannelId: channel.id,
      boardMessageId: posted.id,
      updatedBy: String(actorId),
    });

    await writeAuditLog(client, guildId, {
      actorId,
      houseId: house.id,
      action: 'HOUSE_MGMT_PUBLISH',
      summary: `<@${actorId}> publicou a ficha de gestão de **${house.name}** em <#${channel.id}>.`,
    });

    return { record: saved, message: posted, content };
  });
}

async function updateHouseIdentification({
  client,
  guildId,
  house,
  actorId,
  sede,
  lorde,
  suserano,
  vassalos,
  isentoTributo,
  allHouses = null,
}) {
  return withKeyLock(`house-mgmt:${guildId}:${house.id}`, async () => {
    let nextHouse = house;
    if (sede !== undefined || lorde !== undefined) {
      nextHouse = await updateRpHouse(
        house.id,
        {
          name: house.name,
          lord: lorde !== undefined ? String(lorde).trim().slice(0, 80) : house.lord,
          motto: house.motto,
          seat: sede !== undefined ? String(sede).trim().slice(0, 80) : house.seat,
          regionId: house.regionId,
          locationId: house.locationId,
          crestUrl: house.crestUrl,
          playable: house.playable,
          sovereign: house.sovereign,
          isRoyal: house.isRoyal,
          noLord: house.noLord,
          requiresApproval: house.requiresApproval,
          roleId: house.roleId,
          maxSlots: house.maxSlots,
          description: house.description,
          previousLords: house.previousLords,
          familyTree: house.familyTree,
        },
        guildId,
      );
    }

    const current = await getHouseManagementRecord(guildId, house.id);
    const next = await saveHouseManagementRecord(guildId, house.id, {
      ...current,
      suserano: suserano !== undefined ? String(suserano).trim().slice(0, 120) : current.suserano,
      vassalos: vassalos !== undefined ? String(vassalos).trim().slice(0, 400) : current.vassalos,
      isentoTributo: isentoTributo !== undefined ? Boolean(isentoTributo) : current.isentoTributo,
      updatedBy: String(actorId),
    });

    const houses = allHouses || (await listRpHouses(guildId));
    const board = await refreshHouseManagementBoard(client, guildId, nextHouse, next, houses, { actorId });
    const hierarchy = getDefaultHierarchyLabels(nextHouse, houses);

    await writeAuditLog(client, guildId, {
      actorId,
      houseId: house.id,
      action: 'HOUSE_MGMT_ID',
      summary: `<@${actorId}> atualizou a identificação de **${nextHouse.name}**.`,
    });

    return {
      house: nextHouse,
      record: next,
      board,
      content: formatHouseManagementSheet(nextHouse, next, hierarchy),
    };
  });
}

async function updateHouseAttributes({ client, guildId, house, actorId, patch, allHouses = null }) {
  return withKeyLock(`house-mgmt:${guildId}:${house.id}`, async () => {
    const current = await getHouseManagementRecord(guildId, house.id);
    const candidate = normalizeRecord({ ...current, ...patch, updatedBy: String(actorId) }, guildId, house.id);

    if (candidate.poder > candidate.populacao) {
      throw Object.assign(
        new Error(
          `Regra de Sistemas → Casas: **Poder (${candidate.poder})** não pode ultrapassar **População (${candidate.populacao})**.`,
        ),
        { status: 400 },
      );
    }

    const metrics = computeHouseMetrics(candidate, house);
    if (metrics.totalTropas > metrics.capacidadeMilitar) {
      throw Object.assign(
        new Error(
          `O efetivo atual (**${formatInt(metrics.totalTropas)}** soldados) excede a nova capacidade militar (**${formatInt(metrics.capacidadeMilitar)}** soldados). Reduza as tropas antes de diminuir Poder/População.`,
        ),
        { status: 400 },
      );
    }

    const saved = await saveHouseManagementRecord(guildId, house.id, candidate);
    const houses = allHouses || (await listRpHouses(guildId));
    const board = await refreshHouseManagementBoard(client, guildId, house, saved, houses, { actorId });
    const ident = await resolveAutomaticIdentification(guildId, house, houses, actorId);

    await writeAuditLog(client, guildId, {
      actorId,
      houseId: house.id,
      action: 'HOUSE_MGMT_ATTRS',
      summary: `<@${actorId}> atualizou atributos de **${house.name}** (Total: ${metrics.totalAtributos}/${HOUSE_INITIAL_POINTS_BUDGET}).`,
    });

    return {
      record: saved,
      metrics,
      board,
      content: formatHouseManagementSheet(house, saved, ident),
    };
  });
}

async function investHouseAttribute({
  client,
  guildId,
  house,
  actorId,
  attributeKey,
  points,
  deductTreasury = true,
  allHouses = null,
}) {
  return withKeyLock(`house-mgmt:${guildId}:${house.id}`, async () => {
    const current = await getHouseManagementRecord(guildId, house.id);
    const calc = calculateInvestmentCost(attributeKey, current[attributeKey], points);
    const nextAttrs = { ...current, [attributeKey]: calc.end };

    if (nextAttrs.poder > nextAttrs.populacao) {
      throw Object.assign(
        new Error(
          `Regra de Sistemas → Casas: **Poder (${nextAttrs.poder})** não pode ultrapassar **População (${nextAttrs.populacao})**. Invista em População primeiro.`,
        ),
        { status: 400 },
      );
    }

    if (deductTreasury && current.tesouro < calc.totalCost) {
      throw Object.assign(
        new Error(
          `Tesouro insuficiente para investir +${points} em **${ATTRIBUTE_LABELS[attributeKey]}**: custo de **${formatGold(calc.totalCost)}**, saldo atual de **${formatGold(current.tesouro)}**.`,
        ),
        { status: 400 },
      );
    }

    const saved = await saveHouseManagementRecord(guildId, house.id, {
      ...nextAttrs,
      tesouro: deductTreasury ? current.tesouro - calc.totalCost : current.tesouro,
      updatedBy: String(actorId),
    });

    const houses = allHouses || (await listRpHouses(guildId));
    const board = await refreshHouseManagementBoard(client, guildId, house, saved, houses, { actorId });
    const ident = await resolveAutomaticIdentification(guildId, house, houses, actorId);

    await writeAuditLog(client, guildId, {
      actorId,
      houseId: house.id,
      action: 'HOUSE_MGMT_INVEST',
      summary: `<@${actorId}> investiu +${points} em **${ATTRIBUTE_LABELS[attributeKey]}** (${calc.start} → ${calc.end}) de **${house.name}** por ${formatGold(calc.totalCost)}.`,
    });

    return {
      record: saved,
      investment: calc,
      board,
      content: formatHouseManagementSheet(house, saved, ident),
    };
  });
}

async function updateHouseTroops({ client, guildId, house, actorId, patch, allHouses = null }) {
  return withKeyLock(`house-mgmt:${guildId}:${house.id}`, async () => {
    const current = await getHouseManagementRecord(guildId, house.id);
    const candidate = normalizeRecord({ ...current, ...patch, updatedBy: String(actorId) }, guildId, house.id);
    const metrics = computeHouseMetrics(candidate, house);

    if (metrics.totalTropas > metrics.capacidadeMilitar) {
      throw Object.assign(
        new Error(
          `O efetivo total (**${formatInt(metrics.totalTropas)}** soldados) ultrapassa a capacidade militar da Casa (**${formatInt(metrics.capacidadeMilitar)}** soldados, definida por \`min(POD, POP) × 1.000\`).`,
        ),
        { status: 400 },
      );
    }

    const saved = await saveHouseManagementRecord(guildId, house.id, candidate);
    const houses = allHouses || (await listRpHouses(guildId));
    const board = await refreshHouseManagementBoard(client, guildId, house, saved, houses, { actorId });
    const ident = await resolveAutomaticIdentification(guildId, house, houses, actorId);

    await writeAuditLog(client, guildId, {
      actorId,
      houseId: house.id,
      action: 'HOUSE_MGMT_TROOPS',
      summary: `<@${actorId}> atualizou forças militares de **${house.name}** (Mob: ${formatInt(metrics.totalMobilizado)} / Não mob: ${formatInt(metrics.totalNaoMobilizado)} / Navios: ${formatInt(saved.navios)}).`,
    });

    return {
      record: saved,
      metrics,
      board,
      content: formatHouseManagementSheet(house, saved, ident),
    };
  });
}

async function mobilizeHouseTroops({ client, guildId, house, actorId, troopType, action, quantity, allHouses = null }) {
  const TROOP_FIELD_MAP = {
    infantaria: ['infantariaMob', 'infantariaNaoMob', 'Infantaria'],
    arqueiros: ['arqueirosMob', 'arqueirosNaoMob', 'Arqueiros'],
    cavalaria: ['cavalariaMob', 'cavalariaNaoMob', 'Cavalaria'],
    marinheiros: ['marinheirosMob', 'marinheirosNaoMob', 'Marinheiros'],
  };
  const spec = TROOP_FIELD_MAP[troopType];
  if (!spec) {
    throw Object.assign(new Error('Tipo de tropa inválido.'), { status: 400 });
  }
  const qty = Math.floor(Number(quantity));
  if (!Number.isFinite(qty) || qty <= 0) {
    throw Object.assign(new Error('Informe uma quantidade positiva de soldados.'), { status: 400 });
  }
  const [mobKey, naoMobKey, label] = spec;

  return withKeyLock(`house-mgmt:${guildId}:${house.id}`, async () => {
    const current = await getHouseManagementRecord(guildId, house.id);
    const next = { ...current, updatedBy: String(actorId) };

    if (action === 'mobilizar') {
      if (current[naoMobKey] < qty) {
        throw Object.assign(
          new Error(
            `**${label}** não mobilizada insuficiente: disponível **${formatInt(current[naoMobKey])}**, solicitado **${formatInt(qty)}**.`,
          ),
          { status: 400 },
        );
      }
      next[naoMobKey] = current[naoMobKey] - qty;
      next[mobKey] = current[mobKey] + qty;
    } else if (action === 'desmobilizar') {
      if (current[mobKey] < qty) {
        throw Object.assign(
          new Error(
            `**${label}** mobilizada insuficiente: disponível **${formatInt(current[mobKey])}**, solicitado **${formatInt(qty)}**.`,
          ),
          { status: 400 },
        );
      }
      next[mobKey] = current[mobKey] - qty;
      next[naoMobKey] = current[naoMobKey] + qty;
    } else {
      throw Object.assign(new Error('Ação inválida (use mobilizar ou desmobilizar).'), { status: 400 });
    }

    const saved = await saveHouseManagementRecord(guildId, house.id, next);
    const houses = allHouses || (await listRpHouses(guildId));
    const board = await refreshHouseManagementBoard(client, guildId, house, saved, houses, { actorId });
    const hierarchy = getDefaultHierarchyLabels(house, houses);

    await writeAuditLog(client, guildId, {
      actorId,
      houseId: house.id,
      action: 'HOUSE_MGMT_MOBILIZE',
      summary: `<@${actorId}> executou **${action}** em ${formatInt(qty)} de ${label} em **${house.name}**.`,
    });

    return {
      record: saved,
      board,
      content: formatHouseManagementSheet(house, saved, hierarchy),
    };
  });
}

async function updateHouseEconomy({
  client,
  guildId,
  house,
  actorId,
  tesouro,
  somarTesouro,
  tributosRecebidos,
  tributosPagosManual,
  bloqueioNaval,
  allHouses = null,
}) {
  return withKeyLock(`house-mgmt:${guildId}:${house.id}`, async () => {
    const current = await getHouseManagementRecord(guildId, house.id);
    let nextTesouro = current.tesouro;
    if (tesouro !== undefined) nextTesouro = Math.round(Number(tesouro));
    if (somarTesouro !== undefined) nextTesouro += Math.round(Number(somarTesouro));

    let nextTributosPagosManual = current.tributosPagosManual;
    if (tributosPagosManual !== undefined) {
      nextTributosPagosManual = tributosPagosManual < 0 ? null : Math.round(Number(tributosPagosManual));
    }

    const saved = await saveHouseManagementRecord(guildId, house.id, {
      ...current,
      tesouro: nextTesouro,
      tributosRecebidos:
        tributosRecebidos !== undefined ? Math.max(0, Math.round(Number(tributosRecebidos))) : current.tributosRecebidos,
      tributosPagosManual: nextTributosPagosManual,
      bloqueioNaval: bloqueioNaval !== undefined ? Boolean(bloqueioNaval) : current.bloqueioNaval,
      updatedBy: String(actorId),
    });

    const houses = allHouses || (await listRpHouses(guildId));
    const board = await refreshHouseManagementBoard(client, guildId, house, saved, houses, { actorId });
    const ident = await resolveAutomaticIdentification(guildId, house, houses, actorId);

    await writeAuditLog(client, guildId, {
      actorId,
      houseId: house.id,
      action: 'HOUSE_MGMT_ECONOMY',
      summary: `<@${actorId}> atualizou a economia de **${house.name}** (Tesouro: ${formatGold(saved.tesouro)}).`,
    });

    return {
      record: saved,
      metrics: computeHouseMetrics(saved, house),
      board,
      content: formatHouseManagementSheet(house, saved, ident),
    };
  });
}

async function closeHouseWeek({ client, guildId, house, actorId, applyDebtPenalty = true, allHouses = null }) {
  return withKeyLock(`house-mgmt:${guildId}:${house.id}`, async () => {
    const current = await getHouseManagementRecord(guildId, house.id);
    const metrics = computeHouseMetrics(current, house);
    const nextTesouro = current.tesouro + metrics.saldoSemanal;
    const nextNegativeWeeks = nextTesouro < 0 ? current.semanasNegativas + 1 : 0;
    const lostInfluence =
      applyDebtPenalty && nextNegativeWeeks >= 2 ? Math.min(current.influencia, DEBT_INFLUENCE_PENALTY) : 0;

    const saved = await saveHouseManagementRecord(guildId, house.id, {
      ...current,
      tesouro: nextTesouro,
      semanasNegativas: nextNegativeWeeks,
      influencia: Math.max(0, current.influencia - lostInfluence),
      updatedBy: String(actorId),
    });

    const houses = allHouses || (await listRpHouses(guildId));
    const board = await refreshHouseManagementBoard(client, guildId, house, saved, houses, { actorId });
    const ident = await resolveAutomaticIdentification(guildId, house, houses, actorId);

    await writeAuditLog(client, guildId, {
      actorId,
      houseId: house.id,
      action: 'HOUSE_MGMT_CLOSE_WEEK',
      summary: `<@${actorId}> fechou a semana de **${house.name}** (Saldo: ${formatGold(metrics.saldoSemanal, { signed: true })}; Tesouro: ${formatGold(nextTesouro)}${lostInfluence ? `; −${lostInfluence} INF por dívida` : ''}).`,
    });

    return {
      record: saved,
      saldoAplicado: metrics.saldoSemanal,
      lostInfluence,
      semanasNegativas: nextNegativeWeeks,
      board,
      content: formatHouseManagementSheet(house, saved, ident),
    };
  });
}

async function applyHouseManagementForm({
  client,
  guildId,
  house,
  actorId,
  formFields,
  config = null,
  allHouses = null,
}) {
  return withKeyLock(`house-mgmt:${guildId}:${house.id}`, async () => {
    const current = await getHouseManagementRecord(guildId, house.id);
    const parsed = parseHouseManagementForm(formFields, current, house);

    const nextAttrs = { ...parsed.attrs };
    let nextTesouro = parsed.economia.tesouro;
    const investmentSummary = [];

    for (const inv of parsed.investments) {
      const calc = calculateInvestmentCost(inv.attributeKey, nextAttrs[inv.attributeKey], inv.points);
      nextAttrs[inv.attributeKey] = calc.end;
      if (nextTesouro < calc.totalCost) {
        throw Object.assign(
          new Error(
            `Tesouro insuficiente para investir +${inv.points} em **${ATTRIBUTE_LABELS[inv.attributeKey]}**: custo de **${formatGold(calc.totalCost)}**, saldo disponível **${formatGold(nextTesouro)}**.`,
          ),
          { status: 400 },
        );
      }
      nextTesouro -= calc.totalCost;
      investmentSummary.push(
        `+${inv.points} ${ATTRIBUTE_LABELS[inv.attributeKey]} (${calc.start}→${calc.end}, ${formatGold(calc.totalCost)})`,
      );
    }

    if (nextAttrs.poder > nextAttrs.populacao) {
      throw Object.assign(
        new Error(
          `Regra de Sistemas → Casas: **Poder (${nextAttrs.poder})** não pode ultrapassar **População (${nextAttrs.populacao})**.`,
        ),
        { status: 400 },
      );
    }

    const candidate = normalizeRecord(
      {
        ...current,
        suserano: parsed.identificacao.suserano,
        vassalos: parsed.identificacao.vassalos,
        isentoTributo: parsed.identificacao.isentoTributo,
        ...nextAttrs,
        ...parsed.troops,
        tesouro: nextTesouro,
        tributosRecebidos: parsed.economia.tributosRecebidos,
        tributosPagosManual: parsed.economia.tributosPagosManual,
        bloqueioNaval: parsed.economia.bloqueioNaval,
        updatedBy: String(actorId),
      },
      guildId,
      house.id,
    );

    const metrics = computeHouseMetrics(candidate, house);
    if (metrics.totalTropas > metrics.capacidadeMilitar) {
      throw Object.assign(
        new Error(
          `O efetivo total (**${formatInt(metrics.totalTropas)}** soldados) ultrapassa a capacidade militar da Casa (**${formatInt(metrics.capacidadeMilitar)}** soldados, definida por \`min(POD, POP) × 1.000\`).`,
        ),
        { status: 400 },
      );
    }

    let nextHouse = house;
    const seatChanged = parsed.identificacao.sede !== (house.seat || '');
    const lordChanged = !house.noLord && parsed.identificacao.lorde !== (house.lord || '');
    if (seatChanged || lordChanged) {
      nextHouse = await updateRpHouse(
        house.id,
        {
          name: house.name,
          lord: lordChanged ? parsed.identificacao.lorde : house.lord,
          motto: house.motto,
          seat: seatChanged ? parsed.identificacao.sede : house.seat,
          regionId: house.regionId,
          locationId: house.locationId,
          crestUrl: house.crestUrl,
          playable: house.playable,
          sovereign: house.sovereign,
          isRoyal: house.isRoyal,
          noLord: house.noLord,
          requiresApproval: house.requiresApproval,
          roleId: house.roleId,
          maxSlots: house.maxSlots,
          description: house.description,
          previousLords: house.previousLords,
          familyTree: house.familyTree,
        },
        guildId,
      );
    }

    const saved = await saveHouseManagementRecord(guildId, house.id, candidate);
    const houses = allHouses || (await listRpHouses(guildId));
    const board = await refreshHouseManagementBoard(client, guildId, nextHouse, saved, houses, {
      actorId,
      config,
    });
    const hierarchy = getDefaultHierarchyLabels(nextHouse, houses);

    await writeAuditLog(client, guildId, {
      actorId,
      houseId: house.id,
      action: 'HOUSE_MGMT_FORM',
      summary: `<@${actorId}> atualizou a gestão de **${nextHouse.name}** via formulário (Atributos: ${metrics.totalAtributos}/${HOUSE_INITIAL_POINTS_BUDGET}; Tesouro: ${formatGold(saved.tesouro)}${investmentSummary.length ? `; Investimento: ${investmentSummary.join(', ')}` : ''}).`,
    });

    return {
      house: nextHouse,
      record: saved,
      metrics,
      investmentSummary,
      board,
      content: formatHouseManagementSheet(nextHouse, saved, hierarchy),
    };
  });
}

module.exports = {
  checkSovereignAuthorization,
  getDefaultHierarchyLabels,
  resolveAutomaticIdentification,
  resolveHouseForMember,
  getHouseManagementRecord,
  buildFormattedSheetForHouse,
  ensureHouseManagementThread,
  publishHouseManagementBoard,
  refreshHouseManagementBoard,
  applyHouseManagementForm,
  updateHouseIdentification,
  updateHouseAttributes,
  investHouseAttribute,
  updateHouseTroops,
  mobilizeHouseTroops,
  updateHouseEconomy,
  closeHouseWeek,
};
