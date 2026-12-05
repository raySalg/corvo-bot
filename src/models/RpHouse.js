const mongoose = require('mongoose');

const rpHouseSchema = new mongoose.Schema(
  {
    guildId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    lord: { type: String, default: '', trim: true, maxlength: 80 },
    motto: { type: String, default: '', trim: true, maxlength: 160 },
    crestUrl: { type: String, default: '', trim: true, maxlength: 300000 },
    regionId: { type: String, required: true, trim: true, maxlength: 40 },
    locationId: { type: String, default: '', trim: true, maxlength: 60 },
    seat: { type: String, default: '', trim: true, maxlength: 80 },
    playable: { type: Boolean, default: false },
    sovereign: { type: Boolean, default: false },
  },
  { timestamps: true },
);

const RpHouse = mongoose.models.RpHouse || mongoose.model('RpHouse', rpHouseSchema);

module.exports = { RpHouse };
