const fs = require('node:fs');
const path = require('node:path');
const {
  ChannelType,
  ThreadAutoArchiveDuration,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');
const { isDatabaseReady } = require('../config/database');
const { RpHouseManagement } = require('../models/RpHouseManagement');
const { CharacterSheet } = require('../models/CharacterSheet');
const { listRpHouses } = require('./rpHouses');
const { getGuildRpConfig, writeAuditLog } = require('./rpConfigService');
const { getSaoPauloParts } = require('./exportSchedule');
const { withKeyLock } = require('./rpMutex');
const {
  HOUSE_INITIAL_POINTS_BUDGET,
  isCrownAppanageHouse,
  getHouseInitialPointsBudget,
  INITIAL_TREASURY_WEEKS,
  MIN_TREASURY_LIMIT,
  LOW_TREASURY_WARNING_THRESHOLD,
  LOW_TREASURY_WARNING_TEXT,
  MAX_WEEKLY_INVESTMENT_POINTS,
  TRIBUTE_RATE,
  SHIP_ACQUISITION_COST,
  DEBT_INFLUENCE_PENALTY,
  ATTRIBUTE_LABELS,
  computeBaseRevenue,
  calculateInvestmentCost,
  computeHouseMetrics,
  formatInt,
  formatGold,
  formatHouseManagementSheet,
  buildHouseWizardEmbedAndComponents,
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
    investedPoints: 0,
    debtPenaltyPoints: 0,
    weeklyInvestedPoints: 0,
    staffBonusPoints: 0,
    initialSubmitted: false,
    initialValidated: false,
    wizardStep: 'identificacao',
    weekNumber: 1,
    previousWeekSnapshot: null,
    lastWeeklyCloseKey: '',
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
    investedPoints: Math.max(0, Math.round(Number(raw.investedPoints) || 0)),
    debtPenaltyPoints: Math.max(0, Math.round(Number(raw.debtPenaltyPoints) || 0)),
    weeklyInvestedPoints: Math.max(0, Math.min(MAX_WEEKLY_INVESTMENT_POINTS, Math.round(Number(raw.weeklyInvestedPoints) || 0))),
    staffBonusPoints: Math.round(Number(raw.staffBonusPoints) || 0),
    initialSubmitted: Boolean(raw.initialSubmitted),
    initialValidated: Boolean(raw.initialValidated),
    wizardStep: String(raw.wizardStep || 'identificacao'),
    weekNumber: Math.max(1, Math.round(Number(raw.weekNumber) || 1)),
    previousWeekSnapshot:
      raw.previousWeekSnapshot && typeof raw.previousWeekSnapshot === 'object' ? raw.previousWeekSnapshot : null,
    lastWeeklyCloseKey: String(raw.lastWeeklyCloseKey ?? ''),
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
      blockedByRegisteredLord: registeredLordId,
      reason: `Apenas o soberano registrado de **${house.name}** (<@${registeredLordId}>) pode editar esta gestão.`,
    };
  }

  return { ok: true };
}

async function isRegisteredLordStillHoldingRoles(guild, house, config, registeredLordId) {
  if (!guild || !registeredLordId) return true;
  const leaderTitle = house.isRoyal ? 'Rei/Rainha' : 'Soberano/Soberana';
  const requiredLeaderRoleId = String(config?.titleRoles?.[leaderTitle] || '').trim();
  const houseRoleId = String(house.roleId || '').trim();
  if (!requiredLeaderRoleId || !houseRoleId) return true;

  const prevMember =
    guild.members?.cache?.get(registeredLordId) ||
    (guild.members?.fetch ? await guild.members.fetch(registeredLordId).catch(() => null) : null);
  if (!prevMember) return false;
  const prevRoles = getMemberRoleIdSet(prevMember);
  return prevRoles.has(houseRoleId) && prevRoles.has(requiredLeaderRoleId);
}

async function verifySovereignAuthorization({ guild, userId, memberRoleIds, house, config }) {
  const base = checkSovereignAuthorization({ userId, memberRoleIds, house, config });
  if (base.ok || !base.blockedByRegisteredLord || !guild) return base;

  const stillActive = await isRegisteredLordStillHoldingRoles(guild, house, config, base.blockedByRegisteredLord);
  if (!stillActive) {
    return { ok: true, supersededPreviousLordId: base.blockedByRegisteredLord };
  }
  return base;
}

function isStaffOrApproverMember(member, config) {
  if (!member) return false;
  if (
    member.permissions?.has?.(PermissionFlagsBits.Administrator) ||
    member.permissions?.has?.(PermissionFlagsBits.ManageGuild)
  ) {
    return true;
  }
  const approverRoleId = String(config?.approverRoleId || '').trim();
  if (!approverRoleId) return false;
  return getMemberRoleIdSet(member).has(approverRoleId);
}

function hasHousePlayers(house) {
  const active = Array.isArray(house?.activeMembers) ? house.activeMembers.length : 0;
  const pending = Array.isArray(house?.pendingMembers) ? house.pendingMembers.length : 0;
  const occupied = Number(house?.occupiedCount) || 0;
  return active > 0 || pending > 0 || occupied > 0;
}

function getDirectPlayableVassals(house, allHouses = []) {
  if (!house) return [];
  if (house.isRoyal) {
    return allHouses.filter((h) => {
      if (!h.playable || !hasHousePlayers(h) || h.id === house.id) return false;
      if (h.sovereign && !h.isRoyal) return true;
      if (isCrownAppanageHouse(h)) return true;
      return house.regionId && house.regionId !== 'none' && h.regionId === house.regionId && !h.sovereign;
    });
  }
  if (house.sovereign && house.regionId && house.regionId !== 'none') {
    return allHouses.filter(
      (h) =>
        h.regionId === house.regionId &&
        h.playable &&
        hasHousePlayers(h) &&
        !h.sovereign &&
        !isCrownAppanageHouse(h) &&
        h.id !== house.id,
    );
  }
  return [];
}

function getDirectOverlordHouse(house, allHouses = []) {
  if (!house || house.isRoyal) return null;
  if (house.sovereign || isCrownAppanageHouse(house)) {
    return allHouses.find((h) => h.isRoyal && h.id !== house.id) || null;
  }
  if (house.regionId && house.regionId !== 'none') {
    return allHouses.find((h) => h.regionId === house.regionId && h.sovereign && h.id !== house.id) || null;
  }
  return null;
}

function getDefaultHierarchyLabels(house, allHouses = []) {
  const overlord = getDirectOverlordHouse(house, allHouses);
  let defaultSuserano = '';
  if (house.isRoyal) {
    defaultSuserano = 'Nenhum (Coroa)';
  } else if (house.sovereign || isCrownAppanageHouse(house)) {
    defaultSuserano = overlord ? `${overlord.name} (Coroa)` : 'Coroa';
  } else if (overlord) {
    defaultSuserano = overlord.name;
  }

  const directVassals = getDirectPlayableVassals(house, allHouses);
  const defaultVassalos = directVassals.length > 0 ? directVassals.map((h) => h.name).join(', ') : '';

  return { defaultSuserano, defaultVassalos };
}

function isMemberOfHouse(userId, memberRoleIds, house) {
  if (!house) return false;
  const uid = String(userId || '');
  const active = Array.isArray(house.activeMembers) ? house.activeMembers : [];
  const pending = Array.isArray(house.pendingMembers) ? house.pendingMembers : [];
  if (active.some((m) => String(m?.userId) === uid) || pending.some((m) => String(m?.userId) === uid)) {
    return true;
  }
  return Boolean(house.roleId && memberRoleIds.has(String(house.roleId)));
}

