-- Run in Supabase SQL Editor before deploying chat history recovery.
-- Messages are removed with their room; only the server DATABASE_URL reads them.
CREATE TABLE IF NOT EXISTS public.room_chat_messages (
  id UUID PRIMARY KEY,
  room_id TEXT NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  round_id UUID NOT NULL,
  turn_index INTEGER NOT NULL,
  user_id UUID NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('lobby','mafia','relay','result')),
  text TEXT NOT NULL CHECK (char_length(text) BETWEEN 1 AND 140),
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS room_chat_history_idx
  ON public.room_chat_messages(room_id,round_id,kind,created_at DESC);
ALTER TABLE public.room_chat_messages ENABLE ROW LEVEL SECURITY;
