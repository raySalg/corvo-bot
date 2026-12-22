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
  RASCUNHO: 'Em Preenchimento',
  EM_ANALISE: 'Aguardando Aprovação',
  AJUSTES_SOLICITADOS: 'Ajustes Solicitados',
  ATIVA: 'Aprovada (Ativa)',
  EM_REVISAO: 'Ativa (Revisão Pendente)',
  ARQUIVADA: 'Arquivada',
  REPROVADA: 'Reprovada',
  EXPIRADA: 'Expirada',
});

const WIZARD_STEPS = Object.freeze(['identity', 'attributes', 'skills', 'blessing']);

const STEP_LABELS = Object.freeze({
  identity: 'Identidade',
  attributes: 'Atributos',
  skills: 'Habilidades',
  blessing: 'Bênção Inicial',
  secrets: 'Segredos',
  sovereign: 'Lorde Soberano',
});

const STEP_SHORT_CODES = Object.freeze({
  identity: 'i',
  attributes: 'a',
  skills: 'h',
  blessing: 'b',
});

const SHORT_CODE_TO_STEP = Object.freeze({
  i: 'identity',
  a: 'attributes',
  h: 'skills',
  b: 'blessing',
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
  {
    key: 'social',
    label: 'Social',
    summary: 'Persuasão, etiqueta, reputação, negociação e liderança.',
  },
  {
    key: 'fisico',
    label: 'Físico',
    summary: 'Força, vigor, resistência, tolerância à dor e recuperação.',
  },
  {
    key: 'destreza',
    label: 'Destreza',
    summary: 'Agilidade, precisão, reflexos, coordenação e furtividade.',
  },
  {
    key: 'intelecto',
    label: 'Intelecto',
    summary: 'Conhecimento, investigação, lógica, estratégia e técnica.',
  },
  {
    key: 'sabedoria',
    label: 'Sabedoria',
    summary: 'Percepção, intuição, vontade, orientação e leitura do ambiente.',
  },
]);

const ATTRIBUTE_KEYS = Object.freeze(ATTRIBUTE_SPECS.map((a) => a.key));
const ATTRIBUTE_MAP = new Map(ATTRIBUTE_SPECS.map((a) => [a.key, a]));

const ATTRIBUTE_GRADES = Object.freeze([
  {
    id: 'Excelente',
    label: 'Excelente',
    specialty: 'Até nível 3',
    potential: 'Ápice',
  },
  {
    id: 'Ótimo',
    label: 'Ótimo',
    specialty: 'Até nível 2',
    potential: 'Excelente',
  },
  {
    id: 'Bom',
    label: 'Bom',
    specialty: 'Até nível 1',
    potential: 'Ótimo',
  },
  {
    id: 'Mediano',
    label: 'Mediano',
    specialty: 'Sem especialidade',
    potential: 'Bom',
  },
  {
    id: 'Péssimo',
    label: 'Péssimo',
    specialty: 'Debilidade (−20; habilidades bloqueadas)',
    potential: 'Ruim (retirada da penalidade)',
  },
]);

const ATTRIBUTE_GRADE_IDS = Object.freeze(ATTRIBUTE_GRADES.map((g) => g.id));
const GRADE_NORMALIZE_MAP = new Map([
  ['excelente', 'Excelente'],
  ['otimo', 'Ótimo'],
  ['ótimo', 'Ótimo'],
  ['bom', 'Bom'],
  ['mediano', 'Mediano'],
  ['pessimo', 'Péssimo'],
  ['péssimo', 'Péssimo'],
]);

const REQUIRED_SKILLS_COUNT = 5;

