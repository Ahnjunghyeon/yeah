-- Run after 20261008_friends_notifications.sql, before deploying room routes.
-- Logged-in multiplayer rooms supersede the earlier anonymous mafia prototype.
CREATE TABLE IF NOT EXISTS public.game_rooms (
  id TEXT PRIMARY KEY,
  host_user_id UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  game_type TEXT NOT NULL CHECK(game_type IN ('mafia','relay')),
  visibility TEXT NOT NULL CHECK(visibility IN ('public','friends')),
  status TEXT NOT NULL CHECK(status IN ('waiting','drawing','voting','relay','finished')),
  seed_word TEXT NOT NULL,
  odd_word TEXT,
  odd_user_id UUID,
  winner TEXT CHECK(winner IN ('players','mafia')),
  phase_ends_at BIGINT,
  turn_index INTEGER NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS public.game_members (
  room_id TEXT NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  nickname TEXT NOT NULL,
  ready BOOLEAN NOT NULL DEFAULT FALSE,
  drawing TEXT,
  drawing_aspect DOUBLE PRECISION NOT NULL DEFAULT 1.4705882352941178,
  vote_for UUID,
  joined_at BIGINT NOT NULL,
  PRIMARY KEY(room_id,user_id)
);
CREATE TABLE IF NOT EXISTS public.relay_entries (
  room_id TEXT NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  turn_index INTEGER NOT NULL,
  user_id UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN ('drawing','guess')),
  word TEXT,
  drawing TEXT,
  drawing_aspect DOUBLE PRECISION NOT NULL DEFAULT 1.4705882352941178,
  created_at BIGINT NOT NULL,
  PRIMARY KEY(room_id,turn_index)
);
CREATE INDEX IF NOT EXISTS game_rooms_board_idx ON public.game_rooms(visibility,status,created_at DESC);
CREATE INDEX IF NOT EXISTS game_rooms_host_idx ON public.game_rooms(host_user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS game_rooms_expiry_idx ON public.game_rooms(expires_at);
CREATE INDEX IF NOT EXISTS game_members_user_idx ON public.game_members(user_id,room_id);
-- Only the authenticated Next.js server API can access these tables.
ALTER TABLE public.game_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.relay_entries ENABLE ROW LEVEL SECURITY;
