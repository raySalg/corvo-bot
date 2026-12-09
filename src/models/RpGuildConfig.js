const mongoose = require('mongoose');

const rpGuildConfigSchema = new mongoose.Schema(
  {
    guildId: { type: String, required: true, unique: true, index: true },
    vacanciesChannelId: { type: String, default: '' },
    vacanciesMessageIds: { type: [String], default: [] },
    startHereChannelId: { type: String, default: '' },
    startHereMessageId: { type: String, default: '' },
    staffQueueChannelId: { type: String, default: '' },
    auditLogChannelId: { type: String, default: '' },
    awaitingSheetRoleId: { type: String, default: '' },
    activeCharacterRoleId: { type: String, default: '' },
    reservationTtlHours: { type: Number, default: 48, min: 1, max: 720 },
    storyMinChars: { type: Number, default: 150, min: 20, max: 5000 },
    storyMaxChars: { type: Number, default: 16000, min: 500, max: 50000 },
  },
  { timestamps: true },
);

const RpGuildConfig = mongoose.models.RpGuildConfig || mongoose.model('RpGuildConfig', rpGuildConfigSchema);

module.exports = { RpGuildConfig };
