const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

const HOUSE_INITIAL_POINTS_BUDGET = 300;
const CROWN_APPANAGE_INITIAL_POINTS_BUDGET = 150;
const INITIAL_TREASURY_WEEKS = 4;
const MIN_TREASURY_LIMIT = -2_000_000;
const LOW_TREASURY_WARNING_THRESHOLD = 100_000;
const LOW_TREASURY_WARNING_TEXT = 'Haverão consequências negativas à sua casa.';
const WIZARD_STEPS = Object.freeze(['identificacao', 'atributos', 'exercito', 'revisao', 'semanal']);
const MAX_WEEKLY_INVESTMENT_POINTS = 2;
const BASE_REVENUE_PER_WEALTH = 2000;
const TRIBUTE_RATE = 0.2;
const NAVAL_BLOCKADE_REVENUE_PENALTY = 0.2;
const SHIP_ACQUISITION_COST = 10000;
const SHIP_WEEKLY_UPKEEP = 500;
const DEBT_INFLUENCE_PENALTY = 5;

const HOUSE_ATTRIBUTE_KEYS = Object.freeze([
  'defesa',
  'influencia',
  'lei',
  'poder',
  'populacao',
  'riqueza',
  'terras',
]);

const INVESTABLE_ATTRIBUTES = new Set(['defesa', 'lei', 'poder', 'populacao', 'riqueza']);

const ATTRIBUTE_LABELS = Object.freeze({
  defesa: 'Defesa',
  influencia: 'Influência',
  lei: 'Lei',
  poder: 'Poder',
  populacao: 'População',
  riqueza: 'Riqueza',
  terras: 'Terras',
});

const TIER_RANGES = Object.freeze([
  {
    max: 10,
    defUpkeep: 150,
    lawMod: -0.3,
    investCost: { defesa: 2000, lei: 1000, poder: 2000, populacao: 1000, riqueza: 5000 },
    labels: {
      defesa: 'Precária',
      influencia: 'Insignificante',
      lei: 'Caótica',
      poder: 'Fraca',
      populacao: 'Escassa',
      riqueza: 'Precária',
      terras: 'Minúsculas',
    },
  },
  {
    max: 30,
    defUpkeep: 400,
    lawMod: -0.15,
    investCost: { defesa: 4000, lei: 2000, poder: 4000, populacao: 2000, riqueza: 10000 },
    labels: {
      defesa: 'Limitada',
      influencia: 'Limitada',
      lei: 'Instável',
      poder: 'Limitada',
      populacao: 'Pequena',
      riqueza: 'Escassa',
      terras: 'Reduzidas',
    },
  },
  {
    max: 50,
    defUpkeep: 1000,
    lawMod: 0,
    investCost: { defesa: 7000, lei: 4000, poder: 6000, populacao: 4000, riqueza: 15000 },
    labels: {
      defesa: 'Mediana',
      influencia: 'Moderada',
      lei: 'Regular',
      poder: 'Moderada',
      populacao: 'Moderada',
      riqueza: 'Moderada',
      terras: 'Moderadas',
    },
  },
  {
    max: 70,
    defUpkeep: 2500,
    lawMod: 0.05,
    investCost: { defesa: 10000, lei: 6000, poder: 8000, populacao: 6000, riqueza: 20000 },
    labels: {
      defesa: 'Sólida',
      influencia: 'Respeitável',
      lei: 'Estável',
      poder: 'Forte',
      populacao: 'Elevada',
      riqueza: 'Próspera',
      terras: 'Grandes',
    },
  },
  {
    max: 90,
    defUpkeep: 6000,
    lawMod: 0.1,
    investCost: { defesa: 13000, lei: 8000, poder: 10000, populacao: 8000, riqueza: 25000 },
    labels: {
      defesa: 'Robusta',
      influencia: 'Elevada',
      lei: 'Consolidada',
      poder: 'Elevada',
      populacao: 'Abundante',
      riqueza: 'Abundante',
      terras: 'Extensas',
    },
  },
  {
    max: 100,
    defUpkeep: 12000,
    lawMod: 0.15,
    investCost: { defesa: 15000, lei: 10000, poder: 15000, populacao: 10000, riqueza: 30000 },
    labels: {
      defesa: 'Excepcional',
      influencia: 'Excepcional',
      lei: 'Exemplar',
      poder: 'Excepcional',
      populacao: 'Excepcional',
      riqueza: 'Excepcional',
      terras: 'Vastíssimas',
    },
  },
]);

const TROOP_UPKEEP_PER_100 = Object.freeze({
  infantaria: { mob: 100, naoMob: 50 },
  arqueiros: { mob: 100, naoMob: 50 },
  cavalaria: { mob: 250, naoMob: 125 },
  marinheiros: { mob: 100, naoMob: 50 },
});

function getTierForValue(value) {
  const clamped = Math.max(0, Math.min(100, Math.floor(Number(value) || 0)));
  return TIER_RANGES.find((tier) => clamped <= tier.max) || TIER_RANGES[TIER_RANGES.length - 1];
}

function getDefenseUpkeep(defesa) {
  return getTierForValue(defesa).defUpkeep;
}

function getAttributeClassification(attributeKey, value) {
  const tier = getTierForValue(value);
  return tier.labels?.[attributeKey] || '';
}

function computeBaseRevenue(riqueza, bloqueioNaval = false) {
  const cleanRiq = Math.max(0, Math.min(100, Number(riqueza) || 0));
  const gross = cleanRiq * BASE_REVENUE_PER_WEALTH;
  return bloqueioNaval ? Math.round(gross * (1 - NAVAL_BLOCKADE_REVENUE_PENALTY)) : gross;
}

function getLawModifierRate(lei) {
  return getTierForValue(lei).lawMod;
}

function getInvestmentStepCost(attributeKey, targetValue) {
  if (!INVESTABLE_ATTRIBUTES.has(attributeKey)) {
    throw Object.assign(
      new Error('Influência e Terras ficam fora da compra por investimento semanal.'),
      { status: 400 },
    );
  }
  const target = Math.floor(Number(targetValue));
  if (!Number.isFinite(target) || target < 1 || target > 100) {
    throw Object.assign(new Error('O atributo não pode ultrapassar 100.'), { status: 400 });
  }
  return getTierForValue(target).investCost[attributeKey];
}

