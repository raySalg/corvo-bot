const {
  getSupabaseClient,
  isValidUuid,
  toIsoOrNull,
  throwIfSupabaseError,
} = require('../config/database');

const TABLE = 'message_schedules';

function fromRow(row) {
  if (!row) return null;
  return {
    id: String(row.id),
    guildId: row.guild_id,
    enabled: Boolean(row.enabled),
    channelId: row.channel_id ?? null,
    content: row.content ?? '',
    mentionRoleId: row.mention_role_id ?? null,
    date: row.date ?? null,
    hour: Number(row.hour ?? 0),
    minute: Number(row.minute ?? 0),
    lastRunKey: row.last_run_key ?? null,
    lastSentAt: row.last_sent_at ?? null,
    lastError: row.last_error ?? null,
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at ?? null,
  };
}

function toPatchRow(patch = {}) {
  const row = {};
  if (patch.guildId !== undefined) row.guild_id = String(patch.guildId);
  if (patch.enabled !== undefined) row.enabled = Boolean(patch.enabled);
  if (patch.channelId !== undefined) row.channel_id = patch.channelId ?? null;
  if (patch.content !== undefined) row.content = String(patch.content ?? '');
  if (patch.mentionRoleId !== undefined) row.mention_role_id = patch.mentionRoleId ?? null;
  if (patch.date !== undefined) row.date = patch.date ?? null;
  if (patch.hour !== undefined) row.hour = Number(patch.hour ?? 0);
  if (patch.minute !== undefined) row.minute = Number(patch.minute ?? 0);
  if (patch.lastRunKey !== undefined) row.last_run_key = patch.lastRunKey ?? null;
  if (patch.lastSentAt !== undefined) row.last_sent_at = toIsoOrNull(patch.lastSentAt);
  if (patch.lastError !== undefined) row.last_error = patch.lastError ?? null;
  return row;
}

async function listByGuild(guildId = null) {
  let query = getSupabaseClient().from(TABLE).select('*');
  if (guildId) query = query.eq('guild_id', String(guildId));
  const { data, error } = await query
    .order('date', { ascending: true, nullsFirst: true })
    .order('hour', { ascending: true })
    .order('minute', { ascending: true })
    .order('created_at', { ascending: true });
  throwIfSupabaseError(error, TABLE);
  return (data || []).map(fromRow);
}

async function findById(id, guildId = null) {
  const cleanId = String(id || '');
  if (!isValidUuid(cleanId)) return null;
  let query = getSupabaseClient().from(TABLE).select('*').eq('id', cleanId);
  if (guildId) query = query.eq('guild_id', String(guildId));
  const { data, error } = await query.maybeSingle();
  throwIfSupabaseError(error, TABLE);
  return fromRow(data);
}

async function create(payload) {
  const { data, error } = await getSupabaseClient()
    .from(TABLE)
    .insert(toPatchRow(payload))
    .select('*')
    .single();
  throwIfSupabaseError(error, TABLE);
  return fromRow(data);
}

async function updateById(id, patch, guildId = null) {
  const cleanId = String(id || '');
  if (!isValidUuid(cleanId)) return null;
  let query = getSupabaseClient().from(TABLE).update(toPatchRow(patch)).eq('id', cleanId);
  if (guildId) query = query.eq('guild_id', String(guildId));
  const { data, error } = await query.select('*').maybeSingle();
  throwIfSupabaseError(error, TABLE);
  return fromRow(data);
}

async function deleteById(id, guildId = null) {
  const cleanId = String(id || '');
  if (!isValidUuid(cleanId)) return null;
  let query = getSupabaseClient().from(TABLE).delete().eq('id', cleanId);
  if (guildId) query = query.eq('guild_id', String(guildId));
  const { data, error } = await query.select('*').maybeSingle();
  throwIfSupabaseError(error, TABLE);
  return fromRow(data);
}

async function findEnabled() {
  const { data, error } = await getSupabaseClient().from(TABLE).select('*').eq('enabled', true);
  throwIfSupabaseError(error, TABLE);
  return (data || []).map(fromRow);
}

module.exports = {
  listByGuild,
  findById,
  create,
  updateById,
  deleteById,
  findEnabled,
};
