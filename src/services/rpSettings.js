const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const mongoose = require('mongoose');
const { RpSettings } = require('../models/RpSettings');

const FALLBACK_FILE = path.join(__dirname, '..', '..', 'data', 'rp-settings.json');
const DEFAULT_SETTINGS = {
  historyTitle: "História — Dragon's Legacy",
  historyContent: '',
  systemsTitle: 'Sistemas',
  systemsContent: '',
  systemsList: [],
};

const memoryStore = new Map();

function loadFallbackStore() {
  try {
    if (!fs.existsSync(FALLBACK_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(FALLBACK_FILE, 'utf8'));
    if (raw && typeof raw === 'object') {
      for (const [k, v] of Object.entries(raw)) {
        if (v && typeof v === 'object') memoryStore.set(k, v);
      }
    }
  } catch {
    // ignore
  }
}

function persistFallbackStore() {
  try {
    fs.mkdirSync(path.dirname(FALLBACK_FILE), { recursive: true });
    fs.writeFileSync(FALLBACK_FILE, JSON.stringify(Object.fromEntries(memoryStore.entries()), null, 2), 'utf8');
  } catch {
    // ignore
  }
}

loadFallbackStore();

function isMongoReady() {
  return mongoose.connection?.readyState === 1;
}

function sanitizeSystemsList(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const title = typeof item.title === 'string' ? item.title.trim().slice(0, 120) : '';
    if (!title) continue;
    const description = typeof item.description === 'string' ? item.description.trim().slice(0, 6000) : '';
    const bannerUrl = typeof item.bannerUrl === 'string' ? item.bannerUrl.trim() : '';
    const isHttpUrl = /^https?:\/\/\S+$/i.test(bannerUrl);
    const isDataImg = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(bannerUrl);
    if (bannerUrl && !isHttpUrl && !isDataImg) {
      throw Object.assign(new Error('Banner inválido: envie uma imagem PNG/JPG/WebP/GIF ou URL http(s).'), { status: 400 });
    }
    if (bannerUrl.length > 280000) {
      throw Object.assign(new Error('A imagem do banner excede o tamanho máximo permitido.'), { status: 400 });
    }
    out.push({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 64) : crypto.randomUUID(),
      title,
      description,
      bannerUrl,
    });
  }
  return out;
}

function serializeSettings(doc, guildId = '') {
  return {
    guildId: doc?.guildId || guildId || '',
    historyTitle: (doc?.historyTitle || DEFAULT_SETTINGS.historyTitle).trim(),
    historyContent: doc?.historyContent || '',
    systemsTitle: (doc?.systemsTitle || DEFAULT_SETTINGS.systemsTitle).trim(),
    systemsContent: doc?.systemsContent || '',
    systemsList: Array.isArray(doc?.systemsList)
      ? doc.systemsList.map((s) => ({
          id: String(s.id || ''),
          title: s.title || '',
          description: s.description || '',
          bannerUrl: s.bannerUrl || '',
        }))
      : [],
  };
}

function validateSettingsInput(body = {}, current = DEFAULT_SETTINGS) {
  const historyTitle =
    typeof body.historyTitle === 'string'
      ? body.historyTitle.trim().slice(0, 120) || DEFAULT_SETTINGS.historyTitle
      : current.historyTitle;
  const historyContent =
    typeof body.historyContent === 'string' ? body.historyContent.trim().slice(0, 20000) : current.historyContent;
  const systemsTitle =
    typeof body.systemsTitle === 'string'
      ? body.systemsTitle.trim().slice(0, 120) || DEFAULT_SETTINGS.systemsTitle
      : current.systemsTitle;
  const systemsContent =
    typeof body.systemsContent === 'string' ? body.systemsContent.trim().slice(0, 20000) : current.systemsContent;
  const systemsList =
    body.systemsList !== undefined ? sanitizeSystemsList(body.systemsList) : current.systemsList || [];

  return { historyTitle, historyContent, systemsTitle, systemsContent, systemsList };
}

async function getRpSettings(guildId) {
  const key = String(guildId || 'default');
  if (!isMongoReady()) {
    return serializeSettings(memoryStore.get(key) || DEFAULT_SETTINGS, key);
  }
  const doc = await RpSettings.findOne({ guildId: key }).lean();
  return serializeSettings(doc, key);
}

async function getPublicRpSettings(guildId = null) {
  if (!isMongoReady()) {
    if (guildId) return serializeSettings(memoryStore.get(String(guildId)) || DEFAULT_SETTINGS, String(guildId));
    const first = [...memoryStore.values()][0];
    return serializeSettings(first || DEFAULT_SETTINGS);
  }
  const filter = guildId ? { guildId: String(guildId) } : {};
  const doc = await RpSettings.findOne(filter).sort({ updatedAt: -1 }).lean();
  return serializeSettings(doc);
}

async function saveRpSettings(body, guildId) {
  const key = String(guildId || 'default');
  const current = await getRpSettings(key);
  const next = validateSettingsInput(body, current);
  if (!isMongoReady()) {
    const saved = { guildId: key, ...next };
    memoryStore.set(key, saved);
    persistFallbackStore();
    return serializeSettings(saved, key);
  }
  const updated = await RpSettings.findOneAndUpdate(
    { guildId: key },
    { $set: { guildId: key, ...next } },
    { upsert: true, new: true },
  ).lean();
  return serializeSettings(updated, key);
}

module.exports = {
  getRpSettings,
  getPublicRpSettings,
  saveRpSettings,
};
