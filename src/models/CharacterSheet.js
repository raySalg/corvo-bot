const {
  getSupabaseClient,
  isValidUuid,
  toIsoOrNull,
  throwIfSupabaseError,
} = require('../config/database');

const TABLE = 'character_sheets';

const ACTIVE_STATUSES = [
  'PETICAO_PENDENTE',
  'RASCUNHO',
  'EM_ANALISE',
  'AJUSTES_SOLICITADOS',
  'ATIVA',
  'EM_REVISAO',
];

const ALL_STATUSES = [...ACTIVE_STATUSES, 'ARQUIVADA', 'REPROVADA', 'EXPIRADA'];

function fromRow(row) {
  if (!row) return null;
  return {
    id: String(row.id),
    guildId: row.guild_id,
    userId: row.user_id,
    protocol: row.protocol ?? '',
    houseId: row.house_id ?? '',
    houseName: row.house_name ?? '',
    status: row.status,
    isImported: Boolean(row.is_imported),
    threadId: row.thread_id ?? '',
    controlMessageId: row.control_message_id ?? '',
    reservationExpiresAt: row.reservation_expires_at ?? null,
    ttlWarnedAt: row.ttl_warned_at ?? null,
    identity: row.identity && typeof row.identity === 'object' ? row.identity : {},
    classification: row.classification && typeof row.classification === 'object' ? row.classification : {},
    attributes: row.attributes && typeof row.attributes === 'object' ? row.attributes : {},
    skills: Array.isArray(row.skills) ? row.skills : [],
    blessings: Array.isArray(row.blessings) ? row.blessings : [],
    secrets: row.secrets ?? '',
    wantsSovereign: Boolean(row.wants_sovereign),
    storySnapshot: row.story_snapshot && typeof row.story_snapshot === 'object' ? row.story_snapshot : {},
    completedSteps: Array.isArray(row.completed_steps) ? row.completed_steps : [],
    unlockedSteps: Array.isArray(row.unlocked_steps) ? row.unlocked_steps : [],
    staffFeedback: row.staff_feedback ?? '',
    reviewedBy: row.reviewed_by ?? '',
    reviewedAt: row.reviewed_at ?? null,
    pendingRevision: row.pending_revision ?? null,
    archiveReason: row.archive_reason ?? '',
    archivedAt: row.archived_at ?? null,
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at ?? null,
  };
}

function toPatchRow(patch = {}) {
  const row = {};
  const idVal = patch.id ?? patch._id;
  if (idVal !== undefined) row.id = String(idVal);
  if (patch.guildId !== undefined) row.guild_id = String(patch.guildId);
  if (patch.userId !== undefined) row.user_id = String(patch.userId);
  if (patch.protocol !== undefined) row.protocol = String(patch.protocol ?? '');
  if (patch.houseId !== undefined) row.house_id = String(patch.houseId ?? '');
  if (patch.houseName !== undefined) row.house_name = String(patch.houseName ?? '');
  if (patch.status !== undefined) row.status = String(patch.status);
  if (patch.isImported !== undefined) row.is_imported = Boolean(patch.isImported);
  if (patch.threadId !== undefined) row.thread_id = String(patch.threadId ?? '');
  if (patch.controlMessageId !== undefined) row.control_message_id = String(patch.controlMessageId ?? '');
  if (patch.reservationExpiresAt !== undefined) {
    row.reservation_expires_at = toIsoOrNull(patch.reservationExpiresAt);
  }
  if (patch.ttlWarnedAt !== undefined) row.ttl_warned_at = toIsoOrNull(patch.ttlWarnedAt);
  if (patch.identity !== undefined) row.identity = patch.identity ?? {};
  if (patch.classification !== undefined) row.classification = patch.classification ?? {};
  if (patch.attributes !== undefined) row.attributes = patch.attributes ?? {};
  if (patch.skills !== undefined) row.skills = Array.isArray(patch.skills) ? patch.skills : [];
  if (patch.blessings !== undefined) row.blessings = Array.isArray(patch.blessings) ? patch.blessings : [];
  if (patch.secrets !== undefined) row.secrets = String(patch.secrets ?? '');
  if (patch.wantsSovereign !== undefined) row.wants_sovereign = Boolean(patch.wantsSovereign);
  if (patch.storySnapshot !== undefined) row.story_snapshot = patch.storySnapshot ?? {};
  if (patch.completedSteps !== undefined) {
    row.completed_steps = Array.isArray(patch.completedSteps) ? patch.completedSteps : [];
  }
  if (patch.unlockedSteps !== undefined) {
    row.unlocked_steps = Array.isArray(patch.unlockedSteps) ? patch.unlockedSteps : [];
  }
  if (patch.staffFeedback !== undefined) row.staff_feedback = String(patch.staffFeedback ?? '');
  if (patch.reviewedBy !== undefined) row.reviewed_by = String(patch.reviewedBy ?? '');
  if (patch.reviewedAt !== undefined) row.reviewed_at = toIsoOrNull(patch.reviewedAt);
  if (patch.pendingRevision !== undefined) row.pending_revision = patch.pendingRevision ?? null;
  if (patch.archiveReason !== undefined) row.archive_reason = String(patch.archiveReason ?? '');
  if (patch.archivedAt !== undefined) row.archived_at = toIsoOrNull(patch.archivedAt);
  return row;
}

const CharacterSheet = {
  async findActiveByUser(guildId, userId) {
    const { data, error } = await getSupabaseClient()
      .from(TABLE)
      .select('*')
      .eq('guild_id', String(guildId))
      .eq('user_id', String(userId))
      .in('status', ACTIVE_STATUSES)
      .maybeSingle();
    throwIfSupabaseError(error, TABLE);
    return fromRow(data);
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

  async findByThreadId(guildId, threadId) {
    const cleanThreadId = String(threadId || '').trim();
    if (!cleanThreadId) return null;
    const { data, error } = await getSupabaseClient()
      .from(TABLE)
      .select('*')
      .eq('guild_id', String(guildId))
      .eq('thread_id', cleanThreadId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    throwIfSupabaseError(error, TABLE);
    return fromRow(data);
  },

  async listByGuild(guildId, statuses = null) {
    let query = getSupabaseClient().from(TABLE).select('*').eq('guild_id', String(guildId));
    if (Array.isArray(statuses)) {
      query = query.in('status', statuses);
    }
    const { data, error } = await query.order('created_at', { ascending: true });
    throwIfSupabaseError(error, TABLE);
    return (data || []).map(fromRow);
  },

  async create(payload) {
    const { data, error } = await getSupabaseClient()
      .from(TABLE)
      .insert(toPatchRow(payload))
      .select('*')
      .single();
    if (error) {
      if (error.code === '23505') {
        throw Object.assign(
          new Error('Você já possui uma petição ou ficha ativa neste servidor.'),
          { status: 409 },
        );
      }
      throwIfSupabaseError(error, TABLE);
    }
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
};

module.exports = { CharacterSheet, ACTIVE_STATUSES, ALL_STATUSES };