const SKILLS_CATALOG = Object.freeze([
  // Social (12)
  { id: 'presenca-imponente', name: 'Presença Imponente', attribute: 'social', bonus: '+25', test: 'Presença / Intimidação' },
  { id: 'cortesia-impecavel', name: 'Cortesia Impecável', attribute: 'social', bonus: '+15', test: 'Dissimulação Social' },
  { id: 'oratoria-cativante', name: 'Oratória Cativante', attribute: 'social', bonus: '+25', test: 'Persuasão' },
  { id: 'beleza-magnetica', name: 'Beleza Magnética', attribute: 'social', bonus: '+25', test: 'Sedução' },
  { id: 'lingua-de-prata', name: 'Língua de Prata', attribute: 'social', bonus: '+25', test: 'Engodo' },
  { id: 'negociador', name: 'Negociador', attribute: 'social', bonus: '+25', test: 'Negociação' },
  { id: 'homem-de-palavra', name: 'Homem de Palavra', attribute: 'social', bonus: '+25', test: 'Confiança' },
  { id: 'diplomata-de-corte', name: 'Diplomata de Corte', attribute: 'social', bonus: '+15', test: 'Dissimulação / Etiqueta' },
  { id: 'favor-popular', name: 'Favor Popular', attribute: 'social', bonus: '+15', test: 'Reputação' },
  { id: 'voz-de-comando', name: 'Voz de Comando', attribute: 'social', bonus: '+25', test: 'Liderança' },
  { id: 'conselheiro', name: 'Conselheiro', attribute: 'social', bonus: '+25', test: 'Persuasão' },
  { id: 'autoridade-moral', name: 'Autoridade Moral', attribute: 'social', bonus: '+25', test: 'Persuasão Moral' },

  // Físico (12)
  { id: 'constituicao-robusta', name: 'Constituição Robusta', attribute: 'fisico', bonus: '+25', test: 'Vigor' },
  { id: 'armadura-familiar', name: 'Armadura Familiar', attribute: 'fisico', bonus: '+15', test: 'Vigor em Armadura' },
  { id: 'atleta', name: 'Atleta', attribute: 'fisico', bonus: '+25', test: 'Estamina / Atletismo' },
  { id: 'tolerancia-a-toxinas', name: 'Tolerância a Toxinas', attribute: 'fisico', bonus: '+25', test: 'Resistência' },
  { id: 'recuperacao-veloz', name: 'Recuperação Veloz', attribute: 'fisico', bonus: '+15', test: 'Cura / Recuperação' },
  { id: 'forca-bruta', name: 'Força Bruta', attribute: 'fisico', bonus: '+25', test: 'Força' },
  { id: 'primeiros-socorros', name: 'Primeiros Socorros', attribute: 'fisico', bonus: '+25', test: 'Medicina de Campo' },
  { id: 'tolerancia-a-dor', name: 'Tolerância à Dor', attribute: 'fisico', bonus: '+25', test: 'Dor / Choque' },
  { id: 'equilibrio-marcial', name: 'Equilíbrio Marcial', attribute: 'fisico', bonus: '+15', test: 'Acrobacia Física' },
  { id: 'punhos-pesados', name: 'Punhos Pesados', attribute: 'fisico', bonus: '+15', test: 'Dano Desarmado' },
  { id: 'pegada-de-ferro', name: 'Pegada de Ferro', attribute: 'fisico', bonus: '+25', test: 'Resistência a Desarme' },
  { id: 'veterano-de-batalha', name: 'Veterano de Batalha', attribute: 'fisico', bonus: '+25', test: 'Choque Físico' },

  // Destreza (13)
  { id: 'reflexos-de-duelista', name: 'Reflexos de Duelista', attribute: 'destreza', bonus: '+25', test: 'Iniciativa' },
  { id: 'maos-firmes', name: 'Mãos Firmes', attribute: 'destreza', bonus: '+25', test: 'Precisão' },
  { id: 'passos-silenciosos', name: 'Passos Silenciosos', attribute: 'destreza', bonus: '+25', test: 'Furtividade' },
  { id: 'cavaleiro', name: 'Cavaleiro', attribute: 'destreza', bonus: '+25', test: 'Cavalgar' },
  { id: 'equilibrio-natural', name: 'Equilíbrio Natural', attribute: 'destreza', bonus: '+15', test: 'Acrobacia' },
  { id: 'golpe-de-precisao', name: 'Golpe de Precisão', attribute: 'destreza', bonus: '+25', test: 'Ataque' },
  { id: 'maos-livres-na-sela', name: 'Mãos Livres na Sela', attribute: 'destreza', bonus: '+25', test: 'Cavalgar' },
  { id: 'prestidigitacao', name: 'Prestidigitação', attribute: 'destreza', bonus: '+25', test: 'Prestidigitação' },
  { id: 'arqueiro', name: 'Arqueiro', attribute: 'destreza', bonus: '+25', test: 'Pontaria' },
  { id: 'escalador', name: 'Escalador', attribute: 'destreza', bonus: '+25', test: 'Acrobacia / Escalada' },
  { id: 'arremesso-certeiro', name: 'Arremesso Certeiro', attribute: 'destreza', bonus: '+25', test: 'Pontaria de Arremesso' },
  { id: 'evasao', name: 'Evasão', attribute: 'destreza', bonus: '+25', test: 'Evasão' },
  { id: 'cacador-de-dragoes', name: 'Caçador de Dragões', attribute: 'destreza', bonus: '+25', test: 'Ataque' },

  // Intelecto (12)
  { id: 'investigador', name: 'Investigador', attribute: 'intelecto', bonus: '+25', test: 'Investigação' },
  { id: 'toxicologista', name: 'Toxicologista', attribute: 'intelecto', bonus: '+25', test: 'Alquimia de Venenos' },
  { id: 'fisionomista', name: 'Fisionomista', attribute: 'intelecto', bonus: '+15', test: 'Reconhecimento' },
  { id: 'mente-analitica', name: 'Mente Analítica', attribute: 'intelecto', bonus: '+25', test: 'Lógica' },
  { id: 'erudicao', name: 'Erudição', attribute: 'intelecto', bonus: '+15', test: 'Conhecimento' },
  { id: 'estrategista', name: 'Estrategista', attribute: 'intelecto', bonus: '+25', test: 'Estratégia' },
  { id: 'heraldica-e-genealogia', name: 'Heráldica e Genealogia', attribute: 'intelecto', bonus: '+25', test: 'Conhecimento Nobiliárquico' },
  { id: 'cartografia-e-rotas', name: 'Cartografia e Rotas', attribute: 'intelecto', bonus: '+25', test: 'Navegação / Logística' },
  { id: 'alquimista', name: 'Alquimista', attribute: 'intelecto', bonus: '+25', test: 'Alquimia' },
  { id: 'arquitetura-e-estruturas', name: 'Arquitetura e Estruturas', attribute: 'intelecto', bonus: '+25', test: 'Engenharia' },
  { id: 'idiomas', name: 'Idiomas', attribute: 'intelecto', bonus: '+15', test: 'Linguagem' },
  { id: 'contabilidade', name: 'Contabilidade', attribute: 'intelecto', bonus: '+25', test: 'Gestão' },

  // Sabedoria (12)
  { id: 'mente-inabalavel', name: 'Mente Inabalável', attribute: 'sabedoria', bonus: '+25', test: 'Resistência Mental' },
  { id: 'atencao-ao-ambiente', name: 'Atenção ao Ambiente', attribute: 'sabedoria', bonus: '+25', test: 'Percepção' },
  { id: 'leitura-de-autoridade', name: 'Leitura de Autoridade', attribute: 'sabedoria', bonus: '+25', test: 'Intuição' },
  { id: 'olhar-de-cacador', name: 'Olhar de Caçador', attribute: 'sabedoria', bonus: '+25', test: 'Percepção Visual' },
  { id: 'calma-treinada', name: 'Calma Treinada', attribute: 'sabedoria', bonus: '+25', test: 'Resistência Mental' },
  { id: 'vontade-propria', name: 'Vontade Própria', attribute: 'sabedoria', bonus: '+25', test: 'Vontade' },
  { id: 'visao-na-penumbra', name: 'Visão na Penumbra', attribute: 'sabedoria', bonus: '+15', test: 'Percepção em Baixa Luz' },
  { id: 'sentido-de-trilha', name: 'Sentido de Trilha', attribute: 'sabedoria', bonus: '+15', test: 'Percepção de Viagem' },
  { id: 'orientacao', name: 'Orientação', attribute: 'sabedoria', bonus: '+15', test: 'Navegação Intuitiva' },
  { id: 'boticario', name: 'Boticário', attribute: 'sabedoria', bonus: '+25', test: 'Cura / Ervas' },
  { id: 'leitura-do-animo', name: 'Leitura do Ânimo', attribute: 'sabedoria', bonus: '+25', test: 'Percepção Social' },
  { id: 'instinto-de-guerra', name: 'Instinto de Guerra', attribute: 'sabedoria', bonus: '+25', test: 'Tática' },
]);

