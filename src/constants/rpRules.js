const crypto = require('node:crypto');

const SHEET_STATUSES = Object.freeze({
  PETICAO_PENDENTE: 'PETICAO_PENDENTE',
  RASCUNHO: 'RASCUNHO',
  EM_ANALISE: 'EM_ANALISE',
  AJUSTES_SOLICITADOS: 'AJUSTES_SOLICITADOS',
  ATIVA: 'ATIVA',
  EM_REVISAO: 'EM_REVISAO',
  ARQUIVADA: 'ARQUIVADA',
  REPROVADA: 'REPROVADA',
  EXPIRADA: 'EXPIRADA',
});

const STATUS_LABELS = Object.freeze({
  PETICAO_PENDENTE: 'Petição Pendente',
  RASCUNHO: 'Em Cadastro (Rascunho)',
  EM_ANALISE: 'Em Análise pela Staff',
  AJUSTES_SOLICITADOS: 'Ajustes Solicitados',
  ATIVA: 'Ativa',
  EM_REVISAO: 'Ativa (Revisão Pendente)',
  ARQUIVADA: 'Arquivada',
  REPROVADA: 'Reprovada',
  EXPIRADA: 'Expirada',
});

const WIZARD_STEPS = Object.freeze(['identity', 'classification', 'attributes', 'story']);

const STEP_LABELS = Object.freeze({
  identity: '1. Identidade',
  classification: '2. Classificação',
  attributes: '3. Atributos',
  story: '4. História',
});

const STEP_SHORT_CODES = Object.freeze({
  identity: 'i',
  classification: 'c',
  attributes: 'a',
  story: 's',
});

const SHORT_CODE_TO_STEP = Object.freeze({
  i: 'identity',
  c: 'classification',
  a: 'attributes',
  s: 'story',
});

const PLAYER_TITLES = Object.freeze([
  { id: 'Plebeu', label: 'Plebeu', pointCap: 18, maxPerAttr: 6, staffOnly: false },
  { id: 'Cavaleiro', label: 'Cavaleiro', pointCap: 22, maxPerAttr: 7, staffOnly: false },
  { id: 'Lorde/Lady', label: 'Lorde/Lady', pointCap: 26, maxPerAttr: 8, staffOnly: false },
]);

const STAFF_ONLY_TITLES = Object.freeze([
  { id: 'Príncipe/Princesa', label: 'Príncipe/Princesa', pointCap: 29, maxPerAttr: 9, staffOnly: true },
  { id: 'Soberano/Soberana', label: 'Soberano/Soberana', pointCap: 30, maxPerAttr: 9, staffOnly: true },
  { id: 'Rei/Rainha', label: 'Rei/Rainha', pointCap: 32, maxPerAttr: 10, staffOnly: true },
]);

const ALL_TITLES = Object.freeze([...PLAYER_TITLES, ...STAFF_ONLY_TITLES]);

const TITLE_MAP = new Map(ALL_TITLES.map((item) => [item.id, item]));

const RANKS = Object.freeze([
  'Recruta',
  'Escudeiro',
  'Juramentado',
  'Veterano',
  'Capitão',
  'Conselheiro',
  'Herdeiro',
  'Líder de Casa',
]);

const ARCHETYPES = Object.freeze([
  'Guerreiro',
  'Estrategista',
  'Diplomata',
  'Espião',
  'Erudito',
  'Mercador',
  'Explorador',
  'Devoto',
]);

const ATTRIBUTE_SPECS = Object.freeze([
  { key: 'martial', label: 'Marcialidade' },
  { key: 'intrigue', label: 'Intriga' },
  { key: 'diplomacy', label: 'Diplomacia' },
  { key: 'vigor', label: 'Vigor' },
  { key: 'erudition', label: 'Erudição' },
]);

const ATTRIBUTE_KEYS = Object.freeze(ATTRIBUTE_SPECS.map((a) => a.key));

const REGION_LABELS = Object.freeze({
  stark: 'O Norte',
  arryn: 'O Vale',
  tully: 'Terras Fluviais',
  greyjoy: 'Ilhas de Ferro',
  lannister: 'Terras Ocidentais',
  targaryen: 'Terras da Coroa',
  tyrell: 'A Campina',
  baratheon: 'Terras da Tempestade',
  martell: 'Dorne',
  'free-cities': 'Cidades Livres',
  'old-valyria': 'Antiga Valíria',
  'dothraki-sea': 'Mar Dothraki',
  'old-ghis': 'Baía dos Escravos',
  'red-waste': 'Deserto Vermelho',
  'yi-ti': 'Yi Ti',
  none: 'Sem Região',
});