function calculateInvestmentCost(attributeKey, currentValue, points) {
  const count = Math.floor(Number(points));
  if (!Number.isFinite(count) || count < 1 || count > MAX_WEEKLY_INVESTMENT_POINTS) {
    throw Object.assign(
      new Error(`É possível investir entre 1 e ${MAX_WEEKLY_INVESTMENT_POINTS} pontos por semana.`),
      { status: 400 },
    );
  }
  const start = Math.max(0, Math.min(100, Math.floor(Number(currentValue) || 0)));
  if (start + count > 100) {
    throw Object.assign(
      new Error(`O atributo ${ATTRIBUTE_LABELS[attributeKey] || attributeKey} já está em ${start}/100 e não pode exceder 100.`),
      { status: 400 },
    );
  }
  let totalCost = 0;
  const steps = [];
  for (let i = 1; i <= count; i += 1) {
    const nextVal = start + i;
    const cost = getInvestmentStepCost(attributeKey, nextVal);
    totalCost += cost;
    steps.push({ value: nextVal, cost });
  }
  return { start, end: start + count, totalCost, steps };
}

function computeHouseMetrics(record, house = {}, { autoTributosRecebidos = null } = {}) {
  const defesa = Math.max(0, Math.min(100, Number(record.defesa) || 0));
  const influencia = Math.max(0, Math.min(100, Number(record.influencia) || 0));
  const lei = Math.max(0, Math.min(100, Number(record.lei) || 0));
  const poder = Math.max(0, Math.min(100, Number(record.poder) || 0));
  const populacao = Math.max(0, Math.min(100, Number(record.populacao) || 0));
  const riqueza = Math.max(0, Math.min(100, Number(record.riqueza) || 0));
  const terras = Math.max(0, Math.min(100, Number(record.terras) || 0));

  const totalAtributos = defesa + influencia + lei + poder + populacao + riqueza + terras;
  const habitantes = populacao * 10000;
  const capacidadeMilitar = Math.min(poder, populacao) * 1000;

  const infantariaMob = Math.max(0, Number(record.infantariaMob) || 0);
  const infantariaNaoMob = Math.max(0, Number(record.infantariaNaoMob) || 0);
  const arqueirosMob = Math.max(0, Number(record.arqueirosMob) || 0);
  const arqueirosNaoMob = Math.max(0, Number(record.arqueirosNaoMob) || 0);
  const cavalariaMob = Math.max(0, Number(record.cavalariaMob) || 0);
  const cavalariaNaoMob = Math.max(0, Number(record.cavalariaNaoMob) || 0);
  const marinheirosMob = Math.max(0, Number(record.marinheirosMob) || 0);
  const marinheirosNaoMob = Math.max(0, Number(record.marinheirosNaoMob) || 0);
  const navios = Math.max(0, Number(record.navios) || 0);

  const totalMobilizado = infantariaMob + arqueirosMob + cavalariaMob + marinheirosMob;
  const totalNaoMobilizado = infantariaNaoMob + arqueirosNaoMob + cavalariaNaoMob + marinheirosNaoMob;
  const totalTropas = totalMobilizado + totalNaoMobilizado;

  const arrecadacaoBase = computeBaseRevenue(riqueza, Boolean(record.bloqueioNaval));

  const modificadorLeiRate = getLawModifierRate(lei);
  const modificadorLeiValor = Math.round(arrecadacaoBase * modificadorLeiRate);

  const tributosRecebidos =
    autoTributosRecebidos !== null && autoTributosRecebidos !== undefined
      ? Math.max(0, Math.round(Number(autoTributosRecebidos) || 0))
      : Math.max(0, Number(record.tributosRecebidos) || 0);
  const isTributeExempt = Boolean(house.isRoyal) || Boolean(record.isentoTributo);
  const hasManualTribute =
    record.tributosPagosManual !== null &&
    record.tributosPagosManual !== undefined &&
    Number.isFinite(Number(record.tributosPagosManual));
  const tributosPagos = hasManualTribute
    ? Math.max(0, Math.round(Number(record.tributosPagosManual)))
    : isTributeExempt
      ? 0
      : Math.round(arrecadacaoBase * TRIBUTE_RATE);

  const manutencaoMilitar = Math.round(
    (infantariaMob * TROOP_UPKEEP_PER_100.infantaria.mob +
      infantariaNaoMob * TROOP_UPKEEP_PER_100.infantaria.naoMob +
      arqueirosMob * TROOP_UPKEEP_PER_100.arqueiros.mob +
      arqueirosNaoMob * TROOP_UPKEEP_PER_100.arqueiros.naoMob +
      cavalariaMob * TROOP_UPKEEP_PER_100.cavalaria.mob +
      cavalariaNaoMob * TROOP_UPKEEP_PER_100.cavalaria.naoMob +
      marinheirosMob * TROOP_UPKEEP_PER_100.marinheiros.mob +
      marinheirosNaoMob * TROOP_UPKEEP_PER_100.marinheiros.naoMob) /
      100,
  );
  const manutencaoDefensiva = getDefenseUpkeep(defesa);
  const manutencaoNaval = navios * SHIP_WEEKLY_UPKEEP;

  const saldoSemanal =
    arrecadacaoBase +
    modificadorLeiValor +
    tributosRecebidos -
    (tributosPagos + manutencaoMilitar + manutencaoDefensiva + manutencaoNaval);

  return {
    totalAtributos,
    habitantes,
    capacidadeMilitar,
    totalMobilizado,
    totalNaoMobilizado,
    totalTropas,
    arrecadacaoBase,
    modificadorLeiRate,
    modificadorLeiValor,
    tributosRecebidos,
    tributosPagos,
    isTributeExempt,
    hasManualTribute,
    manutencaoMilitar,
    manutencaoDefensiva,
    manutencaoNaval,
    saldoSemanal,
  };
}

function formatInt(n) {
  return Math.round(Number(n) || 0).toLocaleString('pt-BR');
}