async function resolveHouseForMember({ guildId, userId, member, requestedHouseId = '', requireEdit = false }) {
  const [allHouses, config] = await Promise.all([listRpHouses(guildId), getGuildRpConfig(guildId)]);
  const memberRoleIds = getMemberRoleIdSet(member);
  const isStaff = isStaffOrApproverMember(member, config);

  let house = null;
  if (requestedHouseId) {
    house =
      allHouses.find((h) => String(h.id) === String(requestedHouseId)) ||
      allHouses.find((h) => h.name.toLowerCase() === String(requestedHouseId).trim().toLowerCase()) ||
      null;
    if (!house) {
      throw Object.assign(new Error('Casa não encontrada. Selecione uma opção da lista.'), { status: 404 });
    }
    if (!requireEdit && !isStaff && !isMemberOfHouse(userId, memberRoleIds, house)) {
      throw Object.assign(
        new Error('Acesso negado: você só pode visualizar a gestão da sua própria Casa.'),
        { status: 403 },
      );
    }
  } else {
    const guild = member?.guild || null;
    const authorizedHouses = [];
    for (const h of allHouses) {
      const auth = await verifySovereignAuthorization({ guild, userId, memberRoleIds, house: h, config });
      if (auth.ok) authorizedHouses.push(h);
    }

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
          new Error(
            isStaff
              ? 'Informe o campo `casa` para visualizar a gestão da Casa desejada.'
              : 'Você não pertence a nenhuma Casa no momento. Só é possível visualizar a gestão da sua própria Casa.',
          ),
          { status: isStaff ? 400 : 403 },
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
    const auth = await verifySovereignAuthorization({
      guild: member?.guild || null,
      userId,
      memberRoleIds,
      house,
      config,
    });
    if (!auth.ok) {
      throw Object.assign(new Error(auth.reason), { status: 403 });
    }
  }

  return { house, allHouses, config };
}

async function listGuildManagementMap(guildId) {
  const map = new Map();
  if (!isDatabaseReady()) {
    const prefix = `${String(guildId)}:`;
    for (const [k, val] of memoryStore.entries()) {
      if (k.startsWith(prefix) && val?.houseId) {
        map.set(String(val.houseId), normalizeRecord(val, guildId, val.houseId));
      }
    }
    return map;
  }
  const rows = await RpHouseManagement.listByGuild(guildId);
  for (const row of rows) {
    map.set(String(row.houseId), normalizeRecord(row, guildId, row.houseId));
  }
  return map;
}

function computeAutoReceivedTributes(house, allHouses, mgmtByHouseId) {
  const directVassals = getDirectPlayableVassals(house, allHouses);
  let total = 0;
  for (const vassal of directVassals) {
    const rec = mgmtByHouseId.get(String(vassal.id));
    if (!rec) continue;
    if (vassal.isRoyal || rec.isentoTributo) continue;
    const base = computeBaseRevenue(rec.riqueza, rec.bloqueioNaval);
    total += Math.round(base * TRIBUTE_RATE);
  }
  return total;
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

function getExpectedAttributeBudget(record, house = null) {
  const base = house ? getHouseInitialPointsBudget(house) : HOUSE_INITIAL_POINTS_BUDGET;
  const invested = Math.max(0, Math.round(Number(record?.investedPoints) || 0));
  const debtPenalty = Math.max(0, Math.round(Number(record?.debtPenaltyPoints) || 0));
  const staffBonus = Math.round(Number(record?.staffBonusPoints) || 0);
  return Math.max(0, base + invested + staffBonus - debtPenalty);
}

function assertTreasuryAboveFloor({ record, metrics, house, isInitialPhase = !record.initialValidated }) {
  const directBalance = metrics.arrecadacaoBase - metrics.manutencaoMilitar;
  const projectedTreasury = isInitialPhase
    ? metrics.saldoSemanal * INITIAL_TREASURY_WEEKS
    : record.tesouro + metrics.saldoSemanal;

  if (directBalance < MIN_TREASURY_LIMIT || metrics.saldoSemanal < MIN_TREASURY_LIMIT || projectedTreasury < MIN_TREASURY_LIMIT) {
    const worst = Math.min(directBalance, metrics.saldoSemanal, projectedTreasury);
    throw Object.assign(
      new Error(
        `Operação vetada para **${house.name}**: o balanço/tesouro projetado (**${formatGold(worst)}**) ficaria abaixo do limite mínimo permitido de **${formatGold(MIN_TREASURY_LIMIT)}**. Reduza tropas/navios ou aumente Riqueza.`,
      ),
      { status: 400 },
    );
  }

  return {
    projectedTreasury,
    lowTreasuryWarning: projectedTreasury <= LOW_TREASURY_WARNING_THRESHOLD,
  };
}

function formatAttributeBreakdownLine(rec) {
  return `DEF ${rec.defesa} + INF ${rec.influencia} + LEI ${rec.lei} + POD ${rec.poder} + POP ${rec.populacao} + RIQ ${rec.riqueza} + TER ${rec.terras}`;
}

async function resolveAutomaticIdentification(guildId, house, allHouses = [], actorId = '') {
  const hierarchy = getDefaultHierarchyLabels(house, allHouses);
  if (house.noLord) {
    return { ...hierarchy, resolvedLord: 'Sem Lorde' };
  }

  const cleanActorId = actorId && actorId !== 'system' ? String(actorId).trim() : '';
  const active = Array.isArray(house.activeMembers) ? house.activeMembers : [];
  const pending = Array.isArray(house.pendingMembers) ? house.pendingMembers : [];
  const lordEntry =
    active.find((m) => Boolean(m?.isLord)) ||
    pending.find((m) => Boolean(m?.isLord)) ||
    null;

  let resolvedLord = '';

  // Se um novo soberano assumiu por cargo antes da ficha anterior ser arquivada, prioriza a ficha ativa dele na Casa
  if (cleanActorId && (!lordEntry || String(lordEntry.userId) !== cleanActorId)) {
    const actorEntry =
      active.find((m) => String(m?.userId) === cleanActorId) ||
      pending.find((m) => String(m?.userId) === cleanActorId) ||
      null;
    if (actorEntry?.characterName?.trim()) {
      resolvedLord = actorEntry.characterName.trim();
    } else if (isDatabaseReady()) {
      try {
        const sheet = await CharacterSheet.findActiveByUser(guildId, cleanActorId);
        if (sheet && String(sheet.houseId) === String(house.id) && sheet.identity?.name?.trim()) {
          resolvedLord = sheet.identity.name.trim();
        }
      } catch {
        // ignore sheet lookup failure
      }
    }
  }

  if (!resolvedLord) {
    resolvedLord = String(lordEntry?.characterName || '').trim();
  }

  if (!resolvedLord && lordEntry?.userId && isDatabaseReady()) {
    try {
      const sheet = await CharacterSheet.findActiveByUser(guildId, String(lordEntry.userId));
      if (sheet && String(sheet.houseId) === String(house.id) && sheet.identity?.name?.trim()) {
        resolvedLord = sheet.identity.name.trim();
      }
    } catch {
      // ignore sheet lookup failure
    }
  }

  if (!resolvedLord) {
    resolvedLord = String(house.lord || '').trim();
  }

  return { ...hierarchy, resolvedLord };
}

async function getSheetContext(guildId, house, record, allHouses = null, actorId = '', { readOnly = false } = {}) {
  const [houses, mgmtMap] = await Promise.all([
    allHouses ? Promise.resolve(allHouses) : listRpHouses(guildId),
    listGuildManagementMap(guildId),
  ]);
  mgmtMap.set(String(house.id), record);
  const autoTributosRecebidos = computeAutoReceivedTributes(house, houses, mgmtMap);
  const ident = await resolveAutomaticIdentification(guildId, house, houses, actorId);
  const expectedBudget = getExpectedAttributeBudget(record, house);
  const wizard = buildHouseWizardEmbedAndComponents(house, record, {
    ...ident,
    autoTributosRecebidos,
    expectedBudget,
    readOnly,
  });
  const content = formatHouseManagementSheet(house, record, { ...ident, autoTributosRecebidos });
  return {
    houses,
    mgmtMap,
    autoTributosRecebidos,
    ident,
    expectedBudget,
    metrics: wizard.metrics,
    embed: wizard.embed,
    components: wizard.components,
    step: wizard.step,
    content,
  };
}

async function addApproversToPrivateThread(guild, thread, approverRoleId) {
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
      await thread.members.add(member.id).catch(() => {});
    }
  } catch {
    // non-fatal
  }
}

async function refreshOverlordBoardQuietly(client, guildId, house, allHouses) {
  if (!client) return;
  const overlord = getDirectOverlordHouse(house, allHouses);
  if (!overlord) return;
  try {
    const overlordRecord = await getHouseManagementRecord(guildId, overlord.id);
    if (!overlordRecord.boardChannelId || !overlordRecord.boardMessageId) return;
    await refreshHouseManagementBoard(client, guildId, overlord, overlordRecord, allHouses);
  } catch {
    // non-fatal
  }
}