const SKILLS_BY_ID = new Map(SKILLS_CATALOG.map((s) => [s.id, s]));
const SKILLS_BY_ATTRIBUTE = Object.freeze(
  ATTRIBUTE_KEYS.reduce((acc, key) => {
    acc[key] = SKILLS_CATALOG.filter((s) => s.attribute === key);
    return acc;
  }, {}),
);

// Lista de bênçãos iniciais (vazia por enquanto; preencher quando a lista oficial for definida)
const BLESSING_CATEGORIES = Object.freeze([
  { id: 'mae', label: 'Bênção da Mãe' },
  { id: 'sete', label: 'Bênção dos Sete' },
  { id: 'magia', label: 'Bênção da Magia' },
  { id: 'conhecimento', label: 'Bênção do Conhecimento' },
  { id: 'valiria', label: 'Bênção de Valíria' },
]);

const INITIAL_BLESSINGS = Object.freeze([
  // Bênção da Mãe
  { id: 'ventre-abencoado', label: 'Ventre Abençoado', category: 'mae' },
  { id: 'desejo-da-donzela', label: 'Desejo da Donzela', category: 'mae' },
  { id: 'escolhido-pela-mae', label: 'Escolhido pela Mãe', category: 'mae' },
  { id: 'fertil', label: 'Fértil', category: 'mae' },
  // Bênção dos Sete
  { id: 'adorado-pelos-sete', label: 'Adorado pelos Sete', category: 'sete' },
  { id: 'favorecido-pela-fe', label: 'Favorecido pela Fé', category: 'sete' },
  { id: 'em-nome-do-povo', label: 'Em Nome do Povo', category: 'sete' },
  // Bênção da Magia
  { id: 'sonhos-de-dragao', label: 'Sonhos de Dragão', category: 'magia' },
  { id: 'vidente-verde', label: 'Vidente Verde', category: 'magia' },
  { id: 'sacerdotisa-de-rhllor', label: "Sacerdotisa de R'hllor", category: 'magia' },
  { id: 'a-bruxa', label: 'A Bruxa', category: 'magia' },
  { id: 'warg', label: 'Warg', category: 'magia' },
  // Bênção do Conhecimento
  { id: 'o-sabio', label: 'O Sábio', category: 'conhecimento' },
  { id: 'o-ferreiro', label: 'O Ferreiro', category: 'conhecimento' },
  { id: 'o-administrador', label: 'O Administrador', category: 'conhecimento' },
  { id: 'o-andarilho', label: 'O Andarilho', category: 'conhecimento' },
  { id: 'contatos', label: 'Contatos', category: 'conhecimento' },
  { id: 'o-aranha', label: 'O Aranha', category: 'conhecimento' },
  { id: 'herbologista', label: 'Herbologista', category: 'conhecimento' },
  // Bênção de Valíria
  { id: 'elo-intrinseco', label: 'Elo Intrínseco', category: 'valiria' },
  { id: 'predestinado', label: 'Predestinado', category: 'valiria' },
  { id: 'mestre-de-dragoes', label: 'Mestre de Dragões', category: 'valiria' },
  { id: 'cavaleiro-de-dragoes', label: 'Cavaleiro de Dragões', category: 'valiria' },
  { id: 'asas-velozes', label: 'Asas Velozes', category: 'valiria' },
  { id: 'fagulha-de-vida', label: 'Fagulha de Vida', category: 'valiria' },
  { id: 'dragao-de-viagem', label: 'Dragão de Viagem', category: 'valiria' },
  { id: 'dragao-fertil', label: 'Dragão Fértil', category: 'valiria' },
  { id: 'sangue-do-dragao', label: 'Sangue do Dragão', category: 'valiria' },
]);

