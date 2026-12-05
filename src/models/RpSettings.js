const mongoose = require('mongoose');

const rpSystemItemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', trim: true, maxlength: 6000 },
    bannerUrl: { type: String, default: '', trim: true, maxlength: 300000 },
  },
  { _id: false },
);

const rpSettingsSchema = new mongoose.Schema(
  {
    guildId: { type: String, required: true, unique: true, index: true },
    historyTitle: { type: String, default: "História — Dragon's Legacy", trim: true, maxlength: 120 },
    historyContent: { type: String, default: '', trim: true, maxlength: 20000 },
    systemsTitle: { type: String, default: 'Sistemas', trim: true, maxlength: 120 },
    systemsContent: { type: String, default: '', trim: true, maxlength: 20000 },
    systemsList: { type: [rpSystemItemSchema], default: [] },
  },
  { timestamps: true },
);

const RpSettings = mongoose.models.RpSettings || mongoose.model('RpSettings', rpSettingsSchema);

module.exports = { RpSettings };
