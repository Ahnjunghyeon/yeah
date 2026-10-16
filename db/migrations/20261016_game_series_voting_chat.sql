-- Apply in Supabase SQL Editor before deploying this update.
-- Creates the tables required by notifications and five-round room scoring,
-- then permits authenticated room members to receive mafia-vote chat broadcasts.
BEGIN;

CREATE TABLE IF NOT EXISTS public.user_blocks (
  blocker_id UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  blocked_id UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);
CREATE INDEX IF NOT EXISTS user_blocks_blocked_idx ON public.user_blocks(blocked_id, blocker_id);
ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.room_round_scores (
  room_id TEXT NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  round_id UUID NOT NULL,
  user_id UUID NOT NULL,
  game_type TEXT NOT NULL CHECK (game_type IN ('mafia','relay')),
  role TEXT NOT NULL CHECK (role IN ('mafia','citizen','guesser','drawer')),
  points INTEGER NOT NULL DEFAULT 0 CHECK (points >= 0),
  created_at BIGINT NOT NULL,
  PRIMARY KEY (room_id, round_id, user_id)
);
CREATE INDEX IF NOT EXISTS room_round_scores_room_user_idx
  ON public.room_round_scores(room_id, user_id, created_at DESC);
ALTER TABLE public.room_round_scores ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.room_mafia_voting_chat_access(topic text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.game_members m
    JOIN public.game_rooms r ON r.id = m.room_id
    WHERE m.user_id = (SELECT auth.uid())
      AND r.game_type = 'mafia'
      AND r.status = 'voting'
      AND r.expires_at > (extract(epoch from now()) * 1000)::bigint
      AND topic = 'ye-room-mafia-chat:' || r.id || ':' || r.round_id::text
      AND (
        (r.test_mode AND r.host_user_id = m.user_id)
        OR (NOT r.test_mode AND (
          r.visibility = 'public' OR r.host_user_id = m.user_id OR EXISTS (
            SELECT 1 FROM public.friendships f
            WHERE f.user_low = LEAST(r.host_user_id, m.user_id)
              AND f.user_high = GREATEST(r.host_user_id, m.user_id)
              AND f.status = 'accepted'
          )
        ))
      )
  );
$$;
REVOKE ALL ON FUNCTION public.room_mafia_voting_chat_access(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.room_mafia_voting_chat_access(text) TO authenticated;

DROP POLICY IF EXISTS "room drawers chat receive" ON realtime.messages;
CREATE POLICY "room drawers chat receive" ON realtime.messages FOR SELECT TO authenticated
USING (extension = 'broadcast' AND (
  public.room_realtime_access((SELECT realtime.topic()), 'chat')
  OR public.room_result_chat_access((SELECT realtime.topic()))
  OR public.room_mafia_voting_chat_access((SELECT realtime.topic()))
));

COMMIT;