function getRegionLabel(regionId) {
  return REGION_LABELS[String(regionId || '').trim()] || String(regionId || 'Desconhecida');
}

function getTitleSpec(title) {
  return TITLE_MAP.get(String(title || '').trim()) || null;
}

function isStaffOnlyTitle(title) {
  const spec = getTitleSpec(title);
  return Boolean(spec?.staffOnly);
}

function validateTitleSelection(title, allowStaffOnly = false) {
  const spec = getTitleSpec(title);
  if (!spec) {
    return { valid: false, error: 'Título inválido. Selecione uma opção permitida.' };
  }
  if (spec.staffOnly && !allowStaffOnly) {
    return {
      valid: false,
      error: `O título **${spec.label}** só pode ser atribuído pela Staff.`,
    };
  }
  return { valid: true, spec };
}

function validateIdentity(identity = {}) {
  const errors = [];
  const name = String(identity.name || '').trim();
  const age = Number(identity.age);
  const region = String(identity.region || '').trim();
  const religion = String(identity.religion || '').trim();
  const epithet = String(identity.epithet || '').trim();

  if (name.length < 2 || name.length > 80) {
    errors.push('Nome do personagem deve ter entre 2 e 80 caracteres.');
  }
  if (!Number.isInteger(age) || age < 12 || age > 120) {
    errors.push('Idade deve ser um número inteiro entre 12 e 120.');
  }
  if (region.length < 2 || region.length > 80) {
    errors.push('Região de origem deve ter entre 2 e 80 caracteres.');
  }
  if (religion.length < 2 || religion.length > 80) {
    errors.push('Religião deve ter entre 2 e 80 caracteres.');
  }
  if (epithet.length > 80) {
    errors.push('Alcunha deve ter no máximo 80 caracteres.');
  }

  return {
    valid: errors.length === 0,
    errors,
    data: { name, age, region, religion, epithet },
  };
}

function validateClassification(classification = {}, allowStaffOnly = false) {
  const errors = [];
  const title = String(classification.title || '').trim();
  const rank = String(classification.rank || '').trim();
  const archetype = String(classification.archetype || '').trim();

  const titleCheck = validateTitleSelection(title, allowStaffOnly);
  if (!titleCheck.valid) errors.push(titleCheck.error);
  if (!RANKS.includes(rank)) errors.push('Rank inválido.');
  if (!ARCHETYPES.includes(archetype)) errors.push('Arquétipo inválido.');

  return {
    valid: errors.length === 0,
    errors,
    data: { title, rank, archetype },
  };
}

function validateAttributesForTitle(attributes = {}, title) {
  const errors = [];
  const spec = getTitleSpec(title);
  if (!spec) {
    return {
      valid: false,
      errors: ['Defina um Título válido na etapa de Classificação antes de preencher os Atributos.'],
      total: 0,
      pointCap: 0,
      maxPerAttr: 0,
      data: null,
    };
  }

  const parsed = {};
  let total = 0;

  for (const attr of ATTRIBUTE_SPECS) {
    const raw = attributes[attr.key];
    const value = Number(raw);
    if (!Number.isInteger(value) || value < 1 || value > 10) {
      errors.push(`${attr.label} deve ser um número inteiro entre 1 e 10.`);
      continue;
    }
    if (value > spec.maxPerAttr) {
      errors.push(`${attr.label} (${value}) excede o máximo permitido para ${spec.label} (${spec.maxPerAttr}).`);
    }
    parsed[attr.key] = value;
    total += value;
  }

  if (errors.length === 0 && total > spec.pointCap) {
    errors.push(`Soma dos atributos (${total}) excede o teto de ${spec.pointCap} pontos para ${spec.label}.`);
  }

  return {
    valid: errors.length === 0,
    errors,
    total,
    pointCap: spec.pointCap,
    maxPerAttr: spec.maxPerAttr,
    data: parsed,
  };
}

function validateStory(storySnapshot = {}, minChars = 150, maxChars = 16000) {
  const text = String(storySnapshot?.text || '').trim();
  const len = text.length;
  const errors = [];
  if (len < minChars) {
    errors.push(`A história capturada precisa ter pelo menos ${minChars} caracteres (atual: ${len}).`);
  }
  if (len > maxChars) {
    errors.push(`A história capturada excede o limite de ${maxChars} caracteres (atual: ${len}).`);
  }
  return { valid: errors.length === 0, errors, charCount: len };
}

