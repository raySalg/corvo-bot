-- RP Blessings Board: destino (chat, tópico ou postagem de fórum) e IDs das mensagens do quadro de vagas de bênçãos
ALTER TABLE public.rp_guild_configs
  ADD COLUMN IF NOT EXISTS blessings_board_channel_id text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS blessings_board_message_ids jsonb NOT NULL DEFAULT '[]'::jsonb;