async function refreshHouseManagementBoard(
  client,
  guildId,
  house,
  record,
  allHouses = null,
  { actorId = '', config = null, allowCreate = true } = {},
) {
  if (!client) return { updated: false, created: false };

  const ctx = await getSheetContext(guildId, house, record, allHouses, actorId, { readOnly: false });
  const payload = { content: '', embeds: [ctx.embed], components: ctx.components };

  if (record?.boardChannelId && record?.boardMessageId) {
    try {
      const channel = await client.channels.fetch(record.boardChannelId).catch(() => null);
      if (channel?.isTextBased?.()) {
        if (channel.isThread?.() && channel.archived) {
          await channel.setArchived(false).catch(() => {});
        }
        if (channel.isThread?.() && actorId && actorId !== 'system') {
          await channel.members.add(String(actorId)).catch(() => {});
        }
        const message = await channel.messages.fetch(record.boardMessageId).catch(() => null);
        if (message) {
          await message.edit(payload);
          return { updated: true, created: false, channelId: channel.id, messageId: message.id };
        }
      }
    } catch {
      // Fallback to creating private thread if allowed
    }
  }

  if (!allowCreate) return { updated: false, created: false };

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

    if (parent.type === ChannelType.GuildForum || parent.type === ChannelType.GuildMedia) {
      return {
        updated: false,
        created: false,
        error: `O canal <#${guildConfig.houseManagementChannelId}> é um Fórum e não suporta **tópicos privados**. Configure um canal de texto em \`/configurar-fichas sistema chat_gestao_casas\`.`,
      };
    }

    const threadName = `${house.name}${house.seat ? ` — ${house.seat}` : ''}`.slice(0, 100);
    const thread = await parent.threads.create({
      name: threadName,
      type: ChannelType.PrivateThread,
      invitable: false,
      autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
      reason: `Tópico privado de gestão criado automaticamente para ${house.name}`,
    });
    const posted = await thread.send(payload);
    await posted.pin().catch(() => {});
    const messageId = posted.id;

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
      summary: `Tópico privado de gestão de **${house.name}** criado automaticamente em <#${thread.id}>${actorId ? ` por <@${actorId}>` : ''}.`,
    });

    return { updated: true, created: true, channelId: thread.id, messageId };
  } catch (error) {
    return {
      updated: false,
      created: false,
      error: `Não foi possível criar o tópico privado em <#${guildConfig.houseManagementChannelId}>: ${error.message || error}`,
    };
  }
}

async function setHouseWizardStep({ client, guildId, house, actorId, step, allHouses = null }) {
  const allowed = new Set(['identificacao', 'atributos', 'exercito', 'revisao']);
  if (!allowed.has(step)) {
    throw Object.assign(new Error('Etapa de gestão inválida.'), { status: 400 });
  }

  return withKeyLock(`house-mgmt:${guildId}:${house.id}`, async () => {
    const current = await getHouseManagementRecord(guildId, house.id);
    if (current.initialValidated) {
      throw Object.assign(new Error('Esta Casa já está na etapa de Atualização Semanal.'), { status: 400 });
    }

    if (step === 'exercito' || step === 'revisao') {
      const expectedBudget = getExpectedAttributeBudget(current, house);
      const metrics = computeHouseMetrics(current, house);
      if (metrics.totalAtributos !== expectedBudget || current.poder > current.populacao) {
        const diff = expectedBudget - metrics.totalAtributos;
        throw Object.assign(
          new Error(
            current.poder > current.populacao
              ? `Corrija os atributos antes de avançar: **Poder (${current.poder})** não pode ultrapassar **População (${current.populacao})**.`
              : `Conclua os **${expectedBudget} pontos** em Atributos antes de avançar (atual: **${metrics.totalAtributos}/${expectedBudget}**${diff > 0 ? `, faltam ${diff}` : ''}).`,
          ),
          { status: 400 },
        );
      }
    }

    const saved = await saveHouseManagementRecord(guildId, house.id, {
      ...current,
      wizardStep: step,
      updatedBy: String(actorId),
    });

    const ctx = await getSheetContext(guildId, house, saved, allHouses, actorId, { readOnly: false });
    const board = await refreshHouseManagementBoard(client, guildId, house, saved, ctx.houses, { actorId });
    return { record: saved, board, embed: ctx.embed, components: ctx.components, step: ctx.step };
  });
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

async function buildFormattedSheetForHouse(guildId, house, allHouses = null, actorId = '', { readOnly = true } = {}) {
  const record = await getHouseManagementRecord(guildId, house.id);
  const ctx = await getSheetContext(guildId, house, record, allHouses, actorId, { readOnly });
  return {
    record,
    metrics: ctx.metrics,
    embed: ctx.embed,
    components: ctx.components,
    step: ctx.step,
    content: ctx.content,
    autoTributosRecebidos: ctx.autoTributosRecebidos,
  };
}

async function updateHouseAttributes({ client, guildId, house, actorId, patch, allHouses = null }) {
  return withKeyLock(`house-mgmt:${guildId}:${house.id}`, async () => {
    const current = await getHouseManagementRecord(guildId, house.id);
    if (current.initialValidated) {
      throw Object.assign(
        new Error(
          'A **Ficha Inicial** já foi validada pela Staff.\nPara evoluir atributos use **📈 Investir Semanal** (até 2 pontos/semana em DEF, LEI, POD, POP ou RIQ). Alterações narrativas (como Influência e Terras) são realizadas pela Staff.',
        ),
        { status: 403 },
      );
    }

    const candidate = normalizeRecord({ ...current, ...patch, updatedBy: String(actorId) }, guildId, house.id);

    if (candidate.poder > candidate.populacao) {
      throw Object.assign(
        new Error(
          `Distribuição inválida: **Poder (${candidate.poder})** não pode ultrapassar **População (${candidate.populacao})**.\nAjuste **População** primeiro ou reduza **Poder** para no máximo **${candidate.populacao}**.`,
        ),
        { status: 400 },
      );
    }

    const expectedBudget = getExpectedAttributeBudget(candidate, house);
    const candidateMetrics = computeHouseMetrics(candidate, house);
    if (candidateMetrics.totalAtributos > expectedBudget) {
      const excess = candidateMetrics.totalAtributos - expectedBudget;
      throw Object.assign(
        new Error(
          [
            `Cálculo de atributos inválido: a soma deu **${candidateMetrics.totalAtributos}/${expectedBudget} pontos** (**+${excess} ponto${excess === 1 ? '' : 's'} acima do limite**).`,
            `• Conta atual: \`${formatAttributeBreakdownLine(candidate)} = ${candidateMetrics.totalAtributos}\``,
            `Reduza **${excess} ponto${excess === 1 ? '' : 's'}** para fechar exatamente em **${expectedBudget} pontos**.`,
          ].join('\n'),
        ),
        { status: 400 },
      );
    }

    if (candidateMetrics.totalTropas > candidateMetrics.capacidadeMilitar) {
      throw Object.assign(
        new Error(
          `O efetivo atual (**${formatInt(candidateMetrics.totalTropas)}** soldados) excede a nova capacidade militar (**${formatInt(candidateMetrics.capacidadeMilitar)}** soldados). Reduza as tropas antes de diminuir Poder/População.`,
        ),
        { status: 400 },
      );
    }

    assertTreasuryAboveFloor({ record: candidate, metrics: candidateMetrics, house, isInitialPhase: true });

    const saved = await saveHouseManagementRecord(guildId, house.id, candidate);
    const ctx = await getSheetContext(guildId, house, saved, allHouses, actorId);
    const board = await refreshHouseManagementBoard(client, guildId, house, saved, ctx.houses, { actorId });
    const missingPoints = Math.max(0, expectedBudget - ctx.metrics.totalAtributos);
    const projectedInitialTreasury = ctx.metrics.saldoSemanal * INITIAL_TREASURY_WEEKS;

    if (patch.riqueza !== undefined && patch.riqueza !== current.riqueza) {
      void refreshOverlordBoardQuietly(client, guildId, house, ctx.houses);
    }

    await writeAuditLog(client, guildId, {
      actorId,
      houseId: house.id,
      action: 'HOUSE_MGMT_ATTRS',
      summary: `<@${actorId}> atualizou atributos iniciais de **${house.name}** (Total: ${ctx.metrics.totalAtributos}/${expectedBudget}).`,
    });

    return {
      record: saved,
      metrics: ctx.metrics,
      expectedBudget,
      missingPoints,
      projectedTreasury: projectedInitialTreasury,
      lowTreasuryWarning: projectedInitialTreasury <= LOW_TREASURY_WARNING_THRESHOLD,
      board,
      content: ctx.content,
    };
  });
}

async function submitInitialHouseSheet({ client, guildId, house, actorId, config = null, allHouses = null }) {
  return withKeyLock(`house-mgmt:${guildId}:${house.id}`, async () => {
    const current = await getHouseManagementRecord(guildId, house.id);
    if (current.initialValidated) {
      throw Object.assign(new Error('A Ficha Inicial desta Casa já foi validada pela Staff.'), { status: 400 });
    }
    const expectedBudget = getExpectedAttributeBudget(current, house);
    const metrics = computeHouseMetrics(current, house);
    if (metrics.totalAtributos !== expectedBudget) {
      const diff = expectedBudget - metrics.totalAtributos;
      throw Object.assign(
        new Error(
          `Não é possível enviar para validação: a soma dos atributos está em **${metrics.totalAtributos}/${expectedBudget} pontos** (${diff > 0 ? `faltam ${diff}` : `excede em +${Math.abs(diff)}`}).`,
        ),
        { status: 400 },
      );
    }
    if (current.poder > current.populacao) {
      throw Object.assign(
        new Error(`Poder (${current.poder}) não pode ultrapassar População (${current.populacao}).`),
        { status: 400 },
      );
    }

    const preSubmitCtx = await getSheetContext(guildId, house, current, allHouses, actorId);
    assertTreasuryAboveFloor({ record: current, metrics: preSubmitCtx.metrics, house, isInitialPhase: true });

    const saved = await saveHouseManagementRecord(guildId, house.id, {
      ...current,
      initialSubmitted: true,
      wizardStep: 'revisao',
      updatedBy: String(actorId),
    });

    const ctx = await getSheetContext(guildId, house, saved, allHouses, actorId);
    const guildConfig = config || (await getGuildRpConfig(guildId));
    const board = await refreshHouseManagementBoard(client, guildId, house, saved, ctx.houses, {
      actorId,
      config: guildConfig,
    });

    const threadId = board?.channelId || saved.boardChannelId;
    if (client && threadId) {
      const thread = await client.channels.fetch(threadId).catch(() => null);
      if (thread?.isTextBased?.()) {
        const guildObj = thread.guild || (await client.guilds.fetch(guildId).catch(() => null));
        if (guildObj && guildConfig?.approverRoleId) {
          await addApproversToPrivateThread(guildObj, thread, guildConfig.approverRoleId);
        }
        const approverMention = guildConfig?.approverRoleId ? `<@&${guildConfig.approverRoleId}>` : '**Staff**';
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:staff-validate:${house.id}`)
            .setLabel('✅ Aprovar Ficha Inicial (Staff)')
            .setStyle(ButtonStyle.Success),
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:staff-reopen:${house.id}`)
            .setLabel('🔓 Solicitar Ajuste (Staff)')
            .setStyle(ButtonStyle.Secondary),
        );
        await thread
          .send({
            content: `${approverMention} — <@${actorId}> finalizou a **Ficha Inicial** de **${house.name}** (${metrics.totalAtributos}/${expectedBudget} pts) para conferência.`,
            components: [row],
          })
          .catch(() => {});
      }
    }

    await writeAuditLog(client, guildId, {
      actorId,
      houseId: house.id,
      action: 'HOUSE_MGMT_INITIAL_SUBMITTED',
      summary: `<@${actorId}> enviou a Ficha Inicial de **${house.name}** para validação da Staff.`,
    });

    return { record: saved, board, content: ctx.content };
  });
}

