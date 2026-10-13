-- Apply in Supabase SQL Editor before deploying the drawing mafia routes.
-- Server-only DATABASE_URL owns all access. Browser clients do not query these tables.
CREATE TABLE IF NOT EXISTS public.mafia_rooms (
  id TEXT PRIMARY KEY,
  host_player_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('waiting','drawing','voting','finished')),
  common_word TEXT NOT NULL,
  odd_word TEXT NOT NULL,
  odd_player_id TEXT,
  winner TEXT CHECK (winner IN ('players','mafia')),
  phase_ends_at BIGINT,
  created_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mafia_players (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL REFERENCES public.mafia_rooms(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  nickname TEXT NOT NULL,
  drawing TEXT,
  drawing_aspect DOUBLE PRECISION NOT NULL DEFAULT 1.4705882352941178,
  vote_for TEXT,
  joined_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS mafia_players_room_idx ON public.mafia_players(room_id,joined_at);
CREATE INDEX IF NOT EXISTS mafia_rooms_expiry_idx ON public.mafia_rooms(expires_at);
ALTER TABLE public.mafia_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mafia_players ENABLE ROW LEVEL SECURITY;
