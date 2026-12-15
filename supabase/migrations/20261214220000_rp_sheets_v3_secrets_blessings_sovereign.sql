-- RP Sheets v3: Segredos editáveis, opção de Lorde Soberano e vagas configuráveis por Bênção
ALTER TABLE public.character_sheets
  ADD COLUMN IF NOT EXISTS secrets text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS wants_sovereign boolean NOT NULL DEFAULT false;

ALTER TABLE public.rp_guild_configs
  ADD COLUMN IF NOT EXISTS blessing_slots jsonb NOT NULL DEFAULT '{}'::jsonb;
