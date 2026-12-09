const mongoose = require('mongoose');

const ACTIVE_STATUSES = [
  'PETICAO_PENDENTE',
  'RASCUNHO',
  'EM_ANALISE',
  'AJUSTES_SOLICITADOS',
  'ATIVA',
  'EM_REVISAO',
];

const ALL_STATUSES = [...ACTIVE_STATUSES, 'ARQUIVADA', 'REPROVADA', 'EXPIRADA'];

const identitySchema = new mongoose.Schema(
  {
    name: { type: String, default: '', trim: true, maxlength: 80 },
    age: { type: Number, default: null },
    region: { type: String, default: '', trim: true, maxlength: 80 },
    religion: { type: String, default: '', trim: true, maxlength: 80 },
    epithet: { type: String, default: '', trim: true, maxlength: 80 },
  },
  { _id: false },
);

const classificationSchema = new mongoose.Schema(
  {
    title: { type: String, default: '', trim: true, maxlength: 40 },
    rank: { type: String, default: '', trim: true, maxlength: 40 },
    archetype: { type: String, default: '', trim: true, maxlength: 40 },
  },
  { _id: false },
);

const attributesSchema = new mongoose.Schema(
  {
    martial: { type: Number, default: 0 },
    intrigue: { type: Number, default: 0 },
    diplomacy: { type: Number, default: 0 },
    vigor: { type: Number, default: 0 },
    erudition: { type: Number, default: 0 },
  },
  { _id: false },
);

const storySnapshotSchema = new mongoose.Schema(
  {
    text: { type: String, default: '' },
    messageIds: { type: [String], default: [] },
    charCount: { type: Number, default: 0 },
    capturedAt: { type: Date, default: null },
  },
  { _id: false },
);

const pendingRevisionSchema = new mongoose.Schema(
  {
    proposedIdentity: { type: identitySchema, default: null },
    proposedAttributes: { type: attributesSchema, default: null },
    proposedStoryText: { type: String, default: '' },
    reason: { type: String, default: '' },
    diffSummary: { type: String, default: '' },
    requestedAt: { type: Date, default: null },
  },
  { _id: false },
);

const characterSheetSchema = new mongoose.Schema(
  {
    guildId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    protocol: { type: String, default: '', index: true },
    houseId: { type: String, required: true, index: true },
    houseName: { type: String, default: '' },
    status: { type: String, enum: ALL_STATUSES, required: true, index: true },
    isImported: { type: Boolean, default: false },
    threadId: { type: String, default: '' },
    controlMessageId: { type: String, default: '' },
    reservationExpiresAt: { type: Date, default: null },
    ttlWarnedAt: { type: Date, default: null },
    identity: { type: identitySchema, default: () => ({}) },
    classification: { type: classificationSchema, default: () => ({}) },
    attributes: { type: attributesSchema, default: () => ({}) },
    storySnapshot: { type: storySnapshotSchema, default: () => ({}) },
    completedSteps: { type: [String], default: [] },
    unlockedSteps: { type: [String], default: ['identity', 'classification', 'attributes', 'story'] },
    staffFeedback: { type: String, default: '' },
    reviewedBy: { type: String, default: '' },
    reviewedAt: { type: Date, default: null },
    pendingRevision: { type: pendingRevisionSchema, default: null },
    archiveReason: { type: String, default: '' },
    archivedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

characterSheetSchema.index(
  { guildId: 1, userId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ACTIVE_STATUSES },
    },
  },
);

const CharacterSheet = mongoose.models.CharacterSheet || mongoose.model('CharacterSheet', characterSheetSchema);

module.exports = { CharacterSheet, ACTIVE_STATUSES, ALL_STATUSES };
