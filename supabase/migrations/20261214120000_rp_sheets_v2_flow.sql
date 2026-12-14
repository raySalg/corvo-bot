-- Add chat_registro, cargo_aprovador, skills, blessings and thread lookup index for RP sheets v2 flow

alter table public.rp_guild_configs
  add column if not exists registration_channel_id text not null default '',
  add column if not exists approver_role_id text not null default '';

alter table public.character_sheets
  add column if not exists skills jsonb not null default '[]'::jsonb,
  add column if not exists blessings text[] not null default '{}';

create index if not exists character_sheets_guild_thread_idx
  on public.character_sheets (guild_id, thread_id)
  where thread_id <> '';
