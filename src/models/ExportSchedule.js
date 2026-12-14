const { getSupabaseClient, toIsoOrNull, throwIfSupabaseError } = require('../config/database');

const TABLE = 'export_schedules';

function fromRow(row) {
  if (!row) return null;
  return {
    guildId: row.guild_id,
    enabled: Boolean(row.enabled),
    sourceChannelIds: Array.isArray(row.source_channel_ids) ? row.source_channel_ids : [],
    destinationChannelId: row.destination_channel_id ?? null,
    dateMode: row.date_mode ?? 'range',
    dateFrom: row.date_from ?? null,
    dateTo: row.date_to ?? null,
    hour: Number(row.hour ?? 0),
    minute: Number(row.minute ?? 0),
    daysOfWeek: Array.isArray(row.days_of_week) ? row.days_of_week.map(Number) : [0, 1, 2, 3, 4, 5, 6],
    lastRunKey: row.last_run_key ?? null,
    lastRunAt: row.last_run_at ?? null,
    lastError: row.last_error ?? null,
    aiEnabled: Boolean(row.ai_enabled),
    aiPrompt: row.ai_prompt ?? '',
    aiDestinationChannelId: row.ai_destination_channel_id ?? null,
    aiHour: Number(row.ai_hour ?? 0),
    aiMinute: Number(row.ai_minute ?? 0),
    aiDaysOfWeek: Array.isArray(row.ai_days_of_week)
      ? row.ai_days_of_week.map(Number)
      : [0, 1, 2, 3, 4, 5, 6],
    aiLastRunKey: row.ai_last_run_key ?? null,
    aiLastRunAt: row.ai_last_run_at ?? null,
    aiLastError: row.ai_last_error ?? null,
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at ?? null,
  };
}

function toRow(guildId, data) {
  return {
    guild_id: String(guildId),
    enabled: Boolean(data.enabled),
    source_channel_ids: Array.isArray(data.sourceChannelIds) ? data.sourceChannelIds : [],
    destination_channel_id: data.destinationChannelId ?? null,
    date_mode: data.dateMode ?? 'range',
    date_from: data.dateFrom ?? null,
    date_to: data.dateTo ?? null,
    hour: Number(data.hour ?? 0),
    minute: Number(data.minute ?? 0),
    days_of_week: Array.isArray(data.daysOfWeek) ? data.daysOfWeek.map(Number) : [0, 1, 2, 3, 4, 5, 6],
    last_run_key: data.lastRunKey ?? null,
    last_run_at: toIsoOrNull(data.lastRunAt),
    last_error: data.lastError ?? null,
    ai_enabled: Boolean(data.aiEnabled),
    ai_prompt: data.aiPrompt ?? '',
    ai_destination_channel_id: data.aiDestinationChannelId ?? null,
    ai_hour: Number(data.aiHour ?? 0),
    ai_minute: Number(data.aiMinute ?? 0),
    ai_days_of_week: Array.isArray(data.aiDaysOfWeek)
      ? data.aiDaysOfWeek.map(Number)
      : [0, 1, 2, 3, 4, 5, 6],
    ai_last_run_key: data.aiLastRunKey ?? null,
    ai_last_run_at: toIsoOrNull(data.aiLastRunAt),
    ai_last_error: data.aiLastError ?? null,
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

async function findActive() {
  const { data, error } = await getSupabaseClient()
    .from(TABLE)
    .select('*')
    .or('enabled.eq.true,ai_enabled.eq.true');
  throwIfSupabaseError(error, TABLE);
  return (data || []).map(fromRow);
}

module.exports = { findByGuildId, upsertByGuildId, findActive };