// Vagas padrão das bênçãos (Corvo). Ausente = ilimitada.
const DEFAULT_BLESSING_SLOTS = Object.freeze({
  'favorecido-pela-fe': 2,
  'em-nome-do-povo': 1,
  'sonhos-de-dragao': 1,
  'vidente-verde': 1,
  'sacerdotisa-de-rhllor': 1,
  'a-bruxa': 1,
  'warg': 1,
  'predestinado': 3,
  'sangue-do-dragao': 2,
});

const BLESSING_CATEGORY_MAP = new Map(BLESSING_CATEGORIES.map((c) => [c.id, c]));
const BLESSINGS_BY_ID = new Map(INITIAL_BLESSINGS.map((b) => [b.id, b]));
const BLESSINGS_BY_CATEGORY = Object.freeze(
  BLESSING_CATEGORIES.reduce((acc, cat) => {
    acc[cat.id] = INITIAL_BLESSINGS.filter((b) => b.category === cat.id);
    return acc;
  }, {}),
);

function normalizeBlessingId(raw) {
  const str = String(raw || '').trim();
  if (!str) return '';
  if (BLESSINGS_BY_ID.has(str)) return str;
  const lower = str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  for (const item of INITIAL_BLESSINGS) {
    const labelNorm = item.label
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (labelNorm === lower || item.id === lower) return item.id;
  }
  return '';
}

