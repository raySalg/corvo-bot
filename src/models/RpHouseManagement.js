const {
  getSupabaseClient,
  isValidUuid,
  throwIfSupabaseError,
} = require('../config/database');

const TABLE = 'rp_house_management';

function fromRow(row) {
  if (!row) return null;
  return {
    houseId: String(row.house_id),
    guildId: String(row.guild_id),
    suserano: row.suserano ?? '',
    vassalos: row.vassalos ?? '',
    defesa: Number(row.defesa ?? 0),
    influencia: Number(row.influencia ?? 0),
    lei: Number(row.lei ?? 0),
    poder: Number(row.poder ?? 0),
    populacao: Number(row.populacao ?? 0),
    riqueza: Number(row.riqueza ?? 0),
    terras: Number(row.terras ?? 0),
    infantariaMob: Number(row.infantaria_mob ?? 0),
    infantariaNaoMob: Number(row.infantaria_nao_mob ?? 0),
    arqueirosMob: Number(row.arqueiros_mob ?? 0),
    arqueirosNaoMob: Number(row.arqueiros_nao_mob ?? 0),
    cavalariaMob: Number(row.cavalaria_mob ?? 0),
    cavalariaNaoMob: Number(row.cavalaria_nao_mob ?? 0),
    marinheirosMob: Number(row.marinheiros_mob ?? 0),
    marinheirosNaoMob: Number(row.marinheiros_nao_mob ?? 0),
    navios: Number(row.navios ?? 0),
    tesouro: Number(row.tesouro ?? 0),
    tributosRecebidos: Number(row.tributos_recebidos ?? 0),
    tributosPagosManual:
      row.tributos_pagos_manual === null || row.tributos_pagos_manual === undefined
        ? null
        : Number(row.tributos_pagos_manual),
    isentoTributo: Boolean(row.isento_tributo),
    bloqueioNaval: Boolean(row.bloqueio_naval),
    semanasNegativas: Number(row.semanas_negativas ?? 0),
    investedPoints: Number(row.invested_points ?? 0),
    debtPenaltyPoints: Number(row.debt_penalty_points ?? 0),
    weeklyInvestedPoints: Number(row.weekly_invested_points ?? 0),
    staffBonusPoints: Number(row.staff_bonus_points ?? 0),
    initialSubmitted: Boolean(row.initial_submitted),
    initialValidated: Boolean(row.initial_validated),
    wizardStep: row.wizard_step ?? 'identificacao',
    weekNumber: Math.max(1, Number(row.week_number ?? 1)),
    previousWeekSnapshot:
      row.previous_week_snapshot && typeof row.previous_week_snapshot === 'object'
        ? row.previous_week_snapshot
        : null,
    lastWeeklyCloseKey: row.last_weekly_close_key ?? '',
    boardChannelId: row.board_channel_id ?? '',
    boardMessageId: row.board_message_id ?? '',
    updatedBy: row.updated_by ?? '',
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at ?? null,
  };
}

