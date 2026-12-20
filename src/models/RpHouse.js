const {
  getSupabaseClient,
  isValidUuid,
  toIsoOrNull,
  throwIfSupabaseError,
} = require('../config/database');

const TABLE = 'rp_houses';

function fromRow(row) {
  if (!row) return null;
  return {
    id: String(row.id),
    guildId: row.guild_id,
    name: row.name,
    lord: row.lord ?? '',
    motto: row.motto ?? '',
    crestUrl: row.crest_url ?? '',
    regionId: row.region_id,
    locationId: row.location_id ?? '',
    seat: row.seat ?? '',
    playable: Boolean(row.playable),
    sovereign: Boolean(row.sovereign),
    isRoyal: Boolean(row.is_royal),
    noLord: Boolean(row.no_lord),
    requiresApproval: Boolean(row.requires_approval),
    roleId: row.role_id ?? '',
    maxSlots: row.max_slots === null || row.max_slots === undefined ? 4 : Number(row.max_slots),
    occupiedCount: Number(row.occupied_count ?? 0),
    activeMembers: Array.isArray(row.active_members) ? row.active_members : [],
    pendingMembers: Array.isArray(row.pending_members) ? row.pending_members : [],
    pastReservations: Array.isArray(row.past_reservations) ? row.past_reservations : [],
    description: row.description ?? '',
    previousLords: row.previous_lords ?? '',
    slots: row.slots ?? '',
    familyTree: row.family_tree ?? '',
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at ?? null,
  };
}

function toPatchRow(patch = {}) {
  const row = {};
  if (patch.guildId !== undefined) row.guild_id = String(patch.guildId);
  if (patch.name !== undefined) row.name = String(patch.name);
  if (patch.lord !== undefined) row.lord = String(patch.lord ?? '');
  if (patch.motto !== undefined) row.motto = String(patch.motto ?? '');
  if (patch.crestUrl !== undefined) row.crest_url = String(patch.crestUrl ?? '');
  if (patch.regionId !== undefined) row.region_id = String(patch.regionId);
  if (patch.locationId !== undefined) row.location_id = String(patch.locationId ?? '');
  if (patch.seat !== undefined) row.seat = String(patch.seat ?? '');
  if (patch.playable !== undefined) row.playable = Boolean(patch.playable);
  if (patch.sovereign !== undefined) row.sovereign = Boolean(patch.sovereign);
  if (patch.isRoyal !== undefined) row.is_royal = Boolean(patch.isRoyal);
  if (patch.noLord !== undefined) row.no_lord = Boolean(patch.noLord);
  if (patch.requiresApproval !== undefined) row.requires_approval = Boolean(patch.requiresApproval);
  if (patch.roleId !== undefined) row.role_id = String(patch.roleId ?? '');
  if (patch.maxSlots !== undefined) row.max_slots = Number(patch.maxSlots ?? 0);
  if (patch.occupiedCount !== undefined) row.occupied_count = Number(patch.occupiedCount ?? 0);
  if (patch.activeMembers !== undefined) {
    row.active_members = Array.isArray(patch.activeMembers) ? patch.activeMembers : [];
  }
  if (patch.pendingMembers !== undefined) {
    row.pending_members = Array.isArray(patch.pendingMembers) ? patch.pendingMembers : [];
  }
  if (patch.pastReservations !== undefined) {
    row.past_reservations = Array.isArray(patch.pastReservations) ? patch.pastReservations : [];
  }
  if (patch.description !== undefined) row.description = String(patch.description ?? '');
  if (patch.previousLords !== undefined) row.previous_lords = String(patch.previousLords ?? '');
  if (patch.slots !== undefined) row.slots = String(patch.slots ?? '');
  if (patch.familyTree !== undefined) row.family_tree = String(patch.familyTree ?? '');
  return row;
}