function evaluateSheetCompleteness(sheet, config = {}) {
  const minChars = Number(config.storyMinChars) || 150;
  const maxChars = Number(config.storyMaxChars) || 16000;
  const allowStaffOnly = isStaffOnlyTitle(sheet?.classification?.title);

  const identity = validateIdentity(sheet?.identity);
  const classification = validateClassification(sheet?.classification, allowStaffOnly);
  const attributes = validateAttributesForTitle(sheet?.attributes, sheet?.classification?.title);
  const story = validateStory(sheet?.storySnapshot, minChars, maxChars);

  const steps = {
    identity: identity.valid,
    classification: classification.valid,
    attributes: attributes.valid,
    story: story.valid,
  };
  const missingSteps = WIZARD_STEPS.filter((step) => !steps[step]);
  const errors = [
    ...identity.errors,
    ...classification.errors,
    ...attributes.errors,
    ...story.errors,
  ];

  return {
    ready: missingSteps.length === 0,
    steps,
    missingSteps,
    errors,
    attributeTotal: attributes.total,
    attributeCap: attributes.pointCap,
  };
}

function generateProtocol() {
  const year = new Date().getUTCFullYear();
  const code = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `DL-${year}-${code}`;
}

function encodeStepsToShortCsv(steps = []) {
  return steps
    .map((s) => STEP_SHORT_CODES[s])
    .filter(Boolean)
    .join(',');
}

function decodeShortCsvToSteps(csv = '') {
  return String(csv || '')
    .split(',')
    .map((code) => SHORT_CODE_TO_STEP[code.trim()])
    .filter(Boolean);
}

function formatAttributesInline(attributes = {}) {
  return ATTRIBUTE_SPECS.map((spec) => `${spec.label}: **${attributes?.[spec.key] ?? 0}**`).join(' | ');
}

function buildRevisionDiff(currentSheet, proposed = {}) {
  const lines = [];
  const curId = currentSheet.identity || {};
  const nextId = proposed.proposedIdentity || {};

  if (nextId.name && nextId.name !== curId.name) {
    lines.push(`• **Nome:** ${curId.name || '—'} → ${nextId.name}`);
  }
  if (Number.isInteger(nextId.age) && nextId.age !== curId.age) {
    lines.push(`• **Idade:** ${curId.age ?? '—'} → ${nextId.age}`);
  }
  if (nextId.epithet !== undefined && nextId.epithet !== (curId.epithet || '')) {
    lines.push(`• **Alcunha:** ${curId.epithet || '—'} → ${nextId.epithet || '—'}`);
  }
  if (nextId.religion && nextId.religion !== curId.religion) {
    lines.push(`• **Religião:** ${curId.religion || '—'} → ${nextId.religion}`);
  }

  if (proposed.proposedAttributes) {
    for (const spec of ATTRIBUTE_SPECS) {
      const oldVal = currentSheet.attributes?.[spec.key] ?? 0;
      const newVal = proposed.proposedAttributes[spec.key];
      if (Number.isInteger(newVal) && newVal !== oldVal) {
        lines.push(`• **${spec.label}:** ${oldVal} → ${newVal}`);
      }
    }
  }

  if (proposed.proposedStoryText && proposed.proposedStoryText.trim()) {
    lines.push(`• **Adendo de História:** +${proposed.proposedStoryText.trim().length} caracteres`);
  }

  return lines.join('\n');
}

function parseAttributesInputLine(input = '') {
  const numbers = String(input || '')
    .trim()
    .split(/[\s,;/|-]+/)
    .filter(Boolean)
    .map((token) => Number(token));
  if (numbers.length !== ATTRIBUTE_KEYS.length || numbers.some((n) => !Number.isInteger(n))) {
    return null;
  }
  const result = {};
  ATTRIBUTE_KEYS.forEach((key, idx) => {
    result[key] = numbers[idx];
  });
  return result;
}

module.exports = {
  SHEET_STATUSES,
  STATUS_LABELS,
  WIZARD_STEPS,
  STEP_LABELS,
  PLAYER_TITLES,
  STAFF_ONLY_TITLES,
  ALL_TITLES,
  RANKS,
  ARCHETYPES,
  ATTRIBUTE_SPECS,
  ATTRIBUTE_KEYS,
  REGION_LABELS,
  getRegionLabel,
  getTitleSpec,
  isStaffOnlyTitle,
  validateTitleSelection,
  validateIdentity,
  validateClassification,
  validateAttributesForTitle,
  validateStory,
  evaluateSheetCompleteness,
  generateProtocol,
  encodeStepsToShortCsv,
  decodeShortCsvToSteps,
  formatAttributesInline,
  buildRevisionDiff,
  parseAttributesInputLine,
};