function formatGold(n, { signed = false } = {}) {
  const val = Math.round(Number(n) || 0);
  const prefix = signed && val > 0 ? '+' : '';
  return `${prefix}${val.toLocaleString('pt-BR')} dragões de ouro`;
}

function formatAttr(n) {
  const clamped = Math.max(0, Math.min(100, Math.floor(Number(n) || 0)));
  return `${String(clamped).padStart(2, '0')}/100`;
}

function formatLawModifier(rate, value) {
  const pct = Math.round(rate * 100);
  const pctSign = pct > 0 ? '+' : '';
  const valSign = value > 0 ? '+' : '';
  return `${pctSign}${pct}% (${valSign}${formatInt(value)} dragões de ouro)`;
}

function formatAttrWithClass(key, value) {
  const label = getAttributeClassification(key, value);
  return `${formatAttr(value)}${label ? ` — ${label}` : ''}`;
}

function formatHouseManagementSheet(
  house,
  record,
  { resolvedLord = '', defaultSuserano = '', defaultVassalos = '', autoTributosRecebidos = null } = {},
) {
  const m = computeHouseMetrics(record, house, { autoTributosRecebidos });
  const sede = house.seat || 'Não definida';
  const lorde = house.noLord ? 'Sem Lorde' : resolvedLord || house.lord || 'Não definido';
  const suserano = defaultSuserano || (house.isRoyal ? 'Nenhum (Coroa)' : 'Nenhum');
  const vassalos = defaultVassalos || 'Nenhum';

  const tributeNote = m.hasManualTribute
    ? ' *(manual)*'
    : m.isTributeExempt
      ? ' *(isenta)*'
      : ' *(20% da base)*';
  const blockadeNote = record.bloqueioNaval ? ' *(bloqueio naval −20%)*' : '';
  const phaseBadge = record.initialValidated
    ? `✅ Validada • Investimentos da semana: ${record.weeklyInvestedPoints || 0}/${MAX_WEEKLY_INVESTMENT_POINTS}`
    : record.initialSubmitted
      ? '⏳ Ficha inicial enviada — aguardando validação da Staff'
      : '📝 Ficha inicial em preenchimento';

  return [
    '### 👑 IDENTIFICAÇÃO',
    `**Casa:** ${house.name}`,
    `**Sede:** ${sede}`,
    `**Lorde:** ${lorde}`,
    `**Suserano:** ${suserano}`,
    `**Vassalos:** ${vassalos}`,
    `**Situação:** ${phaseBadge}`,
    '',
    '### 📊 ATRIBUTOS',
    `**Defesa:** ${formatAttrWithClass('defesa', record.defesa)}`,
    `**Influência:** ${formatAttrWithClass('influencia', record.influencia)}`,
    `**Lei:** ${formatAttrWithClass('lei', record.lei)}`,
    `**Poder:** ${formatAttrWithClass('poder', record.poder)}`,
    `**População:** ${formatAttrWithClass('populacao', record.populacao)}`,
    `**Riqueza:** ${formatAttrWithClass('riqueza', record.riqueza)}`,
    `**Terras:** ${formatAttrWithClass('terras', record.terras)}`,
    `**Total:** ${m.totalAtributos} pontos • **Habitantes:** ${formatInt(m.habitantes)}`,
    '',
    '### ⚔️ FORÇA MILITAR',
    `**Capacidade militar:** ${formatInt(m.capacidadeMilitar)} soldados`,
    '',
    '**Infantaria:**',
    `→ Mobilizada: ${formatInt(record.infantariaMob)}`,
    `→ Não mobilizada: ${formatInt(record.infantariaNaoMob)}`,
    '',
    '**Arqueiros:**',
    `→ Mobilizados: ${formatInt(record.arqueirosMob)}`,
    `→ Não mobilizados: ${formatInt(record.arqueirosNaoMob)}`,
    '',
    '**Cavalaria:**',
    `→ Mobilizada: ${formatInt(record.cavalariaMob)}`,
    `→ Não mobilizada: ${formatInt(record.cavalariaNaoMob)}`,
    '',
    '**Marinheiros:**',
    `→ Mobilizados: ${formatInt(record.marinheirosMob)}`,
    `→ Não mobilizados: ${formatInt(record.marinheirosNaoMob)}`,
    '',
    `**Total mobilizado:** ${formatInt(m.totalMobilizado)}`,
    `**Total não mobilizado:** ${formatInt(m.totalNaoMobilizado)}`,
    `**Navios:** ${formatInt(record.navios)}`,
    '',
    '### 💰 ECONOMIA',
    `**Tesouro:** ${formatGold(record.tesouro)}`,
    `**Arrecadação base:** ${formatGold(m.arrecadacaoBase)}${blockadeNote}`,
    `**Modificador de Lei:** ${formatLawModifier(m.modificadorLeiRate, m.modificadorLeiValor)}`,
    `**Tributos recebidos:** ${formatGold(m.tributosRecebidos)} *(20% dos vassalos diretos)*`,
    `**Tributos pagos:** ${formatGold(m.tributosPagos)}${tributeNote}`,
    `**Manutenção militar:** ${formatGold(m.manutencaoMilitar)}`,
    `**Manutenção defensiva:** ${formatGold(m.manutencaoDefensiva)}`,
    `**Manutenção naval:** ${formatGold(m.manutencaoNaval)}`,
    `**Saldo semanal:** ${formatGold(m.saldoSemanal, { signed: true })}`,
  ].join('\n');
}

function normalizeKey(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function parsePtNumber(raw, { allowNegative = false } = {}) {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/drag[oõ]es(?:\s+de\s+ouro)?/gi, '')
    .replace(/soldados?/gi, '')
    .replace(/\/100$/i, '')
    .replace(/\./g, '')
    .replace(/,/g, '.')
    .replace(/\s+/g, '');
  if (!cleaned || !/^-?\d+(?:\.\d+)?$/.test(cleaned)) return null;
  const num = Math.round(Number(cleaned));
  if (!Number.isFinite(num)) return null;
  if (!allowNegative && num < 0) return null;
  return num;
}

