const mongoose = require('mongoose');

const rpSettingsSchema = new mongoose.Schema(
  {
    guildId: { type: String, required: true, unique: true, index: true },
    historyTitle: { type: String, default: "História — Dragon's Legacy", trim: true, maxlength: 120 },
    historyContent: { type: String, default: '', trim: true, maxlength: 20000 },
    systemsTitle: { type: String, default: 'Sistemas', trim: true, maxlength: 120 },
    systemsContent: { type: String, default: '', trim: true, maxlength: 20000 },
  },
  { timestamps: true },
);

const RpSettings = mongoose.models.RpSettings || mongoose.model('RpSettings', rpSettingsSchema);

module.exports = { RpSettings };
