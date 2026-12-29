-- Reset management sheets for Crown appanages (Solarestival & Pedra do Dragão)
-- after reducing their initial attribute budget from 300 to 150 points.
-- Keeps board_channel_id / board_message_id so existing private threads stay linked.
update public.rp_house_management
set
  defesa = 0,
  influencia = 0,
  lei = 0,
  poder = 0,
  populacao = 0,
  riqueza = 0,
  terras = 0,
  infantaria_mob = 0,
  infantaria_nao_mob = 0,
  arqueiros_mob = 0,
  arqueiros_nao_mob = 0,
  cavalaria_mob = 0,
  cavalaria_nao_mob = 0,
  marinheiros_mob = 0,
  marinheiros_nao_mob = 0,
  navios = 0,
  tesouro = 0,
  tributos_recebidos = 0,
  tributos_pagos_manual = null,
  bloqueio_naval = false,
  semanas_negativas = 0,
  invested_points = 0,
  debt_penalty_points = 0,
  weekly_invested_points = 0,
  staff_bonus_points = 0,
  initial_submitted = false,
  initial_validated = false,
  wizard_step = 'identificacao',
  week_number = 1,
  previous_week_snapshot = null,
  last_weekly_close_key = '',
  updated_by = 'migration:crown-appanage-150',
  updated_at = now()
where house_id in (
  select id
  from public.rp_houses
  where lower(name) like '%solarestival%'
     or lower(name) like '%pedra do drag%'
     or lower(seat) like '%solarestival%'
     or lower(seat) like '%pedra do drag%'
);