const RpHouse = {
  async countByGuild(guildId) {
    const { count, error } = await getSupabaseClient()
      .from(TABLE)
      .select('id', { count: 'exact', head: true })
      .eq('guild_id', String(guildId));
    throwIfSupabaseError(error, TABLE);
    return count ?? 0;
  },

  async countVassalsByGuild(guildId) {
    const { count, error } = await getSupabaseClient()
      .from(TABLE)
      .select('id', { count: 'exact', head: true })
      .eq('guild_id', String(guildId))
      .neq('location_id', '');
    throwIfSupabaseError(error, TABLE);
    return count ?? 0;
  },

  async existsByLocation(guildId, locationId) {
    const { data, error } = await getSupabaseClient()
      .from(TABLE)
      .select('id')
      .eq('guild_id', String(guildId))
      .eq('location_id', String(locationId))
      .limit(1);
    throwIfSupabaseError(error, TABLE);
    return Boolean(data && data.length > 0);
  },

  async insertMany(items) {
    if (!Array.isArray(items) || items.length === 0) return;
    const { error } = await getSupabaseClient().from(TABLE).insert(items.map(toPatchRow));
    throwIfSupabaseError(error, TABLE);
  },

  async create(payload) {
    const { data, error } = await getSupabaseClient()
      .from(TABLE)
      .insert(toPatchRow(payload))
      .select('*')
      .single();
    throwIfSupabaseError(error, TABLE);
    return fromRow(data);
  },

  async findWithoutCrest(guildId) {
    const { data, error } = await getSupabaseClient()
      .from(TABLE)
      .select('*')
      .eq('guild_id', String(guildId))
      .eq('crest_url', '');
    throwIfSupabaseError(error, TABLE);
    return (data || []).map(fromRow);
  },

  async findWithoutDescription(guildId) {
    const { data, error } = await getSupabaseClient()
      .from(TABLE)
      .select('*')
      .eq('guild_id', String(guildId))
      .or('description.is.null,description.eq.');
    throwIfSupabaseError(error, TABLE);
    return (data || []).map(fromRow);
  },

  async replaceCrestUrl(guildId, oldUrl, newUrl) {
    const { error } = await getSupabaseClient()
      .from(TABLE)
      .update({ crest_url: newUrl })
      .eq('guild_id', String(guildId))
      .eq('crest_url', oldUrl);
    throwIfSupabaseError(error, TABLE);
  },

  async updateSeatByLocation(guildId, locationId, oldSeat, newSeat) {
    const { error } = await getSupabaseClient()
      .from(TABLE)
      .update({ seat: newSeat })
      .eq('guild_id', String(guildId))
      .eq('location_id', String(locationId))
      .eq('seat', oldSeat);
    throwIfSupabaseError(error, TABLE);
  },

  async listByGuild(guildId = null) {
    let query = getSupabaseClient().from(TABLE).select('*');
    if (guildId) query = query.eq('guild_id', String(guildId));
    const { data, error } = await query.order('created_at', { ascending: true });
    throwIfSupabaseError(error, TABLE);
    return (data || []).map(fromRow);
  },

  async findById(id, guildId) {
    const cleanId = String(id || '');
    if (!isValidUuid(cleanId)) return null;
    const { data, error } = await getSupabaseClient()
      .from(TABLE)
      .select('*')
      .eq('id', cleanId)
      .eq('guild_id', String(guildId))
      .maybeSingle();
    throwIfSupabaseError(error, TABLE);
    return fromRow(data);
  },

  async updateById(id, guildId, patch) {
    const cleanId = String(id || '');
    if (!isValidUuid(cleanId)) return null;
    const { data, error } = await getSupabaseClient()
      .from(TABLE)
      .update(toPatchRow(patch))
      .eq('id', cleanId)
      .eq('guild_id', String(guildId))
      .select('*')
      .maybeSingle();
    throwIfSupabaseError(error, TABLE);
    return fromRow(data);
  },

  async deleteById(id, guildId) {
    const cleanId = String(id || '');
    if (!isValidUuid(cleanId)) return null;
    const { data, error } = await getSupabaseClient()
      .from(TABLE)
      .delete()
      .eq('id', cleanId)
      .eq('guild_id', String(guildId))
      .select('*')
      .maybeSingle();
    throwIfSupabaseError(error, TABLE);
    return fromRow(data);
  },

  async reserveSlotRpc({ guildId, houseId, userId, sheetId, characterName, expiresAt, effectiveMax }) {
    const cleanId = String(houseId || '');
    if (!isValidUuid(cleanId)) {
      throw Object.assign(new Error('Casa não encontrada.'), { status: 404 });
    }
    const { data, error } = await getSupabaseClient().rpc('reserve_rp_house_slot', {
      p_guild_id: String(guildId),
      p_house_id: cleanId,
      p_user_id: String(userId),
      p_sheet_id: String(sheetId),
      p_character_name: String(characterName || ''),
      p_expires_at: toIsoOrNull(expiresAt),
      p_effective_max: Number(effectiveMax || 0),
    });

    if (error) {
      if (error.code === 'P0002' || error.message?.includes('HOUSE_NOT_FOUND')) {
        throw Object.assign(new Error('Casa não encontrada.'), { status: 404 });
      }
      if (error.code === 'P0001' || error.message?.includes('HOUSE_NOT_PLAYABLE')) {
        throw Object.assign(new Error('Esta casa não está marcada como jogável.'), { status: 400 });
      }
      if (
        error.code === '23505' ||
        error.code === '23514' ||
        error.message?.includes('USER_ALREADY_IN_HOUSE') ||
        error.message?.includes('HOUSE_FULL')
      ) {
        throw Object.assign(
          new Error('Não foi possível reservar a vaga: casa lotada ou usuário já vinculado.'),
          { status: 409 },
        );
      }
      throwIfSupabaseError(error, 'reserve_rp_house_slot');
    }

    const row = Array.isArray(data) ? data[0] : data;
    return fromRow(row);
  },
};

module.exports = { RpHouse };
