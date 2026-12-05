const crypto = require('node:crypto');
const mongoose = require('mongoose');
const { RpHouse } = require('../models/RpHouse');

const VALID_REGION_IDS = new Set([
  'none',
  'stark',
  'arryn',
  'tully',
  'greyjoy',
  'lannister',
  'targaryen',
  'tyrell',
  'baratheon',
  'martell',
  'free-cities',
  'old-valyria',
  'dothraki-sea',
  'old-ghis',
  'red-waste',
  'yi-ti',
]);

const DEFAULT_RP_HOUSES = [
  { id: 'default-stark', name: 'Casa Stark', motto: 'O Inverno Está Chegando', crestUrl: '', regionId: 'stark', seat: 'Winterfell', sovereign: true, isDefault: true },
  { id: 'default-arryn', name: 'Casa Arryn', motto: 'Tão Alto Como a Honra', crestUrl: '', regionId: 'arryn', seat: 'Ninho da Águia', sovereign: true, isDefault: true },
  { id: 'default-tully', name: 'Casa Tully', motto: 'Família, Dever, Honra', crestUrl: '', regionId: 'tully', seat: 'Correrrio', sovereign: true, isDefault: true },
  { id: 'default-greyjoy', name: 'Casa Greyjoy', motto: 'Nós Não Semeamos', crestUrl: '', regionId: 'greyjoy', seat: 'Pyke', sovereign: true, isDefault: true },
  { id: 'default-lannister', name: 'Casa Lannister', motto: 'Ouça-me Rugir!', crestUrl: '', regionId: 'lannister', seat: 'Rochedo Casterly', sovereign: true, isDefault: true },
  { id: 'default-targaryen', name: 'Casa Targaryen', motto: 'Fogo e Sangue', crestUrl: '', regionId: 'targaryen', seat: 'Porto Real', sovereign: true, isDefault: true },
  { id: 'default-tyrell', name: 'Casa Tyrell', motto: 'Crescendo Fortes', crestUrl: '', regionId: 'tyrell', seat: 'Jardim de Cima', sovereign: true, isDefault: true },
  { id: 'default-baratheon', name: 'Casa Baratheon', motto: 'Nossa é a Fúria', crestUrl: '', regionId: 'baratheon', seat: 'Ponta Tempestade', sovereign: true, isDefault: true },
  { id: 'default-martell', name: 'Casa Martell', motto: 'Insubmissos, Não Curvados, Não Quebrados', crestUrl: '', regionId: 'martell', seat: 'Lançassolar', sovereign: true, isDefault: true },
];

const memoryStore = new Map();

function isMongoReady() {
  return mongoose.connection?.readyState === 1;
}

function getMemoryGuildList(guildId) {
  const key = String(guildId || 'default');
  if (!memoryStore.has(key)) {
    memoryStore.set(
      key,
      DEFAULT_RP_HOUSES.map((h) => ({ ...h, guildId: key })),
    );
  }
  return memoryStore.get(key);
}

function validateRpHouseInput(body = {}) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const lord = typeof body.lord === 'string' ? body.lord.trim() : '';
  const motto = typeof body.motto === 'string' ? body.motto.trim() : '';
  const seat = typeof body.seat === 'string' ? body.seat.trim() : '';
  const regionId = typeof body.regionId === 'string' ? body.regionId.trim() : '';
  const locationId = typeof body.locationId === 'string' ? body.locationId.trim() : '';
  const crestUrl = typeof body.crestUrl === 'string' ? body.crestUrl.trim() : '';

  if (!name || name.length > 80) {
    throw Object.assign(new Error('Informe um nome válido para a casa (máx. 80 caracteres).'), { status: 400 });
  }
  if (!VALID_REGION_IDS.has(regionId)) {
    throw Object.assign(new Error('Selecione uma localidade/região válida do mapa.'), { status: 400 });
  }
  if (locationId && !/^[a-z0-9-]+$/i.test(locationId)) {
    throw Object.assign(new Error('Localidade exata inválida.'), { status: 400 });
  }
  const isHttpUrl = /^https?:\/\/\S+$/i.test(crestUrl);
  const isDataImg = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(crestUrl);
  if (crestUrl && !isHttpUrl && !isDataImg) {
    throw Object.assign(new Error('Envie um arquivo de imagem válido (PNG, JPG, WebP ou GIF) ou uma URL http(s).'), { status: 400 });
  }
  if (crestUrl.length > 280000) {
    throw Object.assign(new Error('A imagem do brasão excede o tamanho máximo permitido.'), { status: 400 });
  }

  return {
    name,
    lord: lord.slice(0, 80),
    motto: motto.slice(0, 160),
    seat: seat.slice(0, 80),
    regionId,
    locationId: locationId.slice(0, 60),
    crestUrl,
    playable: Boolean(body.playable),
    sovereign: Boolean(body.sovereign),
  };
}

