-- Wizard step state and Sunday 00:00 weekly auto-update tracking
alter table public.rp_house_management
  add column if not exists wizard_step text not null default 'identificacao'
    check (wizard_step in ('identificacao', 'atributos', 'exercito', 'revisao', 'semanal')),
  add column if not exists last_weekly_close_key text not null default '';
