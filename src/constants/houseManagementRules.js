const HOUSE_INITIAL_POINTS_BUDGET = 300;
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
  { max: 10, defUpkeep: 150, lawMod: -0.3, investCost: { defesa: 2000, lei: 1000, poder: 2000, populacao: 1000, riqueza: 5000 } },
  { max: 30, defUpkeep: 400, lawMod: -0.15, investCost: { defesa: 4000, lei: 2000, poder: 4000, populacao: 2000, riqueza: 10000 } },
  { max: 50, defUpkeep: 1000, lawMod: 0, investCost: { defesa: 7000, lei: 4000, poder: 6000, populacao: 4000, riqueza: 15000 } },
  { max: 70, defUpkeep: 2500, lawMod: 0.05, investCost: { defesa: 10000, lei: 6000, poder: 8000, populacao: 6000, riqueza: 20000 } },
  { max: 90, defUpkeep: 6000, lawMod: 0.1, investCost: { defesa: 13000, lei: 8000, poder: 10000, populacao: 8000, riqueza: 25000 } },
  { max: 100, defUpkeep: 12000, lawMod: 0.15, investCost: { defesa: 15000, lei: 10000, poder: 15000, populacao: 10000, riqueza: 30000 } },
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

function computeHouseMetrics(record, house = {}) {
  const defesa = Math.max(0, Math.min(100, Number(record.defesa) || 0));
  const influencia = Math.max(0, Math.min(100, Number(record.influencia) || 0));
  const lei = Math.max(0, Math.min(100, Number(record.lei) || 0));
  const poder = Math.max(0, Math.min(100, Number(record.poder) || 0));
  const populacao = Math.max(0, Math.min(100, Number(record.populacao) || 0));
  const riqueza = Math.max(0, Math.min(100, Number(record.riqueza) || 0));
  const terras = Math.max(0, Math.min(100, Number(record.terras) || 0));

  const totalAtributos = defesa + influencia + lei + poder + populacao + riqueza + terras;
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

  const arrecadacaoBruta = riqueza * BASE_REVENUE_PER_WEALTH;
  const arrecadacaoBase = record.bloqueioNaval
    ? Math.round(arrecadacaoBruta * (1 - NAVAL_BLOCKADE_REVENUE_PENALTY))
    : arrecadacaoBruta;

  const modificadorLeiRate = getLawModifierRate(lei);
  const modificadorLeiValor = Math.round(arrecadacaoBase * modificadorLeiRate);

  const tributosRecebidos = Math.max(0, Number(record.tributosRecebidos) || 0);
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

function formatHouseManagementSheet(house, record, { defaultSuserano = '', defaultVassalos = '' } = {}) {
  const m = computeHouseMetrics(record, house);
  const sede = house.seat || 'Não definida';
  const lorde = house.noLord ? 'Sem Lorde' : house.lord || 'Não definido';
  const suserano = record.suserano || defaultSuserano || (house.isRoyal ? 'Nenhum (Coroa)' : 'Não definido');
  const vassalos = record.vassalos || defaultVassalos || 'Nenhum';

  const tributeNote = m.hasManualTribute
    ? ' *(manual)*'
    : m.isTributeExempt
      ? ' *(isenta)*'
      : ' *(20% da base)*';
  const blockadeNote = record.bloqueioNaval ? ' *(bloqueio naval −20%)*' : '';

  return [
    '### 👑 IDENTIFICAÇÃO',
    `**Casa:** ${house.name}`,
    `**Sede:** ${sede}`,
    `**Lorde:** ${lorde}`,
    `**Suserano:** ${suserano}`,
    `**Vassalos:** ${vassalos}`,
    '',
    '### 📊 ATRIBUTOS',
    `**Defesa:** ${formatAttr(record.defesa)}`,
    `**Influência:** ${formatAttr(record.influencia)}`,
    `**Lei:** ${formatAttr(record.lei)}`,
    `**Poder:** ${formatAttr(record.poder)}`,
    `**População:** ${formatAttr(record.populacao)}`,
    `**Riqueza:** ${formatAttr(record.riqueza)}`,
    `**Terras:** ${formatAttr(record.terras)}`,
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
    `**Tributos recebidos:** ${formatGold(m.tributosRecebidos)}`,
    `**Tributos pagos:** ${formatGold(m.tributosPagos)}${tributeNote}`,
    `**Manutenção militar:** ${formatGold(m.manutencaoMilitar)}`,
    `**Manutenção defensiva:** ${formatGold(m.manutencaoDefensiva)}`,
    `**Manutenção naval:** ${formatGold(m.manutencaoNaval)}`,
    `**Saldo semanal:** ${formatGold(m.saldoSemanal, { signed: true })}`,
  ].join('\n');
}

module.exports = {
  HOUSE_INITIAL_POINTS_BUDGET,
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
  getLawModifierRate,
  getInvestmentStepCost,
  calculateInvestmentCost,
  computeHouseMetrics,
  formatInt,
  formatGold,
  formatHouseManagementSheet,
};