function parsePtBoolean(raw) {
  const norm = normalizeKey(raw);
  if (['sim', 's', 'true', '1', 'ativo', 'ativado', 'yes'].includes(norm)) return true;
  if (['nao', 'n', 'false', '0', 'inativo', 'desativado', 'no', 'nenhum', ''].includes(norm)) return false;
  return null;
}

function parseKeyValueLines(text) {
  const map = new Map();
  for (const line of String(text || '').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const sepIdx = trimmed.indexOf(':');
    if (sepIdx === -1) continue;
    const key = normalizeKey(trimmed.slice(0, sepIdx));
    const value = trimmed.slice(sepIdx + 1).trim();
    if (key) map.set(key, value);
  }
  return map;
}

const ATTR_KEY_ALIASES = Object.freeze({
  defesa: 'defesa',
  def: 'defesa',
  influencia: 'influencia',
  inf: 'influencia',
  lei: 'lei',
  poder: 'poder',
  pod: 'poder',
  populacao: 'populacao',
  pop: 'populacao',
  riqueza: 'riqueza',
  riq: 'riqueza',
  terras: 'terras',
  ter: 'terras',
});

function parseInvestmentLine(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed || ['nenhum', 'nao', 'não', '-'].includes(trimmed.toLowerCase())) {
    return [];
  }
  const parts = trimmed
    .split(/[|,;]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const items = [];
  let totalPoints = 0;

  for (const part of parts) {
    const match = part.match(/^([a-zA-ZÀ-ÿ\s]+?)\s*\+?\s*(\d+)$/);
    if (!match) {
      throw Object.assign(
        new Error(`Formato inválido em **Investimento semanal**: \`${part}\`. Use ex.: \`Defesa +1\` ou \`Defesa +1, Lei +1\`.`),
        { status: 400 },
      );
    }
    const attrKey = ATTR_KEY_ALIASES[normalizeKey(match[1])];
    if (!attrKey) {
      throw Object.assign(
        new Error(`Atributo desconhecido em **Investimento semanal**: \`${match[1].trim()}\`.`),
        { status: 400 },
      );
    }
    if (!INVESTABLE_ATTRIBUTES.has(attrKey)) {
      throw Object.assign(
        new Error('**Influência** e **Terras** ficam fora da compra por investimento semanal (Sistemas → Casas).'),
        { status: 400 },
      );
    }
    const pts = Number(match[2]);
    if (!Number.isInteger(pts) || pts < 1) {
      throw Object.assign(new Error('Informe pelo menos +1 ponto no investimento semanal.'), { status: 400 });
    }
    totalPoints += pts;
    items.push({ attributeKey: attrKey, points: pts });
  }

  if (totalPoints > MAX_WEEKLY_INVESTMENT_POINTS) {
    throw Object.assign(
      new Error(`Regra de Sistemas → Casas: máximo de **${MAX_WEEKLY_INVESTMENT_POINTS} pontos** por semana no investimento (informado: ${totalPoints}).`),
      { status: 400 },
    );
  }

  return items;
}