function toRow(payload = {}) {
  const row = {};
  if (payload.houseId !== undefined) row.house_id = String(payload.houseId);
  if (payload.guildId !== undefined) row.guild_id = String(payload.guildId);
  if (payload.suserano !== undefined) row.suserano = String(payload.suserano ?? '');
  if (payload.vassalos !== undefined) row.vassalos = String(payload.vassalos ?? '');
  if (payload.defesa !== undefined) row.defesa = Math.round(Number(payload.defesa) || 0);
  if (payload.influencia !== undefined) row.influencia = Math.round(Number(payload.influencia) || 0);
  if (payload.lei !== undefined) row.lei = Math.round(Number(payload.lei) || 0);
  if (payload.poder !== undefined) row.poder = Math.round(Number(payload.poder) || 0);
  if (payload.populacao !== undefined) row.populacao = Math.round(Number(payload.populacao) || 0);
  if (payload.riqueza !== undefined) row.riqueza = Math.round(Number(payload.riqueza) || 0);
  if (payload.terras !== undefined) row.terras = Math.round(Number(payload.terras) || 0);
  if (payload.infantariaMob !== undefined) row.infantaria_mob = Math.round(Number(payload.infantariaMob) || 0);
  if (payload.infantariaNaoMob !== undefined) row.infantaria_nao_mob = Math.round(Number(payload.infantariaNaoMob) || 0);
  if (payload.arqueirosMob !== undefined) row.arqueiros_mob = Math.round(Number(payload.arqueirosMob) || 0);
  if (payload.arqueirosNaoMob !== undefined) row.arqueiros_nao_mob = Math.round(Number(payload.arqueirosNaoMob) || 0);
  if (payload.cavalariaMob !== undefined) row.cavalaria_mob = Math.round(Number(payload.cavalariaMob) || 0);
  if (payload.cavalariaNaoMob !== undefined) row.cavalaria_nao_mob = Math.round(Number(payload.cavalariaNaoMob) || 0);
  if (payload.marinheirosMob !== undefined) row.marinheiros_mob = Math.round(Number(payload.marinheirosMob) || 0);
  if (payload.marinheirosNaoMob !== undefined) row.marinheiros_nao_mob = Math.round(Number(payload.marinheirosNaoMob) || 0);
  if (payload.navios !== undefined) row.navios = Math.round(Number(payload.navios) || 0);
  if (payload.tesouro !== undefined) row.tesouro = Math.round(Number(payload.tesouro) || 0);
  if (payload.tributosRecebidos !== undefined) row.tributos_recebidos = Math.round(Number(payload.tributosRecebidos) || 0);
  if (payload.tributosPagosManual !== undefined) {
    row.tributos_pagos_manual =
      payload.tributosPagosManual === null ? null : Math.round(Number(payload.tributosPagosManual) || 0);
  }
  if (payload.isentoTributo !== undefined) row.isento_tributo = Boolean(payload.isentoTributo);
  if (payload.bloqueioNaval !== undefined) row.bloqueio_naval = Boolean(payload.bloqueioNaval);
  if (payload.semanasNegativas !== undefined) row.semanas_negativas = Math.round(Number(payload.semanasNegativas) || 0);
  if (payload.investedPoints !== undefined) row.invested_points = Math.max(0, Math.round(Number(payload.investedPoints) || 0));
  if (payload.debtPenaltyPoints !== undefined) row.debt_penalty_points = Math.max(0, Math.round(Number(payload.debtPenaltyPoints) || 0));
  if (payload.weeklyInvestedPoints !== undefined) {
    row.weekly_invested_points = Math.max(0, Math.min(2, Math.round(Number(payload.weeklyInvestedPoints) || 0)));
  }
  if (payload.staffBonusPoints !== undefined) {
    row.staff_bonus_points = Math.round(Number(payload.staffBonusPoints) || 0);
  }
  if (payload.initialSubmitted !== undefined) row.initial_submitted = Boolean(payload.initialSubmitted);
  if (payload.initialValidated !== undefined) row.initial_validated = Boolean(payload.initialValidated);
  if (payload.wizardStep !== undefined) row.wizard_step = String(payload.wizardStep || 'identificacao');
  if (payload.weekNumber !== undefined) {
    row.week_number = Math.max(1, Math.round(Number(payload.weekNumber) || 1));
  }
  if (payload.previousWeekSnapshot !== undefined) {
    row.previous_week_snapshot = payload.previousWeekSnapshot || null;
  }
  if (payload.lastWeeklyCloseKey !== undefined) row.last_weekly_close_key = String(payload.lastWeeklyCloseKey ?? '');
  if (payload.boardChannelId !== undefined) row.board_channel_id = String(payload.boardChannelId ?? '');
  if (payload.boardMessageId !== undefined) row.board_message_id = String(payload.boardMessageId ?? '');
  if (payload.updatedBy !== undefined) row.updated_by = String(payload.updatedBy ?? '');
  return row;
}

const RpHouseManagement = {
  async findByHouseId(guildId, houseId) {
    const cleanId = String(houseId || '');
    if (!isValidUuid(cleanId)) return null;
    const { data, error } = await getSupabaseClient()
      .from(TABLE)
      .select('*')
      .eq('guild_id', String(guildId))
      .eq('house_id', cleanId)
      .maybeSingle();
    throwIfSupabaseError(error, TABLE);
    return fromRow(data);
  },

  async listByGuild(guildId) {
    const { data, error } = await getSupabaseClient()
      .from(TABLE)
      .select('*')
      .eq('guild_id', String(guildId));
    throwIfSupabaseError(error, TABLE);
    return (data || []).map(fromRow);
  },

  async upsert(guildId, houseId, payload) {
    const cleanId = String(houseId || '');
    if (!isValidUuid(cleanId)) {
      throw Object.assign(new Error('ID de casa inválido para gestão.'), { status: 400 });
    }
    const row = toRow({ ...payload, guildId: String(guildId), houseId: cleanId });
    const { data, error } = await getSupabaseClient()
      .from(TABLE)
      .upsert(row, { onConflict: 'house_id' })
      .select('*')
      .single();
    throwIfSupabaseError(error, TABLE);
    return fromRow(data);
  },
};

module.exports = { RpHouseManagement };
