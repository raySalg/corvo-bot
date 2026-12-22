-- Reset das vagas das bênçãos para o padrão oficial e remoção de bênçãos fora da lista
-- (abencoado-pelo-afogado, protegido-pelos-antigos, o-sacerdote, versado-em-magia)
UPDATE public.rp_guild_configs
SET blessing_slots = '{
  "favorecido-pela-fe": 2,
  "em-nome-do-povo": 1,
  "sonhos-de-dragao": 1,
  "vidente-verde": 1,
  "sacerdotisa-de-rhllor": 1,
  "a-bruxa": 1,
  "warg": 1,
  "predestinado": 3,
  "sangue-do-dragao": 2
}'::jsonb;
