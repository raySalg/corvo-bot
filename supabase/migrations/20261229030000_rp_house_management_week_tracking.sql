-- Track weekly progression and store previous week snapshot for safe week reversion
alter table public.rp_house_management
  add column if not exists week_number integer not null default 1 check (week_number >= 1),
  add column if not exists previous_week_snapshot jsonb;