function parseHouseManagementForm({ identificacaoText, atributosText, militarText, economiaText, investimentoText }, currentRecord, house) {
  const idMap = parseKeyValueLines(identificacaoText);
  const attrMap = parseKeyValueLines(atributosText);
  const milMap = parseKeyValueLines(militarText);
  const ecoMap = parseKeyValueLines(economiaText);

  // 1. Identificação
  const sede = idMap.has('sede') ? idMap.get('sede').slice(0, 80) : house.seat || '';
  const lorde = idMap.has('lorde') ? idMap.get('lorde').slice(0, 80) : house.lord || '';
  const suserano = idMap.has('suserano') ? idMap.get('suserano').slice(0, 120) : currentRecord.suserano || '';
  const vassalos = idMap.has('vassalos') ? idMap.get('vassalos').slice(0, 400) : currentRecord.vassalos || '';
  let isentoTributo = Boolean(currentRecord.isentoTributo);
  if (idMap.has('isento de tributo') || idMap.has('isento tributo')) {
    const rawVal = idMap.get('isento de tributo') ?? idMap.get('isento tributo');
    const parsedBool = parsePtBoolean(rawVal);
    if (parsedBool === null) {
      throw Object.assign(new Error('Em **Identificação**, use `Sim` ou `Não` em `Isento de tributo`.'), { status: 400 });
    }
    isentoTributo = parsedBool;
  }

  // 2. Atributos
  const attrs = {
    defesa: currentRecord.defesa,
    influencia: currentRecord.influencia,
    lei: currentRecord.lei,
    poder: currentRecord.poder,
    populacao: currentRecord.populacao,
    riqueza: currentRecord.riqueza,
    terras: currentRecord.terras,
  };
  for (const [k, rawVal] of attrMap.entries()) {
    const key = ATTR_KEY_ALIASES[k];
    if (!key) continue;
    const val = parsePtNumber(rawVal);
    if (val === null || val < 0 || val > 100) {
      throw Object.assign(
        new Error(`Valor inválido para **${ATTRIBUTE_LABELS[key]}**: \`${rawVal}\`. Use um número inteiro de **0 a 100**.`),
        { status: 400 },
      );
    }
    attrs[key] = val;
  }

  // 3. Força Militar (Mobilizada / Não mobilizada)
  const troops = {
    infantariaMob: currentRecord.infantariaMob,
    infantariaNaoMob: currentRecord.infantariaNaoMob,
    arqueirosMob: currentRecord.arqueirosMob,
    arqueirosNaoMob: currentRecord.arqueirosNaoMob,
    cavalariaMob: currentRecord.cavalariaMob,
    cavalariaNaoMob: currentRecord.cavalariaNaoMob,
    marinheirosMob: currentRecord.marinheirosMob,
    marinheirosNaoMob: currentRecord.marinheirosNaoMob,
    navios: currentRecord.navios,
  };

  const troopSpecs = [
    ['infantaria', 'infantariaMob', 'infantariaNaoMob', 'Infantaria'],
    ['arqueiros', 'arqueirosMob', 'arqueirosNaoMob', 'Arqueiros'],
    ['cavalaria', 'cavalariaMob', 'cavalariaNaoMob', 'Cavalaria'],
    ['marinheiros', 'marinheirosMob', 'marinheirosNaoMob', 'Marinheiros'],
  ];

  for (const [key, mobField, naoMobField, label] of troopSpecs) {
    if (!milMap.has(key)) continue;
    const rawVal = milMap.get(key);
    const parts = rawVal.split(/[\/|]/).map((s) => s.trim());
    if (parts.length !== 2) {
      throw Object.assign(
        new Error(`Em **Força Militar**, informe **${label}** no formato \`Mobilizada / Não mobilizada\` (ex.: \`1000 / 2000\`).`),
        { status: 400 },
      );
    }
    const mob = parsePtNumber(parts[0]);
    const naoMob = parsePtNumber(parts[1]);
    if (mob === null || naoMob === null) {
      throw Object.assign(
        new Error(`Valores inválidos em **${label}**: \`${rawVal}\`. Use números inteiros ≥ 0 no formato \`Mobilizada / Não mobilizada\`.`),
        { status: 400 },
      );
    }
    troops[mobField] = mob;
    troops[naoMobField] = naoMob;
  }

  if (milMap.has('navios')) {
    const navios = parsePtNumber(milMap.get('navios'));
    if (navios === null) {
      throw Object.assign(new Error(`Valor inválido em **Navios**: \`${milMap.get('navios')}\`.`), { status: 400 });
    }
    troops.navios = navios;
  }

  // 4. Economia
  let tesouro = currentRecord.tesouro;
  if (ecoMap.has('tesouro')) {
    const val = parsePtNumber(ecoMap.get('tesouro'), { allowNegative: true });
    if (val === null) {
      throw Object.assign(new Error(`Valor inválido em **Tesouro**: \`${ecoMap.get('tesouro')}\`.`), { status: 400 });
    }
    tesouro = val;
  }

  let tributosRecebidos = currentRecord.tributosRecebidos;
  if (ecoMap.has('tributos recebidos')) {
    const val = parsePtNumber(ecoMap.get('tributos recebidos'));
    if (val === null) {
      throw Object.assign(new Error(`Valor inválido em **Tributos recebidos**: \`${ecoMap.get('tributos recebidos')}\`.`), { status: 400 });
    }
    tributosRecebidos = val;
  }

  let tributosPagosManual = currentRecord.tributosPagosManual;
  if (ecoMap.has('tributos pagos')) {
    const rawVal = ecoMap.get('tributos pagos');
    const norm = normalizeKey(rawVal);
    if (!norm || norm === 'auto' || norm === 'automatico') {
      tributosPagosManual = null;
    } else {
      const val = parsePtNumber(rawVal);
      if (val === null) {
        throw Object.assign(
          new Error(`Valor inválido em **Tributos pagos**: \`${rawVal}\`. Use \`Auto\` (20% da base / isento para Coroa) ou um número inteiro ≥ 0.`),
          { status: 400 },
        );
      }
      tributosPagosManual = val;
    }
  }

  let bloqueioNaval = Boolean(currentRecord.bloqueioNaval);
  if (ecoMap.has('bloqueio naval')) {
    const parsedBool = parsePtBoolean(ecoMap.get('bloqueio naval'));
    if (parsedBool === null) {
      throw Object.assign(new Error('Em **Economia**, use `Sim` ou `Não` em `Bloqueio naval`.'), { status: 400 });
    }
    bloqueioNaval = parsedBool;
  }

  // 5. Investimento semanal opcional
  const investments = parseInvestmentLine(investimentoText);

  return {
    identificacao: { sede, lorde, suserano, vassalos, isentoTributo },
    attrs,
    troops,
    economia: { tesouro, tributosRecebidos, tributosPagosManual, bloqueioNaval },
    investments,
  };
}

function normalizeHouseText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function isCrownAppanageHouse(house) {
  if (!house) return false;
  const loc = normalizeHouseText(house.locationId);
  if (loc === 'summerhall' || loc === 'dragonstone') return true;
  const name = normalizeHouseText(house.name);
  const seat = normalizeHouseText(house.seat);
  return (
    name.includes('solarestival') ||
    seat.includes('solarestival') ||
    name.includes('pedra do dragao') ||
    seat.includes('pedra do dragao')
  );
}

function getHouseInitialPointsBudget(house) {
  return isCrownAppanageHouse(house) ? CROWN_APPANAGE_INITIAL_POINTS_BUDGET : HOUSE_INITIAL_POINTS_BUDGET;
}

