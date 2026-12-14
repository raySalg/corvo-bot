const { getSupabaseClient, toIsoOrNull, throwIfSupabaseError } = require('../config/database');

const TABLE = 'boatos_schedules';

function fromRow(row) {
  if (!row) return null;
  return {
    guildId: row.guild_id,
    enabled: Boolean(row.enabled),
    sourceChannelIds: Array.isArray(row.source_channel_ids) ? row.source_channel_ids : [],
    characterSheetChannelIds: Array.isArray(row.character_sheet_channel_ids)
      ? row.character_sheet_channel_ids
      : [],
    destinationChannelId: row.destination_channel_id ?? null,
    dateMode: row.date_mode ?? 'range',
    dateFrom: row.date_from ?? null,
    dateTo: row.date_to ?? null,
    prompt: row.prompt ?? '',
    mentionRoleId: row.mention_role_id ?? null,
    hour: Number(row.hour ?? 0),
    minute: Number(row.minute ?? 0),
    daysOfWeek: Array.isArray(row.days_of_week) ? row.days_of_week.map(Number) : [0, 1, 2, 3, 4, 5, 6],
    lastRunKey: row.last_run_key ?? null,
    lastRunAt: row.last_run_at ?? null,
    lastError: row.last_error ?? null,
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at ?? null,
  };
}

function toRow(guildId, data) {
  return {
    guild_id: String(guildId),
    enabled: Boolean(data.enabled),
    source_channel_ids: Array.isArray(data.sourceChannelIds) ? data.sourceChannelIds : [],
    character_sheet_channel_ids: Array.isArray(data.characterSheetChannelIds)
      ? data.characterSheetChannelIds
      : [],
    destination_channel_id: data.destinationChannelId ?? null,
    date_mode: data.dateMode ?? 'range',
    date_from: data.dateFrom ?? null,
    date_to: data.dateTo ?? null,
    prompt: data.prompt ?? '',
    mention_role_id: data.mentionRoleId ?? null,
    hour: Number(data.hour ?? 0),
    minute: Number(data.minute ?? 0),
    days_of_week: Array.isArray(data.daysOfWeek) ? data.daysOfWeek.map(Number) : [0, 1, 2, 3, 4, 5, 6],
    last_run_key: data.lastRunKey ?? null,
    last_run_at: toIsoOrNull(data.lastRunAt),
    last_error: data.lastError ?? null,
  };
}

async function findByGuildId(guildId) {
  const { data, error } = await getSupabaseClient()
    .from(TABLE)
    .select('*')
    .eq('guild_id', String(guildId))
    .maybeSingle();
  throwIfSupabaseError(error, TABLE);
  return fromRow(data);
}

async function upsertByGuildId(guildId, payload) {
  const { data, error } = await getSupabaseClient()
    .from(TABLE)
    .upsert(toRow(guildId, payload), { onConflict: 'guild_id' })
    .select('*')
    .single();
  throwIfSupabaseError(error, TABLE);
  return fromRow(data);
}

async function findEnabled() {
  const { data, error } = await getSupabaseClient()
    .from(TABLE)
    .select('*')
    .eq('enabled', true);
  throwIfSupabaseError(error, TABLE);
  return (data || []).map(fromRow);
}

module.exports = { findByGuildId, upsertByGuildId, findEnabled };