function getBlessingSpec(idOrLabel) {
  const id = normalizeBlessingId(idOrLabel);
  return id ? BLESSINGS_BY_ID.get(id) || null : null;
}

function normalizeBlessingSlots(raw = {}) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [key, val] of Object.entries(raw)) {
    const id = normalizeBlessingId(key);
    if (!id) continue;
    if (val === null || val === undefined || val === '') continue;
    const num = Number(val);
    if (Number.isFinite(num) && num >= 0) {
      out[id] = Math.min(200, Math.floor(num));
    }
  }
  return out;
}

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

function normalizeAttributeGrade(raw) {
  const key = String(raw || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return GRADE_NORMALIZE_MAP.get(key) || '';
}

function normalizeAttributeGrades(attributes = {}) {
  const out = {};
  for (const spec of ATTRIBUTE_SPECS) {
    out[spec.key] = normalizeAttributeGrade(attributes?.[spec.key]);
  }
  return out;
}

function getWeakAttributeKey(attributes = {}) {
  const normalized = normalizeAttributeGrades(attributes);
  return ATTRIBUTE_KEYS.find((k) => normalized[k] === 'Péssimo') || null;
}

function validateAttributeGrades(attributes = {}) {
  const errors = [];
  const normalized = normalizeAttributeGrades(attributes);
  const used = new Map();

  for (const spec of ATTRIBUTE_SPECS) {
    const grade = normalized[spec.key];
    if (!grade) {
      errors.push(`Classifique o atributo **${spec.label}** (Excelente, Ótimo, Bom, Mediano ou Péssimo).`);
      continue;
    }
    if (used.has(grade)) {
      errors.push(
        `A classificação **${grade}** só pode ser usada uma vez (atribuída a ${used.get(grade)} e ${spec.label}).`,
      );
    } else {
      used.set(grade, spec.label);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    data: normalized,
    weakAttributeKey: getWeakAttributeKey(normalized),
  };
}

function normalizeSkillsList(rawSkills = []) {
  if (!Array.isArray(rawSkills)) return [];
  const seen = new Set();
  const result = [];
  for (const item of rawSkills) {
    const id = typeof item === 'string' ? item : item?.id;
    const spec = SKILLS_BY_ID.get(String(id || '').trim());
    if (!spec || seen.has(spec.id)) continue;
    seen.add(spec.id);
    result.push({
      id: spec.id,
      name: spec.name,
      attribute: spec.attribute,
      bonus: spec.bonus,
      level: Number.isInteger(item?.level) ? item.level : 0,
    });
  }
  return result;
}

function validateSkillsSelection(rawSkills = [], attributes = {}) {
  const errors = [];
  const skills = normalizeSkillsList(rawSkills);
  const weakKey = getWeakAttributeKey(attributes);

  if (skills.length !== REQUIRED_SKILLS_COUNT) {
    errors.push(
      `Selecione exatamente **${REQUIRED_SKILLS_COUNT} habilidades** iniciais (atual: ${skills.length}).`,
    );
  }

  if (weakKey) {
    const blocked = skills.filter((s) => s.attribute === weakKey);
    if (blocked.length > 0) {
      const attrLabel = ATTRIBUTE_MAP.get(weakKey)?.label || weakKey;
      errors.push(
        `Habilidades de **${attrLabel}** (Péssimo) ficam fora da seleção inicial: ${blocked.map((s) => s.name).join(', ')}.`,
      );
    }
  }

  return { valid: errors.length === 0, errors, data: skills };
}

function validateBlessingsSelection(rawBlessings = [], { allowEmpty = false } = {}) {
  const list = Array.isArray(rawBlessings)
    ? [...new Set(rawBlessings.map((b) => normalizeBlessingId(b)).filter(Boolean))]
    : [];
  if (INITIAL_BLESSINGS.length === 0) {
    return { valid: true, errors: [], data: list };
  }
  if (list.length === 0) {
    if (allowEmpty) return { valid: true, errors: [], data: [] };
    return { valid: false, errors: ['Escolha 1 bênção inicial.'], data: [] };
  }
  return { valid: true, errors: [], data: list.slice(0, 1) };
}

function validateIdentity(identity = {}) {
  const errors = [];
  const name = String(identity.name || '').trim();
  const rawAge = identity.age;
  const age =
    rawAge === null || rawAge === undefined || rawAge === ''
      ? null
      : Number(rawAge);
  const region = String(identity.region || '').trim();
  const religion = String(identity.religion || '').trim();
  const epithet = String(identity.epithet || '').trim();

  if (name.length < 2 || name.length > 80) {
    errors.push('Nome do personagem deve ter entre 2 e 80 caracteres.');
  }
  if (age !== null && (!Number.isInteger(age) || age < 1 || age > 150)) {
    errors.push('Idade deve ser um número inteiro válido (1 a 150).');
  }
  if (region.length > 80) {
    errors.push('Região de origem deve ter no máximo 80 caracteres.');
  }
  if (religion.length > 80) {
    errors.push('Religião deve ter no máximo 80 caracteres.');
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

function validateStory(storySnapshot = {}, minChars = 0, maxChars = 16000) {
  const text = String(storySnapshot?.text || '').trim();
  const len = text.length;
  const errors = [];
  if (minChars > 0 && len < minChars) {
    errors.push(`A história precisa ter pelo menos ${minChars} caracteres (atual: ${len}).`);
  }
  if (len > maxChars) {
    errors.push(`A história excede o limite de ${maxChars} caracteres (atual: ${len}).`);
  }
  return { valid: errors.length === 0, errors, charCount: len };
}

function evaluateSheetCompleteness(sheet) {
  const attributes = validateAttributeGrades(sheet?.attributes);
  const skills = validateSkillsSelection(sheet?.skills, sheet?.attributes);
  const blessing = validateBlessingsSelection(sheet?.blessings);
  const nomePersonagem = String(sheet?.identity?.name || '').trim();
  const identityValid = nomePersonagem.length > 0;

  const steps = {
    identity: identityValid,
    attributes: attributes.valid,
    skills: skills.valid,
    blessing: blessing.valid,
  };
  const missingSteps = WIZARD_STEPS.filter((step) => !steps[step]);
  const errors = [
    ...(identityValid ? [] : ['Informe o nome do personagem.']),
    ...attributes.errors,
    ...skills.errors,
    ...blessing.errors,
  ];

  return {
    ready: missingSteps.length === 0,
    steps,
    missingSteps,
    errors,
    weakAttributeKey: attributes.weakAttributeKey,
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
  const normalized = normalizeAttributeGrades(attributes);
  return ATTRIBUTE_SPECS.map((spec) => `${spec.label}: **${normalized[spec.key] || '—'}**`).join(' | ');
}

function formatAttributesMultiline(attributes = {}) {
  const normalized = normalizeAttributeGrades(attributes);
  return ATTRIBUTE_SPECS.map((spec) => {
    const grade = normalized[spec.key];
    const gradeSpec = ATTRIBUTE_GRADES.find((g) => g.id === grade);
    if (!gradeSpec) return `• **${spec.label}:** —`;
    return `• **${spec.label}:** ${gradeSpec.label} _(${gradeSpec.specialty})_`;
  }).join('\n');
}

function formatSkillsInline(rawSkills = []) {
  const skills = normalizeSkillsList(rawSkills);
  if (skills.length === 0) return 'Nenhuma habilidade selecionada (0/5)';
  return skills
    .map((s) => {
      const attrLabel = ATTRIBUTE_MAP.get(s.attribute)?.label || s.attribute;
      return `• **${s.name}** (${attrLabel} · **${s.bonus}** · Nível ${s.level})`;
    })
    .join('\n');
}

function formatBlessingsInline(rawBlessings = []) {
  const list = Array.isArray(rawBlessings) ? rawBlessings.filter(Boolean) : [];
  if (list.length > 0) {
    return list
      .map((entry) => {
        const spec = getBlessingSpec(entry);
        if (!spec) return String(entry);
        const cat = BLESSING_CATEGORY_MAP.get(spec.category)?.label || '';
        return cat ? `**${spec.label}** _(${cat})_` : `**${spec.label}**`;
      })
      .join(', ');
  }
  return 'Nenhuma bênção selecionada';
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
  if (proposed.proposedStoryText && proposed.proposedStoryText.trim()) {
    lines.push(`• **Adendo de História:** +${proposed.proposedStoryText.trim().length} caracteres`);
  }

  return lines.join('\n');
}

const GLOBAL_OPTIONS_ALLOWED_USER_ID = '931759237045047328';
const RESET_ALL_SHEETS_CONFIRM_PHRASE = 'RESETAR TODAS AS FICHAS';

module.exports = {
  GLOBAL_OPTIONS_ALLOWED_USER_ID,
  RESET_ALL_SHEETS_CONFIRM_PHRASE,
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
  ATTRIBUTE_MAP,
  ATTRIBUTE_GRADES,
  ATTRIBUTE_GRADE_IDS,
  REQUIRED_SKILLS_COUNT,
  SKILLS_CATALOG,
  SKILLS_BY_ID,
  SKILLS_BY_ATTRIBUTE,
  BLESSING_CATEGORIES,
  BLESSING_CATEGORY_MAP,
  INITIAL_BLESSINGS,
  BLESSINGS_BY_ID,
  BLESSINGS_BY_CATEGORY,
  normalizeBlessingId,
  getBlessingSpec,
  normalizeBlessingSlots,
  DEFAULT_BLESSING_SLOTS,
  REGION_LABELS,
  getRegionLabel,
  getTitleSpec,
  isStaffOnlyTitle,
  validateTitleSelection,
  normalizeAttributeGrade,
  normalizeAttributeGrades,
  getWeakAttributeKey,
  validateAttributeGrades,
  normalizeSkillsList,
  validateSkillsSelection,
  validateBlessingsSelection,
  validateIdentity,
  validateStory,
  evaluateSheetCompleteness,
  generateProtocol,
  encodeStepsToShortCsv,
  decodeShortCsvToSteps,
  formatAttributesInline,
  formatAttributesMultiline,
  formatSkillsInline,
  formatBlessingsInline,
  buildRevisionDiff,
};
