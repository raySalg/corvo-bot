-- Optional exception flag: houses without a Lorde/Lady Soberano(a) (members only)
alter table public.rp_houses
  add column if not exists no_lord boolean not null default false;