async function validateInitialHouseSheet({ client, guildId, house, staffActorId, allHouses = null }) {
  return withKeyLock(`house-mgmt:${guildId}:${house.id}`, async () => {
    const current = await getHouseManagementRecord(guildId, house.id);
    const expectedBudget = getExpectedAttributeBudget(current, house);
    const preCtx = await getSheetContext(guildId, house, current, allHouses);
    if (preCtx.metrics.totalAtributos !== expectedBudget) {
      throw Object.assign(
        new Error(
          `A Ficha Inicial precisa fechar exatamente em **${expectedBudget} pontos** antes de validar (atual: **${preCtx.metrics.totalAtributos}/${expectedBudget}**).`,
        ),
        { status: 400 },
      );
    }

    const initialTreasury = preCtx.metrics.saldoSemanal * INITIAL_TREASURY_WEEKS;

    const saved = await saveHouseManagementRecord(guildId, house.id, {
      ...current,
      tesouro: initialTreasury,
      initialValidated: true,
      initialSubmitted: false,
      wizardStep: 'semanal',
      weekNumber: 1,
      previousWeekSnapshot: null,
      weeklyInvestedPoints: 0,
      semanasNegativas: 0,
      updatedBy: String(staffActorId),
    });

    const ctx = await getSheetContext(guildId, house, saved, preCtx.houses);
    const board = await refreshHouseManagementBoard(client, guildId, house, saved, ctx.houses, { allowCreate: false });

    if (client && saved.boardChannelId) {
      const thread = await client.channels.fetch(saved.boardChannelId).catch(() => null);
      if (thread?.isTextBased?.()) {
        await thread
          .send(
            `✅ **Ficha Inicial validada** por <@${staffActorId}>!\n• **Tesouro inicial creditado (1º mês = saldo semanal × ${INITIAL_TREASURY_WEEKS}):** ${formatGold(initialTreasury)}\n• A Casa agora está na fase de **Atualização Semanal**.`,
          )
          .catch(() => {});
      }
    }

    await writeAuditLog(client, guildId, {
      actorId: staffActorId,
      houseId: house.id,
      action: 'HOUSE_MGMT_VALIDATED',
      summary: `<@${staffActorId}> validou a Ficha Inicial de **${house.name}** (Tesouro inicial 1º mês: ${formatGold(initialTreasury)}).`,
    });

    return { record: saved, initialTreasury, board, content: ctx.content };
  });
}

async function reopenInitialHouseSheet({ client, guildId, house, staffActorId, allHouses = null }) {
  return withKeyLock(`house-mgmt:${guildId}:${house.id}`, async () => {
    const current = await getHouseManagementRecord(guildId, house.id);
    const saved = await saveHouseManagementRecord(guildId, house.id, {
      ...current,
      initialValidated: false,
      initialSubmitted: false,
      wizardStep: 'revisao',
      updatedBy: String(staffActorId),
    });
    const ctx = await getSheetContext(guildId, house, saved, allHouses);
    const board = await refreshHouseManagementBoard(client, guildId, house, saved, ctx.houses, { allowCreate: false });

    await writeAuditLog(client, guildId, {
      actorId: staffActorId,
      houseId: house.id,
      action: 'HOUSE_MGMT_REOPENED',
      summary: `<@${staffActorId}> reabriu a Ficha Inicial de **${house.name}** para edição.`,
    });

    return { record: saved, board, content: ctx.content };
  });
}

async function staffAdjustHouseAttributes({ client, guildId, house, staffActorId, patch, allHouses = null }) {
  return withKeyLock(`house-mgmt:${guildId}:${house.id}`, async () => {
    const current = await getHouseManagementRecord(guildId, house.id);
    const beforeTotal = computeHouseMetrics(current, house).totalAtributos;
    const candidate = normalizeRecord({ ...current, ...patch, updatedBy: String(staffActorId) }, guildId, house.id);

    if (candidate.poder > candidate.populacao) {
      throw Object.assign(
        new Error(`Poder (${candidate.poder}) não pode ultrapassar População (${candidate.populacao}).`),
        { status: 400 },
      );
    }

    const afterMetrics = computeHouseMetrics(candidate, house);
    if (afterMetrics.totalTropas > afterMetrics.capacidadeMilitar) {
      throw Object.assign(
        new Error(
          `O efetivo atual (${formatInt(afterMetrics.totalTropas)}) excede a nova capacidade militar (${formatInt(afterMetrics.capacidadeMilitar)}).`,
        ),
        { status: 400 },
      );
    }

    const delta = afterMetrics.totalAtributos - beforeTotal;
    const saved = await saveHouseManagementRecord(guildId, house.id, {
      ...candidate,
      staffBonusPoints: current.initialValidated ? current.staffBonusPoints + delta : current.staffBonusPoints,
    });

    const ctx = await getSheetContext(guildId, house, saved, allHouses);
    const board = await refreshHouseManagementBoard(client, guildId, house, saved, ctx.houses, { allowCreate: false });

    if (patch.riqueza !== undefined && patch.riqueza !== current.riqueza) {
      void refreshOverlordBoardQuietly(client, guildId, house, ctx.houses);
    }

    await writeAuditLog(client, guildId, {
      actorId: staffActorId,
      houseId: house.id,
      action: 'HOUSE_MGMT_STAFF_ADJUST',
      summary: `Staff <@${staffActorId}> ajustou atributos de **${house.name}** (delta: ${delta >= 0 ? `+${delta}` : delta}).`,
    });

    return { record: saved, metrics: ctx.metrics, delta, board, content: ctx.content };
  });
}

