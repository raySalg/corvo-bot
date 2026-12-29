-- Gestão de Casas (Atributos, Força Militar, Economia e quadro vinculado)
create table if not exists public.rp_house_management (
  house_id uuid primary key references public.rp_houses(id) on delete cascade,
  guild_id text not null,
  suserano text not null default '',
  vassalos text not null default '',
  defesa smallint not null default 0 check (defesa between 0 and 100),
  influencia smallint not null default 0 check (influencia between 0 and 100),
  lei smallint not null default 0 check (lei between 0 and 100),
  poder smallint not null default 0 check (poder between 0 and 100),
  populacao smallint not null default 0 check (populacao between 0 and 100),
  riqueza smallint not null default 0 check (riqueza between 0 and 100),
  terras smallint not null default 0 check (terras between 0 and 100),
  infantaria_mob integer not null default 0 check (infantaria_mob >= 0),
  infantaria_nao_mob integer not null default 0 check (infantaria_nao_mob >= 0),
  arqueiros_mob integer not null default 0 check (arqueiros_mob >= 0),
  arqueiros_nao_mob integer not null default 0 check (arqueiros_nao_mob >= 0),
  cavalaria_mob integer not null default 0 check (cavalaria_mob >= 0),
  cavalaria_nao_mob integer not null default 0 check (cavalaria_nao_mob >= 0),
  marinheiros_mob integer not null default 0 check (marinheiros_mob >= 0),
  marinheiros_nao_mob integer not null default 0 check (marinheiros_nao_mob >= 0),
  navios integer not null default 0 check (navios >= 0),
  tesouro bigint not null default 0,
  tributos_recebidos bigint not null default 0 check (tributos_recebidos >= 0),
  tributos_pagos_manual bigint null check (tributos_pagos_manual is null or tributos_pagos_manual >= 0),
  isento_tributo boolean not null default false,
  bloqueio_naval boolean not null default false,
  semanas_negativas smallint not null default 0 check (semanas_negativas >= 0),
  board_channel_id text not null default '',
  board_message_id text not null default '',
  updated_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rp_house_management_poder_le_populacao check (poder <= populacao)
);

create index if not exists rp_house_management_guild_idx
  on public.rp_house_management (guild_id);

drop trigger if exists rp_house_management_set_updated_at on public.rp_house_management;
create trigger rp_house_management_set_updated_at
  before update on public.rp_house_management
  for each row execute function public.set_updated_at();

alter table public.rp_house_management enable row level security;
revoke all on table public.rp_house_management from public, anon, authenticated;
grant select, insert, update, delete on table public.rp_house_management to service_role;

alter table public.rp_guild_configs
  add column if not exists house_management_channel_id text not null default '',
  add column if not exists remove_slot_on_leave boolean not null default true;
