-- Royal house flag: head of house receives Rei/Rainha title/role instead of Soberano/Soberana
alter table public.rp_houses
  add column if not exists is_royal boolean not null default false;

update public.rp_houses
   set is_royal = true
 where lower(name) = 'casa targaryen'
   and coalesce(location_id, '') = '';