async function investHouseAttribute({
  client,
  guildId,
  house,
  actorId,
  attributeKey,
  points,
  allHouses = null,
}) {
  return withKeyLock(`house-mgmt:${guildId}:${house.id}`, async () => {
    const current = await getHouseManagementRecord(guildId, house.id);
    if (!current.initialValidated) {
      throw Object.assign(
        new Error('A **Ficha Inicial** precisa ser validada pela Staff antes de realizar investimentos semanais.'),
        { status: 400 },
      );
    }

    const preCtx = await getSheetContext(guildId, house, current, allHouses, actorId);
    const expectedBudget = getExpectedAttributeBudget(current, house);
    if (preCtx.metrics.totalAtributos !== expectedBudget) {
      const diff = expectedBudget - preCtx.metrics.totalAtributos;
      throw Object.assign(
        new Error(
          `Distribuição de atributos inconsistente: **${preCtx.metrics.totalAtributos}/${expectedBudget} pontos** (${diff > 0 ? `faltam ${diff}` : `+${Math.abs(diff)}`} pts).`,
        ),
        { status: 400 },
      );
    }

    if (current.tesouro < 0 || preCtx.metrics.saldoSemanal < 0) {
      throw Object.assign(
        new Error(
          `Regra de Sistemas → Casas: **Casas com saldo semanal negativo (${formatGold(preCtx.metrics.saldoSemanal, { signed: true })}) ou endividadas (${formatGold(current.tesouro)}) não podem realizar investimentos.**`,
        ),
        { status: 400 },
      );
    }

    if (current.weeklyInvestedPoints + points > MAX_WEEKLY_INVESTMENT_POINTS) {
      const remaining = Math.max(0, MAX_WEEKLY_INVESTMENT_POINTS - current.weeklyInvestedPoints);
      throw Object.assign(
        new Error(
          `Limite semanal de investimentos atingido: você já investiu **${current.weeklyInvestedPoints}/${MAX_WEEKLY_INVESTMENT_POINTS} pontos** nesta semana (${remaining === 0 ? 'feche a semana para liberar novos investimentos' : `restam apenas ${remaining} ponto`}).`,
        ),
        { status: 400 },
      );
    }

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

    if (current.tesouro < calc.totalCost) {
      throw Object.assign(
        new Error(
          `Tesouro insuficiente para investir +${points} em **${ATTRIBUTE_LABELS[attributeKey]}**: custo de **${formatGold(calc.totalCost)}**, saldo atual de **${formatGold(current.tesouro)}**.`,
        ),
        { status: 400 },
      );
    }

    const saved = await saveHouseManagementRecord(guildId, house.id, {
      ...nextAttrs,
      investedPoints: current.investedPoints + points,
      weeklyInvestedPoints: current.weeklyInvestedPoints + points,
      tesouro: current.tesouro - calc.totalCost,
      updatedBy: String(actorId),
    });

    const ctx = await getSheetContext(guildId, house, saved, preCtx.houses, actorId);
    const board = await refreshHouseManagementBoard(client, guildId, house, saved, ctx.houses, { actorId });

    if (attributeKey === 'riqueza') {
      void refreshOverlordBoardQuietly(client, guildId, house, ctx.houses);
    }

    await writeAuditLog(client, guildId, {
      actorId,
      houseId: house.id,
      action: 'HOUSE_MGMT_INVEST',
      summary: `<@${actorId}> investiu +${points} em **${ATTRIBUTE_LABELS[attributeKey]}** (${calc.start} → ${calc.end}) de **${house.name}** por ${formatGold(calc.totalCost)} (${saved.weeklyInvestedPoints}/${MAX_WEEKLY_INVESTMENT_POINTS} na semana).`,
    });

    return {
      record: saved,
      investment: calc,
      board,
      content: ctx.content,
    };
  });
}

async function buyHouseShips({ client, guildId, house, actorId, quantity, allHouses = null }) {
  const qty = Math.floor(Number(quantity));
  if (!Number.isFinite(qty) || qty < 1 || qty > 500) {
    throw Object.assign(new Error('Informe uma quantidade válida de navios (1 a 500).'), { status: 400 });
  }

  return withKeyLock(`house-mgmt:${guildId}:${house.id}`, async () => {
    const current = await getHouseManagementRecord(guildId, house.id);
    if (!current.initialValidated) {
      throw Object.assign(
        new Error('Na Ficha Inicial, defina a frota inicial pelo botão **⚔️ Mobilizadas & Navios**.'),
        { status: 400 },
      );
    }

    const totalCost = qty * SHIP_ACQUISITION_COST;
    if (current.tesouro < 0) {
      throw Object.assign(
        new Error(`Casa endividada (${formatGold(current.tesouro)}) não pode adquirir novos navios.`),
        { status: 400 },
      );
    }
    if (current.tesouro < totalCost) {
      throw Object.assign(
        new Error(
          `Tesouro insuficiente para comprar **${formatInt(qty)} navio(s)**: custo de **${formatGold(totalCost)}** (${formatGold(SHIP_ACQUISITION_COST)} cada), saldo atual **${formatGold(current.tesouro)}**.`,
        ),
        { status: 400 },
      );
    }

    const saved = await saveHouseManagementRecord(guildId, house.id, {
      ...current,
      navios: current.navios + qty,
      tesouro: current.tesouro - totalCost,
      updatedBy: String(actorId),
    });

    const ctx = await getSheetContext(guildId, house, saved, allHouses, actorId);
    const board = await refreshHouseManagementBoard(client, guildId, house, saved, ctx.houses, { actorId });

    await writeAuditLog(client, guildId, {
      actorId,
      houseId: house.id,
      action: 'HOUSE_MGMT_BUY_SHIPS',
      summary: `<@${actorId}> comprou **${qty} navio(s)** para **${house.name}** por ${formatGold(totalCost)} (frota total: ${saved.navios}).`,
    });

    return { record: saved, quantity: qty, totalCost, board, content: ctx.content };
  });
}

