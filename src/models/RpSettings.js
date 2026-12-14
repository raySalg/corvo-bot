const { getSupabaseClient, throwIfSupabaseError } = require('../config/database');

const TABLE = 'rp_settings';

function fromRow(row) {
  if (!row) return null;
  return {
    guildId: row.guild_id,
    historyTitle: row.history_title ?? "História — Dragon's Legacy",
    historyContent: row.history_content ?? '',
    systemsTitle: row.systems_title ?? 'Sistemas',
    systemsContent: row.systems_content ?? '',
    systemsList: Array.isArray(row.systems_list) ? row.systems_list : [],
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at ?? null,
  };
}

function toRow(guildId, data) {
  return {
    guild_id: String(guildId),
    history_title: data.historyTitle ?? "História — Dragon's Legacy",
    history_content: data.historyContent ?? '',
    systems_title: data.systemsTitle ?? 'Sistemas',
    systems_content: data.systemsContent ?? '',
    systems_list: Array.isArray(data.systemsList) ? data.systemsList : [],
  };
}

const RpSettings = {
  async findByGuildId(guildId) {
    const { data, error } = await getSupabaseClient()
      .from(TABLE)
      .select('*')
      .eq('guild_id', String(guildId))
      .maybeSingle();
    throwIfSupabaseError(error, TABLE);
    return fromRow(data);
  },

  async findLatest(guildId = null) {
    let query = getSupabaseClient().from(TABLE).select('*');
    if (guildId) {
      query = query.eq('guild_id', String(guildId));
    } else {
      query = query.order('updated_at', { ascending: false }).limit(1);
    }
    const { data, error } = await query.maybeSingle();
    throwIfSupabaseError(error, TABLE);
    return fromRow(data);
  },

  async upsertByGuildId(guildId, payload) {
    const { data, error } = await getSupabaseClient()
      .from(TABLE)
      .upsert(toRow(guildId, payload), { onConflict: 'guild_id' })
      .select('*')
      .single();
    throwIfSupabaseError(error, TABLE);
    return fromRow(data);
  },
};

module.exports = { RpSettings };
