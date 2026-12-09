const mongoose = require('mongoose');

const activeMemberSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    sheetId: { type: String, required: true },
    characterName: { type: String, default: '' },
    title: { type: String, default: '' },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const pendingMemberSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    sheetId: { type: String, required: true },
    characterName: { type: String, default: '' },
    reservedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, default: null },
  },
  { _id: false },
);

const pastReservationSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    characterName: { type: String, default: '' },
    reason: { type: String, default: '' },
    endedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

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
    requiresApproval: { type: Boolean, default: false },
    roleId: { type: String, default: '', trim: true, maxlength: 24 },
    maxSlots: { type: Number, default: 0, min: 0 },
    occupiedCount: { type: Number, default: 0, min: 0 },
    activeMembers: { type: [activeMemberSchema], default: [] },
    pendingMembers: { type: [pendingMemberSchema], default: [] },
    pastReservations: { type: [pastReservationSchema], default: [] },
    description: { type: String, default: '', trim: true, maxlength: 1200 },
    previousLords: { type: String, default: '', trim: true, maxlength: 600 },
    slots: { type: String, default: '', trim: true, maxlength: 40 },
    familyTree: { type: String, default: '', trim: true, maxlength: 3000 },
  },
  { timestamps: true },
);

const RpHouse = mongoose.models.RpHouse || mongoose.model('RpHouse', rpHouseSchema);

module.exports = { RpHouse };
