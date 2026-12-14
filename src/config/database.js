const { createClient } = require('@supabase/supabase-js');
const { validateSupabaseEnv } = require('../utils/supabaseEnv');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let supabaseClient = null;
let readyState = 'disconnected';

function isValidUuid(value) {
  return typeof value === 'string' && UUID_RE.test(value);
}

function toIsoOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function throwIfSupabaseError(error, context = 'Supabase') {
  if (!error) return;
  const err = new Error(error.message || `Erro no ${context}`);
  if (error.code) err.code = error.code;
  if (error.details) err.details = error.details;
  if (error.hint) err.hint = error.hint;
  throw err;
}

async function connectDatabase() {
  const { url, secretKey, errors } = validateSupabaseEnv();
  if (errors.length > 0) {
    readyState = 'disconnected';
    supabaseClient = null;
    const error = new Error(errors.join(' '));
    error.code = 'SUPABASE_ENV';
    throw error;
  }

  readyState = 'connecting';
  const client = createClient(url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });

  const { error } = await client.from('rp_guild_configs').select('guild_id').limit(1);
  if (error) {
    readyState = 'disconnected';
    supabaseClient = null;
    throwIfSupabaseError(error, 'conexão Supabase');
  }

  supabaseClient = client;
  readyState = 'connected';
  console.log('[Corvo] Supabase conectado.');
  return supabaseClient;
}

function getSupabaseClient() {
  if (!supabaseClient) {
    throw Object.assign(new Error('Supabase não conectado.'), { code: 'SUPABASE_NOT_CONNECTED' });
  }
  return supabaseClient;
}

function isDatabaseReady() {
  return readyState === 'connected' && supabaseClient !== null;
}

function getDatabaseReadyState() {
  return readyState;
}

module.exports = {
  connectDatabase,
  getSupabaseClient,
  isDatabaseReady,
  getDatabaseReadyState,
  isValidUuid,
  toIsoOrNull,
  throwIfSupabaseError,
};
