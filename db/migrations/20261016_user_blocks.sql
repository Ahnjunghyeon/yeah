-- Directional blocks: a user may block another user independently.
CREATE TABLE IF NOT EXISTS public.user_blocks (
  blocker_id UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  blocked_id UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);
CREATE INDEX IF NOT EXISTS user_blocks_blocked_idx ON public.user_blocks(blocked_id, blocker_id);
ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;