function isLegacyDefaultSovereign(doc) {
  return (
    doc.sovereign === undefined &&
    !doc.locationId &&
    DEFAULT_RP_HOUSES.some((d) => d.name === doc.name && d.regionId === doc.regionId)
  );
}

function serializeDoc(doc) {
  return {
    id: String(doc._id ?? doc.id),
    guildId: doc.guildId,
    name: doc.name,
    lord: doc.lord || '',
    motto: doc.motto || '',
    crestUrl: doc.crestUrl || '',
    regionId: doc.regionId,
    locationId: doc.locationId || '',
    seat: doc.seat || '',
    playable: Boolean(doc.playable),
    sovereign: doc.sovereign === undefined ? isLegacyDefaultSovereign(doc) : Boolean(doc.sovereign),
  };
}

async function ensureSeeded(guildId) {
  const count = await RpHouse.countDocuments({ guildId });
  if (count === 0) {
    await RpHouse.insertMany(
      DEFAULT_RP_HOUSES.map((h) => ({
        guildId,
        name: h.name,
        motto: h.motto,
        crestUrl: h.crestUrl,
        regionId: h.regionId,
        seat: h.seat,
        sovereign: Boolean(h.sovereign),
      })),
    );
  }
}

async function listRpHouses(guildId) {
  if (!isMongoReady()) {
    return getMemoryGuildList(guildId).map(serializeDoc);
  }
  await ensureSeeded(guildId);
  const docs = await RpHouse.find({ guildId }).sort({ createdAt: 1 }).lean();
  return docs.map(serializeDoc);
}

async function listPublicRpHouses(guildId = null) {
  if (!isMongoReady()) {
    if (guildId) return getMemoryGuildList(guildId).map(serializeDoc);
    const first = [...memoryStore.values()][0];
    return (first || DEFAULT_RP_HOUSES).map(serializeDoc);
  }
  const filter = guildId ? { guildId } : {};
  const docs = await RpHouse.find(filter).sort({ createdAt: 1 }).lean();
  if (docs.length === 0) return DEFAULT_RP_HOUSES.map(serializeDoc);
  return docs.map(serializeDoc);
}

async function createRpHouse(body, guildId) {
  const data = validateRpHouseInput(body);
  if (!isMongoReady()) {
    const list = getMemoryGuildList(guildId);
    const item = { id: crypto.randomUUID(), guildId, ...data };
    list.push(item);
    return serializeDoc(item);
  }
  await ensureSeeded(guildId);
  const created = await RpHouse.create({ guildId, ...data });
  return serializeDoc(created);
}

async function updateRpHouse(id, body, guildId) {
  const data = validateRpHouseInput(body);
  if (!isMongoReady()) {
    const list = getMemoryGuildList(guildId);
    const idx = list.findIndex((h) => String(h.id) === String(id));
    if (idx === -1) throw Object.assign(new Error('Casa não encontrada.'), { status: 404 });
    list[idx] = { ...list[idx], ...data };
    return serializeDoc(list[idx]);
  }
  const updated = await RpHouse.findOneAndUpdate({ _id: id, guildId }, data, { new: true }).lean();
  if (!updated) throw Object.assign(new Error('Casa não encontrada.'), { status: 404 });
  return serializeDoc(updated);
}

async function deleteRpHouse(id, guildId) {
  if (!isMongoReady()) {
    const list = getMemoryGuildList(guildId);
    const idx = list.findIndex((h) => String(h.id) === String(id));
    if (idx === -1) throw Object.assign(new Error('Casa não encontrada.'), { status: 404 });
    list.splice(idx, 1);
    return;
  }
  const deleted = await RpHouse.findOneAndDelete({ _id: id, guildId });
  if (!deleted) throw Object.assign(new Error('Casa não encontrada.'), { status: 404 });
}

module.exports = {
  listRpHouses,
  listPublicRpHouses,
  createRpHouse,
  updateRpHouse,
  deleteRpHouse,
};
