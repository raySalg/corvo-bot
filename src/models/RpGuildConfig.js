const { getSupabaseClient, throwIfSupabaseError } = require('../config/database');

const TABLE = 'rp_guild_configs';

function fromRow(row) {
  if (!row) return null;
  return {
    guildId: row.guild_id,
    vacanciesChannelId: row.vacancies_channel_id ?? '',
    vacanciesMessageIds: Array.isArray(row.vacancies_message_ids) ? row.vacancies_message_ids : [],
    registrationChannelId: row.registration_channel_id ?? '',
    approverRoleId: row.approver_role_id ?? '',
    startHereChannelId: row.start_here_channel_id ?? '',
    startHereMessageId: row.start_here_message_id ?? '',
    staffQueueChannelId: row.staff_queue_channel_id ?? '',
    auditLogChannelId: row.audit_log_channel_id ?? '',
    awaitingSheetRoleId: row.awaiting_sheet_role_id ?? '',
    activeCharacterRoleId: row.active_character_role_id ?? '',
    reservationTtlHours: Number(row.reservation_ttl_hours ?? 48),
    storyMinChars: Number(row.story_min_chars ?? 150),
    storyMaxChars: Number(row.story_max_chars ?? 16000),
    titleRoles: row.title_roles && typeof row.title_roles === 'object' ? row.title_roles : {},
    blessingSlots: row.blessing_slots && typeof row.blessing_slots === 'object' ? row.blessing_slots : {},
    blessingsBoardChannelId: row.blessings_board_channel_id ?? '',
    blessingsBoardMessageIds: Array.isArray(row.blessings_board_message_ids) ? row.blessings_board_message_ids : [],
    houseManagementChannelId: row.house_management_channel_id ?? '',
    removeSlotOnLeave: row.remove_slot_on_leave === undefined || row.remove_slot_on_leave === null ? true : Boolean(row.remove_slot_on_leave),
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at ?? null,
  };
}

function toRow(guildId, data) {
  return {
    guild_id: String(guildId),
    vacancies_channel_id: data.vacanciesChannelId ?? '',
    vacancies_message_ids: Array.isArray(data.vacanciesMessageIds) ? data.vacanciesMessageIds : [],
    registration_channel_id: data.registrationChannelId ?? '',
    approver_role_id: data.approverRoleId ?? '',
    start_here_channel_id: data.startHereChannelId ?? '',
    start_here_message_id: data.startHereMessageId ?? '',
    staff_queue_channel_id: data.staffQueueChannelId ?? '',
    audit_log_channel_id: data.auditLogChannelId ?? '',
    awaiting_sheet_role_id: data.awaitingSheetRoleId ?? '',
    active_character_role_id: data.activeCharacterRoleId ?? '',
    reservation_ttl_hours: Number(data.reservationTtlHours ?? 48),
    story_min_chars: Number(data.storyMinChars ?? 150),
    story_max_chars: Number(data.storyMaxChars ?? 16000),
    title_roles: data.titleRoles && typeof data.titleRoles === 'object' ? data.titleRoles : {},
    blessing_slots: data.blessingSlots && typeof data.blessingSlots === 'object' ? data.blessingSlots : {},
    blessings_board_channel_id: data.blessingsBoardChannelId ?? '',
    blessings_board_message_ids: Array.isArray(data.blessingsBoardMessageIds) ? data.blessingsBoardMessageIds : [],
    house_management_channel_id: data.houseManagementChannelId ?? '',
    remove_slot_on_leave: data.removeSlotOnLeave === undefined ? true : Boolean(data.removeSlotOnLeave),
  };
}

const RpGuildConfig = {
  async findByGuildId(guildId) {
    const { data, error } = await getSupabaseClient()
      .from(TABLE)
      .select('*')
      .eq('guild_id', String(guildId))
      .maybeSingle();
    throwIfSupabaseError(error, TABLE);
    return fromRow(data);
  },

  async listGuildIds() {
    const { data, error } = await getSupabaseClient().from(TABLE).select('guild_id');
    throwIfSupabaseError(error, TABLE);
    return (data || []).map((row) => String(row.guild_id));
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

module.exports = { RpGuildConfig };
