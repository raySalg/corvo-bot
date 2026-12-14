const { getSupabaseClient, throwIfSupabaseError } = require('../config/database');

const TABLE = 'rp_audit_logs';

const RpAuditLog = {
  async create(payload) {
    const { error } = await getSupabaseClient().from(TABLE).insert({
      guild_id: String(payload.guildId),
      actor_id: String(payload.actorId || 'system'),
      target_user_id: String(payload.targetUserId || ''),
      sheet_id: String(payload.sheetId || ''),
      house_id: String(payload.houseId || ''),
      action: String(payload.action || 'EVENT'),
      summary: String(payload.summary || ''),
    });
    throwIfSupabaseError(error, TABLE);
  },
};

module.exports = { RpAuditLog };