async function updateHouseTroops({
  client,
  guildId,
  house,
  actorId,
  patch,
  isStaffOverride = false,
  allHouses = null,
}) {
  return withKeyLock(`house-mgmt:${guildId}:${house.id}`, async () => {
    const current = await getHouseManagementRecord(guildId, house.id);
    if (!isStaffOverride && current.initialValidated && patch.navios !== undefined && patch.navios > current.navios) {
      throw Object.assign(
        new Error(
          `Para adquirir novos navios após a Ficha Inicial, use **🚢 Comprar Navios** (${formatGold(SHIP_ACQUISITION_COST)} por embarcação).`,
        ),
        { status: 400 },
      );
    }

    const candidate = normalizeRecord({ ...current, ...patch, updatedBy: String(actorId) }, guildId, house.id);
    const candidateMetrics = computeHouseMetrics(candidate, house);

    if (candidateMetrics.totalTropas > candidateMetrics.capacidadeMilitar) {
      throw Object.assign(
        new Error(
          `O efetivo total (**${formatInt(candidateMetrics.totalTropas)}** soldados) ultrapassa a capacidade militar da Casa (**${formatInt(candidateMetrics.capacidadeMilitar)}** soldados, definida por \`min(POD, POP) × 1.000\`).`,
        ),
        { status: 400 },
      );
    }

    if (!isStaffOverride) {
      assertTreasuryAboveFloor({
        record: candidate,
        metrics: candidateMetrics,
        house,
        isInitialPhase: !current.initialValidated,
      });
    }

    const saved = await saveHouseManagementRecord(guildId, house.id, candidate);
    const boardActorId = isStaffOverride ? '' : actorId;
    const ctx = await getSheetContext(guildId, house, saved, allHouses, boardActorId);
    const board = await refreshHouseManagementBoard(client, guildId, house, saved, ctx.houses, {
      actorId: boardActorId,
      allowCreate: !isStaffOverride,
    });

    const projectedTreasury = current.initialValidated
      ? saved.tesouro + ctx.metrics.saldoSemanal
      : ctx.metrics.saldoSemanal * INITIAL_TREASURY_WEEKS;

    await writeAuditLog(client, guildId, {
      actorId,
      houseId: house.id,
      action: isStaffOverride ? 'HOUSE_MGMT_STAFF_TROOPS' : 'HOUSE_MGMT_TROOPS',
      summary: `${isStaffOverride ? 'Staff ' : ''}<@${actorId}> atualizou forças militares de **${house.name}** (Mob: ${formatInt(ctx.metrics.totalMobilizado)} / Não mob: ${formatInt(ctx.metrics.totalNaoMobilizado)} / Navios: ${formatInt(saved.navios)}).`,
    });

    return {
      record: saved,
      metrics: ctx.metrics,
      projectedTreasury,
      lowTreasuryWarning: projectedTreasury <= LOW_TREASURY_WARNING_THRESHOLD,
      board,
      content: ctx.content,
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
  bloqueioNaval,
  isStaffOverride = false,
  allHouses = null,
}) {
  return withKeyLock(`house-mgmt:${guildId}:${house.id}`, async () => {
    const current = await getHouseManagementRecord(guildId, house.id);
    let nextTesouro = current.tesouro;
    if (tesouro !== undefined) nextTesouro = Math.round(Number(tesouro));
    if (somarTesouro !== undefined) nextTesouro += Math.round(Number(somarTesouro));

    if (!isStaffOverride && nextTesouro < MIN_TREASURY_LIMIT) {
      throw Object.assign(
        new Error(
          `Tesouro vetado: o valor (**${formatGold(nextTesouro)}**) está abaixo do limite mínimo permitido de **${formatGold(MIN_TREASURY_LIMIT)}**.`,
        ),
        { status: 400 },
      );
    }

    const saved = await saveHouseManagementRecord(guildId, house.id, {
      ...current,
      tesouro: nextTesouro,
      tributosPagosManual: null,
      bloqueioNaval: bloqueioNaval !== undefined ? Boolean(bloqueioNaval) : current.bloqueioNaval,
      updatedBy: String(actorId),
    });

    const boardActorId = isStaffOverride ? '' : actorId;
    const ctx = await getSheetContext(guildId, house, saved, allHouses, boardActorId);
    const board = await refreshHouseManagementBoard(client, guildId, house, saved, ctx.houses, {
      actorId: boardActorId,
      allowCreate: !isStaffOverride,
    });

    if (bloqueioNaval !== undefined && Boolean(bloqueioNaval) !== Boolean(current.bloqueioNaval)) {
      void refreshOverlordBoardQuietly(client, guildId, house, ctx.houses);
    }

    await writeAuditLog(client, guildId, {
      actorId,
      houseId: house.id,
      action: 'HOUSE_MGMT_ECONOMY',
      summary: `<@${actorId}> atualizou a economia de **${house.name}** (Tesouro: ${formatGold(saved.tesouro)}).`,
    });

    return {
      record: saved,
      metrics: ctx.metrics,
      board,
      content: ctx.content,
    };
  });
}

async function closeHouseWeek({
  client,
  guildId,
  house,
  actorId,
  applyDebtPenalty = true,
  weeklyCloseKey = '',
  allHouses = null,
}) {
  return withKeyLock(`house-mgmt:${guildId}:${house.id}`, async () => {
    const current = await getHouseManagementRecord(guildId, house.id);
    if (!current.initialValidated) {
      throw Object.assign(
        new Error('A **Ficha Inicial** precisa ser validada pela Staff antes de realizar fechamentos semanais.'),
        { status: 400 },
      );
    }

    if (weeklyCloseKey && current.lastWeeklyCloseKey === weeklyCloseKey) {
      return { skipped: true, record: current };
    }

    const preCtx = await getSheetContext(guildId, house, current, allHouses, actorId);
    const expectedBudget = getExpectedAttributeBudget(current, house);
    if (preCtx.metrics.totalAtributos !== expectedBudget) {
      const diff = expectedBudget - preCtx.metrics.totalAtributos;
      throw Object.assign(
        new Error(
          `Não é possível fechar a semana com atributos inconsistentes: **${preCtx.metrics.totalAtributos}/${expectedBudget} pontos** (${diff > 0 ? `faltam ${diff}` : `+${Math.abs(diff)}`} pts).`,
        ),
        { status: 400 },
      );
    }

    const currentWeek = Math.max(1, Number(current.weekNumber) || 1);
    const snapshot = {
      weekNumber: currentWeek,
      tesouro: current.tesouro,
      semanasNegativas: current.semanasNegativas,
      weeklyInvestedPoints: current.weeklyInvestedPoints,
      influencia: current.influencia,
      debtPenaltyPoints: current.debtPenaltyPoints,
      lastWeeklyCloseKey: current.lastWeeklyCloseKey,
      closedAt: new Date().toISOString(),
      closedBy: String(actorId),
    };

    const rawNextTesouro = current.tesouro + preCtx.metrics.saldoSemanal;
    if (actorId !== 'system' && rawNextTesouro < MIN_TREASURY_LIMIT) {
      throw Object.assign(
        new Error(
          `Fechamento vetado: o tesouro atingiria **${formatGold(rawNextTesouro)}**, abaixo do limite mínimo permitido de **${formatGold(MIN_TREASURY_LIMIT)}**. Reduza tropas/despesas ou regularize as finanças da Casa.`,
        ),
        { status: 400 },
      );
    }
    const nextTesouro = Math.max(MIN_TREASURY_LIMIT, rawNextTesouro);
    const nextNegativeWeeks = nextTesouro < 0 ? current.semanasNegativas + 1 : 0;
    const lostInfluence =
      applyDebtPenalty && nextNegativeWeeks >= 2 ? Math.min(current.influencia, DEBT_INFLUENCE_PENALTY) : 0;

    const saved = await saveHouseManagementRecord(guildId, house.id, {
      ...current,
      tesouro: nextTesouro,
      semanasNegativas: nextNegativeWeeks,
      weeklyInvestedPoints: 0,
      weekNumber: currentWeek + 1,
      previousWeekSnapshot: snapshot,
      lastWeeklyCloseKey: weeklyCloseKey || current.lastWeeklyCloseKey,
      influencia: Math.max(0, current.influencia - lostInfluence),
      debtPenaltyPoints: current.debtPenaltyPoints + lostInfluence,
      updatedBy: String(actorId),
    });

    const ctx = await getSheetContext(guildId, house, saved, preCtx.houses, actorId);
    const board = await refreshHouseManagementBoard(client, guildId, house, saved, ctx.houses, {
      actorId,
      allowCreate: false,
    });

    await writeAuditLog(client, guildId, {
      actorId,
      houseId: house.id,
      action: 'HOUSE_MGMT_CLOSE_WEEK',
      summary: `${actorId === 'system' ? 'Fechamento automático (domingo 00h)' : `<@${actorId}> fechou a ${currentWeek}ª semana`} de **${house.name}** (${currentWeek}ª → ${saved.weekNumber}ª; Saldo: ${formatGold(preCtx.metrics.saldoSemanal, { signed: true })}; Tesouro: ${formatGold(nextTesouro)}${lostInfluence ? `; −${lostInfluence} INF por dívida` : ''}).`,
    });

    return {
      skipped: false,
      record: saved,
      previousWeekNumber: currentWeek,
      weekNumber: saved.weekNumber,
      saldoAplicado: preCtx.metrics.saldoSemanal,
      lostInfluence,
      semanasNegativas: nextNegativeWeeks,
      board,
      content: ctx.content,
    };
  });
}

async function revertHouseWeek({ client, guildId, house, staffActorId, allHouses = null }) {
  return withKeyLock(`house-mgmt:${guildId}:${house.id}`, async () => {
    const current = await getHouseManagementRecord(guildId, house.id);
    if (!current.initialValidated) {
      throw Object.assign(new Error('Esta Casa ainda está na Ficha Inicial e não possui fechamento para reverter.'), {
        status: 400,
      });
    }
    const snap = current.previousWeekSnapshot;
    if (!snap || typeof snap !== 'object') {
      throw Object.assign(
        new Error('Não há fechamento semanal anterior disponível para reversão nesta Casa.'),
        { status: 400 },
      );
    }

    const fromWeek = Math.max(1, Number(current.weekNumber) || 1);
    const toWeek = Math.max(1, Math.round(Number(snap.weekNumber) || 1));

    const saved = await saveHouseManagementRecord(guildId, house.id, {
      ...current,
      weekNumber: toWeek,
      tesouro: Math.round(Number(snap.tesouro) || 0),
      semanasNegativas: Math.max(0, Math.round(Number(snap.semanasNegativas) || 0)),
      weeklyInvestedPoints: Math.max(
        0,
        Math.min(MAX_WEEKLY_INVESTMENT_POINTS, Math.round(Number(snap.weeklyInvestedPoints) || 0)),
      ),
      influencia: Math.max(0, Math.min(100, Math.round(Number(snap.influencia) || current.influencia))),
      debtPenaltyPoints: Math.max(0, Math.round(Number(snap.debtPenaltyPoints) || 0)),
      lastWeeklyCloseKey: String(snap.lastWeeklyCloseKey || ''),
      previousWeekSnapshot: null,
      updatedBy: String(staffActorId),
    });

    const ctx = await getSheetContext(guildId, house, saved, allHouses);
    const board = await refreshHouseManagementBoard(client, guildId, house, saved, ctx.houses, { allowCreate: false });

    if (client && saved.boardChannelId) {
      const thread = await client.channels.fetch(saved.boardChannelId).catch(() => null);
      if (thread?.isTextBased?.()) {
        if (thread.isThread?.() && thread.archived) {
          await thread.setArchived(false).catch(() => {});
        }
        await thread
          .send(
            `↩️ **Fechamento revertido pela Staff** (<@${staffActorId}>): **${fromWeek}ª Semana → ${toWeek}ª Semana** • Tesouro restaurado para **${formatGold(saved.tesouro)}**.`,
          )
          .catch(() => {});
      }
    }

    await writeAuditLog(client, guildId, {
      actorId: staffActorId,
      houseId: house.id,
      action: 'HOUSE_MGMT_REVERT_WEEK',
      summary: `Staff <@${staffActorId}> reverteu a semana de **${house.name}** (${fromWeek}ª → ${toWeek}ª; Tesouro: ${formatGold(current.tesouro)} → ${formatGold(saved.tesouro)}).`,
    });

    return {
      record: saved,
      fromWeek,
      toWeek,
      previousTesouro: current.tesouro,
      restoredTesouro: saved.tesouro,
      board,
      content: ctx.content,
    };
  });
}

async function resetHouseManagementSheet({
  client,
  guildId,
  house,
  staffActorId,
  keepThread = true,
  allHouses = null,
}) {
  return withKeyLock(`house-mgmt:${guildId}:${house.id}`, async () => {
    const current = await getHouseManagementRecord(guildId, house.id);
    const oldChannelId = current.boardChannelId || '';
    const oldMessageId = current.boardMessageId || '';

    const fresh = defaultManagementRecord(guildId, house.id);
    const saved = await saveHouseManagementRecord(guildId, house.id, {
      ...fresh,
      boardChannelId: keepThread ? oldChannelId : '',
      boardMessageId: keepThread ? oldMessageId : '',
      updatedBy: String(staffActorId),
    });

    const ctx = await getSheetContext(guildId, house, saved, allHouses);
    let board = { updated: false, created: false, channelId: saved.boardChannelId, messageId: saved.boardMessageId };

    if (keepThread && oldChannelId && oldMessageId) {
      board = await refreshHouseManagementBoard(client, guildId, house, saved, ctx.houses, { allowCreate: false });
      if (client) {
        const thread = await client.channels.fetch(oldChannelId).catch(() => null);
        if (thread?.isTextBased?.()) {
          if (thread.isThread?.() && thread.archived) {
            await thread.setArchived(false).catch(() => {});
          }
          await thread
            .send(
              `🔄 **Ficha da Casa resetada pela Staff** (<@${staffActorId}>). A Casa retornou para a **Etapa 1/4 (Ficha Inicial — ${getHouseInitialPointsBudget(house)} pts)**.`,
            )
            .catch(() => {});
        }
      }
    } else if (!keepThread && client && oldChannelId) {
      const thread = await client.channels.fetch(oldChannelId).catch(() => null);
      if (thread?.isThread?.()) {
        if (!thread.archived) {
          await thread
            .send(`🔄 **Ficha da Casa resetada e tópico encerrado pela Staff** (<@${staffActorId}>).`)
            .catch(() => {});
          await thread.setLocked(true).catch(() => {});
          await thread.setArchived(true).catch(() => {});
        }
      }
    }

    if (current.riqueza > 0) {
      void refreshOverlordBoardQuietly(client, guildId, house, ctx.houses);
    }

    await writeAuditLog(client, guildId, {
      actorId: staffActorId,
      houseId: house.id,
      action: 'HOUSE_MGMT_RESET',
      summary: `Staff <@${staffActorId}> resetou a ficha de gestão de **${house.name}** (${keepThread ? 'mantendo tópico' : 'encerrando tópico'}).`,
    });

    return { record: saved, board, content: ctx.content };
  });
}

let weeklyTickTimer = null;
let weeklyTickRunning = false;
let lastSundayTickKey = '';

async function runSundayHouseManagementUpdates(client, weekKey) {
  if (!client?.isReady?.()) return { closed: 0, refreshed: 0 };
  let closed = 0;
  let refreshed = 0;

  for (const guild of client.guilds.cache.values()) {
    const guildId = guild.id;
    try {
      const [allHouses, mgmtMap] = await Promise.all([
        listRpHouses(guildId),
        listGuildManagementMap(guildId),
      ]);
      const houseById = new Map(allHouses.map((h) => [String(h.id), h]));

      for (const [houseId, record] of mgmtMap.entries()) {
        const house = houseById.get(String(houseId));
        if (!house) continue;

        if (record.initialValidated) {
          if (record.lastWeeklyCloseKey === weekKey) continue;
          try {
            const res = await closeHouseWeek({
              client,
              guildId,
              house,
              actorId: 'system',
              applyDebtPenalty: true,
              weeklyCloseKey: weekKey,
              allHouses,
            });
            if (res && !res.skipped) {
              closed += 1;
              if (res.record?.boardChannelId) {
                const thread = await client.channels.fetch(res.record.boardChannelId).catch(() => null);
                if (thread?.isTextBased?.()) {
                  if (thread.isThread?.() && thread.archived) {
                    await thread.setArchived(false).catch(() => {});
                  }
                  const lines = [
                    `📅 **Atualização Semanal Automática — ${res.record.weekNumber}ª Semana (Domingo 00h — ${house.name})**`,
                    `• **Fechamento concluído:** ${res.previousWeekNumber}ª → **${res.record.weekNumber}ª Semana**`,
                    `• **Saldo aplicado:** ${formatGold(res.saldoAplicado, { signed: true })}`,
                    `• **Tesouro atualizado:** ${formatGold(res.record.tesouro)}`,
                    `• **Investimentos semanais:** liberados (**0/${MAX_WEEKLY_INVESTMENT_POINTS} pts**)`,
                  ];
                  if (res.lostInfluence > 0) {
                    lines.push(
                      `• ⚠️ **Endividamento (${res.semanasNegativas}ª semana):** −${res.lostInfluence} Influência.`,
                    );
                  }
                  await thread.send({ content: lines.join('\n') }).catch(() => {});
                }
              }
            }
          } catch (error) {
            console.error(`[Corvo] Falha no fechamento semanal de ${house.name}:`, error.message ?? error);
          }
        } else if (record.boardChannelId && record.boardMessageId) {
          const r = await refreshHouseManagementBoard(client, guildId, house, record, allHouses, {
            allowCreate: false,
          }).catch(() => null);
          if (r?.updated) refreshed += 1;
        }
      }
    } catch (error) {
      console.error(`[Corvo] Falha no ciclo semanal de casas (guild ${guildId}):`, error.message ?? error);
    }
  }

  if (closed > 0 || refreshed > 0) {
    console.log(`[Corvo] Atualização semanal de Casas (${weekKey}): ${closed} fechada(s), ${refreshed} atualizada(s).`);
  }
  return { closed, refreshed };
}

async function tickHouseWeeklySchedule(client) {
  if (!client?.isReady?.() || weeklyTickRunning) return;
  const now = getSaoPauloParts();
  // Todo domingo às 00h (janela 00:00–00:10 America/Sao_Paulo para tolerar restart/cold start)
  if (now.weekday !== 0 || now.hour !== 0 || now.minute > 10) return;

  const weekKey = `${now.year}-${now.month}-${now.day}`;
  if (lastSundayTickKey === weekKey) return;

  weeklyTickRunning = true;
  try {
    await runSundayHouseManagementUpdates(client, weekKey);
    lastSundayTickKey = weekKey;
  } finally {
    weeklyTickRunning = false;
  }
}

function startHouseWeeklyScheduler(client) {
  if (weeklyTickTimer) clearInterval(weeklyTickTimer);
  weeklyTickTimer = setInterval(() => {
    void tickHouseWeeklySchedule(client);
  }, 30_000);
  void tickHouseWeeklySchedule(client);
  console.log('[Corvo] Agendador semanal de Gestão de Casas ativo (Todo domingo às 00:00 America/Sao_Paulo).');
}

async function grantHouseThreadAccessQuietly(client, guild, houseId, userId, { announce = true } = {}) {
  if (!client || !guild || !houseId || !userId) return { granted: false };
  const guildId = String(guild.id);
  const targetUserId = String(userId);
  try {
    const [allHouses, config, record] = await Promise.all([
      listRpHouses(guildId),
      getGuildRpConfig(guildId),
      getHouseManagementRecord(guildId, houseId),
    ]);
    if (!record?.boardChannelId) return { granted: false, noThread: true };
    const house = allHouses.find((h) => String(h.id) === String(houseId));
    if (!house || house.noLord) return { granted: false };

    const thread = await client.channels.fetch(record.boardChannelId).catch(() => null);
    if (!thread?.isThread?.()) return { granted: false };

    if (thread.archived) {
      await thread.setArchived(false).catch(() => {});
    }

    const alreadyMember = Boolean(await thread.members.fetch(targetUserId).catch(() => null));
    await thread.members.add(targetUserId).catch(() => {});

    await refreshHouseManagementBoard(client, guildId, house, record, allHouses, {
      actorId: targetUserId,
      config,
      allowCreate: false,
    }).catch(() => {});

    if (announce && !alreadyMember) {
      const leaderTitle = house.isRoyal ? 'Rei/Rainha' : 'Soberano/Soberana';
      await thread
        .send({
          content: `👑 <@${targetUserId}> recebeu o cargo de **${leaderTitle}** de **${house.name}** e agora tem acesso ao tópico e à ficha da Casa.`,
        })
        .catch(() => {});

      await writeAuditLog(client, guildId, {
        actorId: 'system',
        targetUserId,
        houseId: house.id,
        action: 'HOUSE_MGMT_SOVEREIGN_ACCESS_GRANTED',
        summary: `<@${targetUserId}> recebeu acesso automático ao tópico de gestão de **${house.name}** (<#${thread.id}>).`,
      });
    }

    return { granted: true, alreadyMember, threadId: thread.id };
  } catch {
    return { granted: false };
  }
}

async function syncHouseManagementAccessFromRoles(client, oldMember, newMember) {
  const guild = newMember?.guild;
  const userId = String(newMember?.id || '');
  if (!client || !guild || !userId) return { granted: 0, revoked: 0 };

  const oldRoleIds = getMemberRoleIdSet(oldMember);
  const newRoleIds = getMemberRoleIdSet(newMember);
  const oldWasPartial = Boolean(oldMember?.partial);

  const [allHouses, config, mgmtMap] = await Promise.all([
    listRpHouses(guild.id),
    getGuildRpConfig(guild.id),
    listGuildManagementMap(guild.id),
  ]);

  let granted = 0;
  let revoked = 0;

  for (const house of allHouses) {
    if (house.noLord || !house.roleId) continue;
    const record = mgmtMap.get(String(house.id));
    if (!record?.boardChannelId) continue;

    const leaderTitle = house.isRoyal ? 'Rei/Rainha' : 'Soberano/Soberana';
    const leaderRoleId = String(config?.titleRoles?.[leaderTitle] || '').trim();
    const houseRoleId = String(house.roleId || '').trim();
    if (!leaderRoleId || !houseRoleId) continue;

    const hadBoth = !oldWasPartial && oldRoleIds.has(houseRoleId) && oldRoleIds.has(leaderRoleId);
    const hasBoth = newRoleIds.has(houseRoleId) && newRoleIds.has(leaderRoleId);

    if (hasBoth && !hadBoth) {
      const auth = await verifySovereignAuthorization({
        guild,
        userId,
        memberRoleIds: newRoleIds,
        house,
        config,
      });
      if (!auth.ok) continue;

      const res = await grantHouseThreadAccessQuietly(client, guild, house.id, userId, { announce: true });
      if (res.granted && !res.alreadyMember) granted += 1;
    } else if (hadBoth && !hasBoth) {
      try {
        const thread = await client.channels.fetch(record.boardChannelId).catch(() => null);
        if (thread?.isThread?.()) {
          if (!isStaffOrApproverMember(newMember, config)) {
            if (thread.archived) await thread.setArchived(false).catch(() => {});
            await thread.members.remove(userId).catch(() => {});
            revoked += 1;
          }
        }
        await refreshHouseManagementBoard(client, guild.id, house, record, allHouses, {
          config,
          allowCreate: false,
        }).catch(() => {});
      } catch {
        // non-fatal
      }
    }
  }

  return { granted, revoked };
}

async function refreshHouseBoardsByIdsQuietly(client, guildId, houseIds = []) {
  if (!client || !guildId || !Array.isArray(houseIds) || houseIds.length === 0) return;
  try {
    const [allHouses, mgmtMap] = await Promise.all([
      listRpHouses(guildId),
      listGuildManagementMap(guildId),
    ]);
    const refreshed = new Set();
    for (const rawId of houseIds) {
      const house = allHouses.find((h) => String(h.id) === String(rawId));
      if (!house) continue;
      const rec = mgmtMap.get(String(house.id));
      if (rec?.boardChannelId && rec?.boardMessageId && !refreshed.has(String(house.id))) {
        refreshed.add(String(house.id));
        await refreshHouseManagementBoard(client, guildId, house, rec, allHouses, {
          allowCreate: false,
        }).catch(() => {});
      }
      const overlord = getDirectOverlordHouse(house, allHouses);
      if (overlord && !refreshed.has(String(overlord.id))) {
        const ovRec = mgmtMap.get(String(overlord.id));
        if (ovRec?.boardChannelId && ovRec?.boardMessageId) {
          refreshed.add(String(overlord.id));
          await refreshHouseManagementBoard(client, guildId, overlord, ovRec, allHouses, {
            allowCreate: false,
          }).catch(() => {});
        }
      }
    }
  } catch {
    // non-fatal
  }
}

module.exports = {
  checkSovereignAuthorization,
  verifySovereignAuthorization,
  isMemberOfHouse,
  hasHousePlayers,
  getDirectPlayableVassals,
  getDirectOverlordHouse,
  getDefaultHierarchyLabels,
  getExpectedAttributeBudget,
  computeAutoReceivedTributes,
  resolveAutomaticIdentification,
  resolveHouseForMember,
  getHouseManagementRecord,
  buildFormattedSheetForHouse,
  ensureHouseManagementThread,
  refreshHouseManagementBoard,
  grantHouseThreadAccessQuietly,
  syncHouseManagementAccessFromRoles,
  refreshHouseBoardsByIdsQuietly,
  setHouseWizardStep,
  updateHouseAttributes,
  submitInitialHouseSheet,
  validateInitialHouseSheet,
  reopenInitialHouseSheet,
  staffAdjustHouseAttributes,
  investHouseAttribute,
  buyHouseShips,
  updateHouseTroops,
  updateHouseEconomy,
  closeHouseWeek,
  revertHouseWeek,
  resetHouseManagementSheet,
  runSundayHouseManagementUpdates,
  startHouseWeeklyScheduler,
};
