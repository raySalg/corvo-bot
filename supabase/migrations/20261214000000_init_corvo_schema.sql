-- Corvo de Três Olhos — Initial PostgreSQL / Supabase schema
-- Replaces MongoDB (9 collections) with native PostgreSQL tables, RLS enabled, backend service_role access only.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;
grant execute on function public.set_updated_at() to service_role;

-- 1. boatos_schedules
create table public.boatos_schedules (
  guild_id text primary key,
  enabled boolean not null default false,
  source_channel_ids text[] not null default '{}',
  character_sheet_channel_ids text[] not null default '{}',
  destination_channel_id text,
  date_mode text not null default 'range' check (date_mode in ('range', 'today')),
  date_from text,
  date_to text,
  prompt text not null default '',
  mention_role_id text,
  hour smallint not null default 0 check (hour between 0 and 23),
  minute smallint not null default 0 check (minute between 0 and 59),
  days_of_week smallint[] not null default '{0,1,2,3,4,5,6}',
  last_run_key text,
  last_run_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index boatos_schedules_enabled_idx
  on public.boatos_schedules (guild_id)
  where enabled = true;

create trigger boatos_schedules_set_updated_at
  before update on public.boatos_schedules
  for each row execute function public.set_updated_at();

-- 2. climate_schedules
create table public.climate_schedules (
  guild_id text primary key,
  enabled boolean not null default false,
  destination_channel_id text,
  season text not null default 'autumn' check (season in ('spring', 'summer', 'autumn', 'winter')),
  prompt_extra text not null default '',
  hour smallint not null default 8 check (hour between 0 and 23),
  minute smallint not null default 0 check (minute between 0 and 59),
  days_of_week smallint[] not null default '{0,1,2,3,4,5,6}',
  last_climate_content text,
  last_run_key text,
  last_run_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index climate_schedules_enabled_idx
  on public.climate_schedules (guild_id)
  where enabled = true;

create trigger climate_schedules_set_updated_at
  before update on public.climate_schedules
  for each row execute function public.set_updated_at();

-- 3. export_schedules
create table public.export_schedules (
  guild_id text primary key,
  enabled boolean not null default false,
  source_channel_ids text[] not null default '{}',
  destination_channel_id text,
  date_mode text not null default 'range' check (date_mode in ('range', 'today')),
  date_from text,
  date_to text,
  hour smallint not null default 0 check (hour between 0 and 23),
  minute smallint not null default 0 check (minute between 0 and 59),
  days_of_week smallint[] not null default '{0,1,2,3,4,5,6}',
  last_run_key text,
  last_run_at timestamptz,
  last_error text,
  ai_enabled boolean not null default false,
  ai_prompt text not null default '',
  ai_destination_channel_id text,
  ai_hour smallint not null default 0 check (ai_hour between 0 and 23),
  ai_minute smallint not null default 0 check (ai_minute between 0 and 59),
  ai_days_of_week smallint[] not null default '{0,1,2,3,4,5,6}',
  ai_last_run_key text,
  ai_last_run_at timestamptz,
  ai_last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index export_schedules_active_idx
  on public.export_schedules (guild_id)
  where enabled = true or ai_enabled = true;

create trigger export_schedules_set_updated_at
  before update on public.export_schedules
  for each row execute function public.set_updated_at();

-- 4. message_schedules
create table public.message_schedules (
  id uuid primary key default gen_random_uuid(),
  guild_id text not null,
  enabled boolean not null default true,
  channel_id text,
  content text not null default '',
  mention_role_id text,
  date text,
  hour smallint not null default 0 check (hour between 0 and 23),
  minute smallint not null default 0 check (minute between 0 and 59),
  last_run_key text,
  last_sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index message_schedules_guild_order_idx
  on public.message_schedules (guild_id, date, hour, minute, created_at);

create index message_schedules_enabled_idx
  on public.message_schedules (guild_id, date)
  where enabled = true;

create trigger message_schedules_set_updated_at
  before update on public.message_schedules
  for each row execute function public.set_updated_at();

-- 5. rp_settings
create table public.rp_settings (
  guild_id text primary key,
  history_title text not null default 'História — Dragon''s Legacy',
  history_content text not null default '',
  systems_title text not null default 'Sistemas',
  systems_content text not null default '',
  systems_list jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index rp_settings_updated_at_idx
  on public.rp_settings (updated_at desc);

create trigger rp_settings_set_updated_at
  before update on public.rp_settings
  for each row execute function public.set_updated_at();

-- 6. rp_guild_configs
create table public.rp_guild_configs (
  guild_id text primary key,
  vacancies_channel_id text not null default '',
  vacancies_message_ids text[] not null default '{}',
  start_here_channel_id text not null default '',
  start_here_message_id text not null default '',
  staff_queue_channel_id text not null default '',
  audit_log_channel_id text not null default '',
  awaiting_sheet_role_id text not null default '',
  active_character_role_id text not null default '',
  reservation_ttl_hours integer not null default 48 check (reservation_ttl_hours between 1 and 720),
  story_min_chars integer not null default 150 check (story_min_chars between 20 and 5000),
  story_max_chars integer not null default 16000 check (story_max_chars between 500 and 50000),
  title_roles jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger rp_guild_configs_set_updated_at
  before update on public.rp_guild_configs
  for each row execute function public.set_updated_at();

-- 7. rp_houses
create table public.rp_houses (
  id uuid primary key default gen_random_uuid(),
  guild_id text not null,
  name text not null,
  lord text not null default '',
  motto text not null default '',
  crest_url text not null default '',
  region_id text not null,
  location_id text not null default '',
  seat text not null default '',
  playable boolean not null default false,
  sovereign boolean not null default false,
  requires_approval boolean not null default false,
  role_id text not null default '',
  max_slots integer not null default 0 check (max_slots >= 0),
  occupied_count integer not null default 0 check (occupied_count >= 0),
  active_members jsonb not null default '[]'::jsonb,
  pending_members jsonb not null default '[]'::jsonb,
  past_reservations jsonb not null default '[]'::jsonb,
  description text not null default '',
  previous_lords text not null default '',
  slots text not null default '',
  family_tree text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index rp_houses_guild_created_idx
  on public.rp_houses (guild_id, created_at);

create index rp_houses_guild_location_idx
  on public.rp_houses (guild_id, location_id);

create trigger rp_houses_set_updated_at
  before update on public.rp_houses
  for each row execute function public.set_updated_at();

-- 8. character_sheets
create table public.character_sheets (
  id uuid primary key default gen_random_uuid(),
  guild_id text not null,
  user_id text not null,
  protocol text not null default '',
  house_id text not null,
  house_name text not null default '',
  status text not null check (
    status in (
      'PETICAO_PENDENTE',
      'RASCUNHO',
      'EM_ANALISE',
      'AJUSTES_SOLICITADOS',
      'ATIVA',
      'EM_REVISAO',
      'ARQUIVADA',
      'REPROVADA',
      'EXPIRADA'
    )
  ),
  is_imported boolean not null default false,
  thread_id text not null default '',
  control_message_id text not null default '',
  reservation_expires_at timestamptz,
  ttl_warned_at timestamptz,
  identity jsonb not null default '{"name":"","age":null,"region":"","religion":"","epithet":""}'::jsonb,
  classification jsonb not null default '{"title":"","rank":"","archetype":""}'::jsonb,
  attributes jsonb not null default '{"martial":0,"intrigue":0,"diplomacy":0,"vigor":0,"erudition":0}'::jsonb,
  story_snapshot jsonb not null default '{"text":"","messageIds":[],"charCount":0,"capturedAt":null}'::jsonb,
  completed_steps text[] not null default '{}',
  unlocked_steps text[] not null default '{identity,classification,attributes,story}',
  staff_feedback text not null default '',
  reviewed_by text not null default '',
  reviewed_at timestamptz,
  pending_revision jsonb,
  archive_reason text not null default '',
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index character_sheets_active_user_uidx
  on public.character_sheets (guild_id, user_id)
  where status in (
    'PETICAO_PENDENTE',
    'RASCUNHO',
    'EM_ANALISE',
    'AJUSTES_SOLICITADOS',
    'ATIVA',
    'EM_REVISAO'
  );

create index character_sheets_guild_status_created_idx
  on public.character_sheets (guild_id, status, created_at);

create index character_sheets_guild_house_idx
  on public.character_sheets (guild_id, house_id);

create index character_sheets_protocol_idx
  on public.character_sheets (protocol)
  where protocol <> '';

create trigger character_sheets_set_updated_at
  before update on public.character_sheets
  for each row execute function public.set_updated_at();

-- 9. rp_audit_logs
create table public.rp_audit_logs (
  id bigint generated always as identity primary key,
  guild_id text not null,
  actor_id text not null,
  target_user_id text not null default '',
  sheet_id text not null default '',
  house_id text not null default '',
  action text not null,
  summary text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index rp_audit_logs_guild_created_idx
  on public.rp_audit_logs (guild_id, created_at desc);

create trigger rp_audit_logs_set_updated_at
  before update on public.rp_audit_logs
  for each row execute function public.set_updated_at();

-- Atomic house slot reservation RPC (row-level lock prevents concurrent oversubscription)
create or replace function public.reserve_rp_house_slot(
  p_guild_id text,
  p_house_id uuid,
  p_user_id text,
  p_sheet_id text,
  p_character_name text,
  p_expires_at timestamptz,
  p_effective_max integer
)
returns public.rp_houses
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_house public.rp_houses;
  v_already_in boolean;
  v_next_pending jsonb;
  v_next_occupied integer;
  v_next_slots text;
begin
  select *
    into v_house
    from public.rp_houses
   where id = p_house_id
     and guild_id = p_guild_id
   for update;

  if not found then
    raise exception 'HOUSE_NOT_FOUND' using errcode = 'P0002';
  end if;

  if not v_house.playable then
    raise exception 'HOUSE_NOT_PLAYABLE' using errcode = 'P0001';
  end if;

  select exists (
    select 1
      from jsonb_array_elements(coalesce(v_house.active_members, '[]'::jsonb)) elem
     where elem->>'userId' = p_user_id
    union all
    select 1
      from jsonb_array_elements(coalesce(v_house.pending_members, '[]'::jsonb)) elem
     where elem->>'userId' = p_user_id
  ) into v_already_in;

  if v_already_in then
    raise exception 'USER_ALREADY_IN_HOUSE' using errcode = '23505';
  end if;

  if p_effective_max > 0 and v_house.occupied_count >= p_effective_max then
    raise exception 'HOUSE_FULL' using errcode = '23514';
  end if;

  v_next_pending := coalesce(v_house.pending_members, '[]'::jsonb) || jsonb_build_array(
    jsonb_build_object(
      'userId', p_user_id,
      'sheetId', p_sheet_id,
      'characterName', coalesce(p_character_name, ''),
      'reservedAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'expiresAt', case
        when p_expires_at is not null
          then to_char(p_expires_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
        else null
      end
    )
  );

  v_next_occupied := greatest(
    v_house.occupied_count + 1,
    jsonb_array_length(coalesce(v_house.active_members, '[]'::jsonb)) + jsonb_array_length(v_next_pending)
  );

  if p_effective_max > 0 then
    v_next_slots := format('%s/%s vagas', v_next_occupied, p_effective_max);
  elsif v_house.slots <> '' then
    v_next_slots := v_house.slots;
  else
    v_next_slots := format('%s ocupadas', v_next_occupied);
  end if;

  update public.rp_houses
     set max_slots = p_effective_max,
         occupied_count = v_next_occupied,
         pending_members = v_next_pending,
         slots = v_next_slots
   where id = v_house.id
  returning * into v_house;

  return v_house;
end;
$$;

revoke all on function public.reserve_rp_house_slot(text, uuid, text, text, text, timestamptz, integer) from public, anon, authenticated;
grant execute on function public.reserve_rp_house_slot(text, uuid, text, text, text, timestamptz, integer) to service_role;

-- Row Level Security & Least-Privilege Grants (backend-only service_role access)
do $$
declare
  t text;
begin
  foreach t in array array[
    'boatos_schedules',
    'climate_schedules',
    'export_schedules',
    'message_schedules',
    'rp_settings',
    'rp_guild_configs',
    'rp_houses',
    'character_sheets',
    'rp_audit_logs'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to service_role', t);
  end loop;
end $$;

grant usage, select on all sequences in schema public to service_role;
