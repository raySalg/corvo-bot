const mongoose = require('mongoose');

const rpAuditLogSchema = new mongoose.Schema(
  {
    guildId: { type: String, required: true, index: true },
    actorId: { type: String, required: true },
    targetUserId: { type: String, default: '' },
    sheetId: { type: String, default: '' },
    houseId: { type: String, default: '' },
    action: { type: String, required: true, index: true },
    summary: { type: String, default: '' },
  },
  { timestamps: true },
);

const RpAuditLog = mongoose.models.RpAuditLog || mongoose.model('RpAuditLog', rpAuditLogSchema);

module.exports = { RpAuditLog };