function buildHouseWizardEmbedAndComponents(
  house,
  record,
  {
    resolvedLord = '',
    defaultSuserano = '',
    defaultVassalos = '',
    autoTributosRecebidos = null,
    expectedBudget = getHouseInitialPointsBudget(house),
    readOnly = false,
  } = {},
) {
  const m = computeHouseMetrics(record, house, { autoTributosRecebidos });
  const sede = house.seat || 'Não definida';
  const lorde = house.noLord ? 'Sem Lorde' : resolvedLord || house.lord || 'Não definido';
  const suserano = defaultSuserano || (house.isRoyal ? 'Nenhum (Coroa)' : 'Nenhum');
  const vassalos = defaultVassalos || 'Nenhum';
  const step = record.initialValidated
    ? 'semanal'
    : WIZARD_STEPS.includes(record.wizardStep) && record.wizardStep !== 'semanal'
      ? record.wizardStep
      : 'identificacao';

  const identFieldValue = [
    `**Casa:** ${house.name}`,
    `**Sede:** ${sede}`,
    `**Lorde:** ${lorde}`,
    `**Suserano:** ${suserano}`,
    `**Vassalos (com jogadores):** ${vassalos}`,
  ].join('\n');

  const attrsFieldValue = [
    `**Defesa:** ${formatAttrWithClass('defesa', record.defesa)}`,
    `**Influência:** ${formatAttrWithClass('influencia', record.influencia)}`,
    `**Lei:** ${formatAttrWithClass('lei', record.lei)}`,
    `**Poder:** ${formatAttrWithClass('poder', record.poder)}`,
    `**População:** ${formatAttrWithClass('populacao', record.populacao)}`,
    `**Riqueza:** ${formatAttrWithClass('riqueza', record.riqueza)}`,
    `**Terras:** ${formatAttrWithClass('terras', record.terras)}`,
    `**Total:** ${m.totalAtributos}/${expectedBudget} pts • **Habitantes:** ${formatInt(m.habitantes)}`,
  ].join('\n');

  const armyFieldValue = [
    `**Capacidade militar:** ${formatInt(m.capacidadeMilitar)} soldados *(Poder ${record.poder} × 1.000)*`,
    `**Alocado:** ${formatInt(m.totalTropas)}/${formatInt(m.capacidadeMilitar)} *(Disponível: ${formatInt(Math.max(0, m.capacidadeMilitar - m.totalTropas))})*`,
    '',
    `**Infantaria:** Mob ${formatInt(record.infantariaMob)} • Não mob ${formatInt(record.infantariaNaoMob)}`,
    `**Arqueiros:** Mob ${formatInt(record.arqueirosMob)} • Não mob ${formatInt(record.arqueirosNaoMob)}`,
    `**Cavalaria:** Mob ${formatInt(record.cavalariaMob)} • Não mob ${formatInt(record.cavalariaNaoMob)}`,
    `**Marinheiros:** Mob ${formatInt(record.marinheirosMob)} • Não mob ${formatInt(record.marinheirosNaoMob)}`,
    '',
    `**Total mobilizado:** ${formatInt(m.totalMobilizado)} • **Total não mobilizado:** ${formatInt(m.totalNaoMobilizado)}`,
    `**Navios:** ${formatInt(record.navios)} *(manutenção: ${formatGold(m.manutencaoNaval)}/sem)*`,
  ].join('\n');

  const tributeNote = m.isTributeExempt ? ' *(isenta — Coroa)*' : ' *(20% da base)*';
  const blockadeNote = record.bloqueioNaval ? ' *(bloqueio naval −20%)*' : '';
  const initialTreasuryPreview = m.saldoSemanal * INITIAL_TREASURY_WEEKS;
  const lowTreasuryAlert = record.initialValidated
    ? record.tesouro <= LOW_TREASURY_WARNING_THRESHOLD || record.tesouro + m.saldoSemanal <= LOW_TREASURY_WARNING_THRESHOLD
    : initialTreasuryPreview <= LOW_TREASURY_WARNING_THRESHOLD;
  const tesouroLine = record.initialValidated
    ? `**Tesouro:** ${formatGold(record.tesouro)}`
    : `**Tesouro inicial (1º mês — automático na aprovação):** ${formatGold(initialTreasuryPreview)} *(Saldo semanal × ${INITIAL_TREASURY_WEEKS})*`;
  const economyLines = [
    tesouroLine,
    `**Arrecadação base:** ${formatGold(m.arrecadacaoBase)}${blockadeNote}`,
    `**Modificador de Lei:** ${formatLawModifier(m.modificadorLeiRate, m.modificadorLeiValor)}`,
    `**Tributos recebidos:** ${formatGold(m.tributosRecebidos)} *(20% dos vassalos com jogadores)*`,
    `**Tributos pagos:** ${formatGold(m.tributosPagos)}${tributeNote}`,
    `**Manutenção militar:** ${formatGold(m.manutencaoMilitar)}`,
    `**Manutenção defensiva:** ${formatGold(m.manutencaoDefensiva)}`,
    `**Manutenção naval:** ${formatGold(m.manutencaoNaval)}`,
    `**Saldo semanal:** ${formatGold(m.saldoSemanal, { signed: true })}`,
  ];
  if (lowTreasuryAlert) {
    economyLines.push(`⚠️ **AVISO:** Tesouro próximo de zero ou negativo (≤ ${formatGold(LOW_TREASURY_WARNING_THRESHOLD)}). **${LOW_TREASURY_WARNING_TEXT}**`);
  }
  const economyFieldValue = economyLines.join('\n');

  const exactAttrs = m.totalAtributos === expectedBudget && record.poder <= record.populacao;
  const rows = [];
  let embed;

  if (step === 'identificacao') {
    embed = new EmbedBuilder()
      .setColor(0xd4af37)
      .setTitle(`Etapa 1/4 — 👑 Identificação · ${house.name}`)
      .setDescription(
        `A identificação da Casa foi preenchida automaticamente pela ficha do chefe da Casa e pelo sistema de casas. Confira abaixo e avance para distribuir os **${expectedBudget} pontos de atributos**.`,
      )
      .addFields({ name: '👑 IDENTIFICAÇÃO', value: identFieldValue })
      .setFooter({ text: 'Etapa 1 de 4 • Ficha Inicial da Casa' })
      .setTimestamp();

    if (!readOnly) {
      rows.push(
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:step-attrs:${house.id}`)
            .setLabel(`Avançar → 📊 Atributos (${expectedBudget} pts)`)
            .setStyle(ButtonStyle.Primary),
        ),
      );
    }
  } else if (step === 'atributos') {
    const missing = expectedBudget - m.totalAtributos;
    const statusLine =
      missing === 0
        ? `✅ **${m.totalAtributos}/${expectedBudget} pontos distribuídos corretamente!** Você já pode avançar para o Exército.`
        : missing > 0
          ? `⚠️ **${m.totalAtributos}/${expectedBudget} pontos** — faltam **${missing} ponto${missing === 1 ? '' : 's'}** para concluir a distribuição inicial.`
          : `❌ **${m.totalAtributos}/${expectedBudget} pontos** — excedeu em **+${Math.abs(missing)} pontos**. Corrija antes de avançar.`;

    embed = new EmbedBuilder()
      .setColor(exactAttrs ? 0x2e8b57 : 0xe67e22)
      .setTitle(`Etapa 2/4 — 📊 Atributos (${expectedBudget} pts) · ${house.name}`)
      .setDescription(
        `Distribua exatamente **${expectedBudget} pontos** entre os 7 atributos (\`0–100\`, **Poder ≤ População**).\n\n${statusLine}`,
      )
      .addFields({ name: '📊 ATRIBUTOS', value: attrsFieldValue })
      .setFooter({ text: 'Etapa 2 de 4 • Ficha Inicial da Casa' })
      .setTimestamp();

    if (!readOnly) {
      rows.push(
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:attrs1:${house.id}`)
            .setLabel('📊 Atributos 1/2 (DEF/INF/LEI/TER)')
            .setStyle(ButtonStyle.Primary),
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:attrs2:${house.id}`)
            .setLabel('📊 Atributos 2/2 (POP/POD/RIQ)')
            .setStyle(ButtonStyle.Primary),
        ),
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:step-id:${house.id}`)
            .setLabel('← Voltar')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:step-army:${house.id}`)
            .setLabel(exactAttrs ? 'Avançar → ⚔️ Exército e Mobilização' : `Complete ${expectedBudget} pts para avançar`)
            .setStyle(ButtonStyle.Success)
            .setDisabled(!exactAttrs),
        ),
      );
    }
  } else if (step === 'exercito') {
    const previewLines = [
      `**Tesouro inicial (calculado na aprovação):** ${formatGold(initialTreasuryPreview)} *(Saldo semanal × ${INITIAL_TREASURY_WEEKS})*`,
      `**Saldo semanal estimado:** ${formatGold(m.saldoSemanal, { signed: true })}`,
      `**Manutenção militar:** ${formatGold(m.manutencaoMilitar)}/sem`,
      `**Manutenção defensiva:** ${formatGold(m.manutencaoDefensiva)}/sem`,
      `**Manutenção naval:** ${formatGold(m.manutencaoNaval)}/sem`,
    ];
    if (lowTreasuryAlert) {
      previewLines.push(
        `⚠️ **AVISO:** Tesouro inicial próximo de zero ou negativo (≤ ${formatGold(LOW_TREASURY_WARNING_THRESHOLD)}). **${LOW_TREASURY_WARNING_TEXT}**`,
      );
    }

    embed = new EmbedBuilder()
      .setColor(initialTreasuryPreview < 0 ? 0xe74c3c : lowTreasuryAlert ? 0xf39c12 : 0x5865f2)
      .setTitle(`Etapa 3/4 — ⚔️ Exército e Mobilização · ${house.name}`)
      .setDescription(
        `Distribua suas tropas entre **mobilizadas** (100% manutenção, prontidão imediata) e **não mobilizadas** (50% manutenção, 5 dias OFF para mobilizar), respeitando **Poder (${record.poder}) × 1.000 = ${formatInt(m.capacidadeMilitar)} soldados**.`,
      )
      .addFields(
        { name: '⚔️ FORÇA MILITAR', value: armyFieldValue },
        {
          name: '💰 Prévia de Manutenção & Tesouro (1º Mês)',
          value: previewLines.join('\n'),
        },
      )
      .setFooter({ text: 'Etapa 3 de 4 • Ficha Inicial da Casa' })
      .setTimestamp();

    if (!readOnly) {
      rows.push(
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:mob:${house.id}`)
            .setLabel('⚔️ Mobilizadas & Navios')
            .setStyle(ButtonStyle.Primary),
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:naomob:${house.id}`)
            .setLabel('🛡️ Não Mobilizadas')
            .setStyle(ButtonStyle.Primary),
        ),
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:step-attrs:${house.id}`)
            .setLabel('← Voltar (Atributos)')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:step-review:${house.id}`)
            .setLabel('Avançar → 📋 Ficha Completa')
            .setStyle(ButtonStyle.Success),
        ),
      );
    }
  } else if (step === 'revisao') {
    const reviewStatus = record.initialSubmitted
      ? '⏳ **Ficha enviada para conferência da Staff.** Você ainda pode ajustar algum campo antes da aprovação se necessário.'
      : exactAttrs
        ? '✅ **Tudo pronto!** Confira a ficha completa abaixo. Você pode editar qualquer seção ou clicar em **Finalizar** para marcar um aprovador.'
        : `⚠️ Faltam **${expectedBudget - m.totalAtributos} pontos** em Atributos para poder finalizar.`;
    const reviewDescription = lowTreasuryAlert
      ? `${reviewStatus}\n\n⚠️ **ATENÇÃO:** Seu tesouro inicial projetado está em **${formatGold(initialTreasuryPreview)}** (≤ ${formatGold(LOW_TREASURY_WARNING_THRESHOLD)}). **${LOW_TREASURY_WARNING_TEXT}**`
      : reviewStatus;

    embed = new EmbedBuilder()
      .setColor(initialTreasuryPreview < 0 ? 0xe74c3c : record.initialSubmitted ? 0xf0b232 : lowTreasuryAlert ? 0xf39c12 : 0x2e8b57)
      .setTitle(`Etapa 4/4 — 📋 Ficha Completa · ${house.name}`)
      .setDescription(reviewDescription)
      .addFields(
        { name: '👑 IDENTIFICAÇÃO', value: identFieldValue },
        { name: '📊 ATRIBUTOS', value: attrsFieldValue },
        { name: '⚔️ FORÇA MILITAR', value: armyFieldValue },
        { name: '💰 ECONOMIA', value: economyFieldValue },
      )
      .setFooter({ text: 'Etapa 4 de 4 • Revise e finalize para chamar um aprovador' })
      .setTimestamp();

    if (!readOnly) {
      rows.push(
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:attrs1:${house.id}`)
            .setLabel('📊 Atributos 1/2')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:attrs2:${house.id}`)
            .setLabel('📊 Atributos 2/2')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:mob:${house.id}`)
            .setLabel('⚔️ Mobilizadas & Navios')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:naomob:${house.id}`)
            .setLabel('🛡️ Não Mobilizadas')
            .setStyle(ButtonStyle.Secondary),
        ),
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:step-army:${house.id}`)
            .setLabel('← Voltar')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:submit-initial:${house.id}`)
            .setLabel(record.initialSubmitted ? '⏳ Reenviar p/ Aprovador' : '✅ Finalizar e Chamar Aprovador')
            .setStyle(ButtonStyle.Success)
            .setDisabled(!exactAttrs),
        ),
      );
    }
  } else {
    // Etapa Final: Atualização Semanal (Economia, Tributação & Investimento de 2 pontos/semana)
    const weekNumber = Math.max(1, Number(record.weekNumber) || 1);
    const hasRevertSnapshot = Boolean(record.previousWeekSnapshot);
    const weeklyUsed = record.weeklyInvestedPoints || 0;
    const weeklyRemaining = Math.max(0, MAX_WEEKLY_INVESTMENT_POINTS - weeklyUsed);
    const blockedByFinance = record.tesouro < 0 || m.saldoSemanal < 0;
    const canInvest = !blockedByFinance && weeklyRemaining > 0;

    const nextCostPreview = ['defesa', 'lei', 'poder', 'populacao', 'riqueza']
      .map((key) => {
        const cur = record[key];
        if (cur >= 100) return `${ATTRIBUTE_LABELS[key]}: MÁX`;
        const cost = getInvestmentStepCost(key, cur + 1);
        return `${ATTRIBUTE_LABELS[key]} (${cur}→${cur + 1}): ${formatInt(cost)}`;
      })
      .join('\n');

    const investStatus = blockedByFinance
      ? '🚫 **Investimentos bloqueados:** Casa com saldo semanal negativo ou endividada.'
      : weeklyRemaining === 0
        ? `✅ **Limite semanal utilizado (${weeklyUsed}/${MAX_WEEKLY_INVESTMENT_POINTS} pts).** Novos investimentos liberam domingo às 00h.`
        : `🟢 **Disponível:** até **${weeklyRemaining} ponto${weeklyRemaining === 1 ? '' : 's'}** nesta semana (${weeklyUsed}/${MAX_WEEKLY_INVESTMENT_POINTS} usados).`;

    embed = new EmbedBuilder()
      .setColor(blockedByFinance ? 0xe74c3c : 0xd4af37)
      .setTitle(`🏰 ${house.name} — ${weekNumber}ª Semana (Atualização Semanal)`)
      .setDescription(
        `📅 **${weekNumber}ª Semana** • Ficha inicial validada. Acompanhe a economia, tributos dos vassalos com jogadores e invista até **${MAX_WEEKLY_INVESTMENT_POINTS} pontos por semana**.`,
      )
      .addFields(
        { name: '👑 IDENTIFICAÇÃO', value: identFieldValue },
        { name: '📊 ATRIBUTOS', value: attrsFieldValue },
        { name: '⚔️ FORÇA MILITAR', value: armyFieldValue },
        { name: '💰 ECONOMIA & TRIBUTAÇÃO', value: economyFieldValue },
        {
          name: `📈 INVESTIMENTO SEMANAL (${weeklyUsed}/${MAX_WEEKLY_INVESTMENT_POINTS} pts)`,
          value: `${investStatus}\n**Custo de +1 ponto (dragões de ouro):**\n${nextCostPreview}`,
        },
      )
      .setFooter({
        text: `${weekNumber}ª Semana • Atualização Semanal • ${record.semanasNegativas > 0 ? `Semanas em dívida: ${record.semanasNegativas} (−5 INF a partir da 2ª)` : 'Situação fiscal regular'}`,
      })
      .setTimestamp();

    if (!readOnly) {
      rows.push(
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:invest:${house.id}`)
            .setLabel(`📈 Investir Semanal (${weeklyUsed}/${MAX_WEEKLY_INVESTMENT_POINTS})`)
            .setStyle(ButtonStyle.Success)
            .setDisabled(!canInvest),
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:ships:${house.id}`)
            .setLabel('🚢 Comprar Navios')
            .setStyle(ButtonStyle.Primary),
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:mob:${house.id}`)
            .setLabel('⚔️ Mobilizadas')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:naomob:${house.id}`)
            .setLabel('🛡️ Não Mobilizadas')
            .setStyle(ButtonStyle.Secondary),
        ),
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:staff-revert-week:${house.id}`)
            .setLabel('↩️ Reverter Semana')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(!hasRevertSnapshot),
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:staff-eco:${house.id}`)
            .setLabel('💰 Ajuste Tesouro (Staff)')
            .setStyle(ButtonStyle.Danger),
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:staff-troops:${house.id}`)
            .setLabel('⚔️ Ajuste Tropas (Staff)')
            .setStyle(ButtonStyle.Danger),
          new ButtonBuilder()
            .setCustomId(`gestao-casa:btn:staff-attrs:${house.id}`)
            .setLabel('🛠️ Ajuste Staff (INF/TER)')
            .setStyle(ButtonStyle.Danger),
        ),
      );
    }
  }

  return { embed, components: rows, step, metrics: m };
}

module.exports = {
  HOUSE_INITIAL_POINTS_BUDGET,
  CROWN_APPANAGE_INITIAL_POINTS_BUDGET,
  isCrownAppanageHouse,
  getHouseInitialPointsBudget,
  INITIAL_TREASURY_WEEKS,
  MIN_TREASURY_LIMIT,
  LOW_TREASURY_WARNING_THRESHOLD,
  LOW_TREASURY_WARNING_TEXT,
  WIZARD_STEPS,
  MAX_WEEKLY_INVESTMENT_POINTS,
  BASE_REVENUE_PER_WEALTH,
  TRIBUTE_RATE,
  NAVAL_BLOCKADE_REVENUE_PENALTY,
  SHIP_ACQUISITION_COST,
  SHIP_WEEKLY_UPKEEP,
  DEBT_INFLUENCE_PENALTY,
  HOUSE_ATTRIBUTE_KEYS,
  INVESTABLE_ATTRIBUTES,
  ATTRIBUTE_LABELS,
  TROOP_UPKEEP_PER_100,
  getTierForValue,
  getDefenseUpkeep,
  getAttributeClassification,
  computeBaseRevenue,
  getLawModifierRate,
  getInvestmentStepCost,
  calculateInvestmentCost,
  computeHouseMetrics,
  formatInt,
  formatGold,
  formatHouseManagementSheet,
  buildHouseWizardEmbedAndComponents,
  parsePtNumber,
  parsePtBoolean,
  ATTR_KEY_ALIASES,
  parseInvestmentLine,
  parseHouseManagementForm,
};
