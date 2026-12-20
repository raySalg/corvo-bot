-- Default house slots: 4 total (3 membros + 1 Lorde/Lady Soberano(a))
alter table public.rp_houses
  alter column max_slots set default 4;

update public.rp_houses
   set max_slots = 4,
       slots = format('%s/4 vagas', coalesce(occupied_count, 0))
 where max_slots = 0;
