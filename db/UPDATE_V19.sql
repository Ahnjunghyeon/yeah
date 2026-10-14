-- 예? v19: existing Supabase project upgrade. Run the entire file in SQL Editor.
-- Existing user_profiles / friendships / app_notifications are required.
-- Does not delete existing games or quiz records.
BEGIN;

-- 20261013_member_rooms.sql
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

-- 20261013_room_realtime.sql
-- Run after 20261013_member_rooms.sql in Supabase SQL Editor.
-- Private room state is visible to room members; live art is visible only after
-- a member has submitted their own drawing. No prompt or secret role is broadcast.
CREATE OR REPLACE FUNCTION public.room_realtime_access(topic text, permission text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.game_members m
    JOIN public.game_rooms r ON r.id = m.room_id
    WHERE m.user_id = (SELECT auth.uid())
      AND r.expires_at > (extract(epoch from now()) * 1000)::bigint
      AND (
        r.visibility = 'public' OR r.host_user_id = (SELECT auth.uid()) OR EXISTS (
          SELECT 1 FROM public.friendships f
          WHERE f.user_low = LEAST(r.host_user_id, m.user_id)
            AND f.user_high = GREATEST(r.host_user_id, m.user_id)
            AND f.status = 'accepted'
        )
      )
      AND (
        (permission = 'state' AND topic = 'ye-room-state:' || r.id)
        OR (permission = 'art-read' AND topic = 'ye-room-art:' || r.id
            AND ((r.game_type = 'mafia' AND r.status = 'drawing' AND m.drawing IS NOT NULL)
              OR (r.game_type = 'relay' AND r.status = 'relay' AND r.turn_index % 2 = 0
                  AND EXISTS (SELECT 1 FROM public.relay_entries e WHERE e.room_id = r.id AND e.user_id = m.user_id))))
        OR (permission = 'art-write' AND topic = 'ye-room-art:' || r.id
            AND ((r.game_type = 'mafia' AND r.status = 'drawing')
              OR (r.game_type = 'relay' AND r.status = 'relay' AND r.turn_index % 2 = 0
                  AND m.user_id = (SELECT x.user_id FROM public.game_members x
                    WHERE x.room_id = r.id ORDER BY x.joined_at,x.user_id LIMIT 1 OFFSET r.turn_index))))
      )
  );
$$;
REVOKE ALL ON FUNCTION public.room_realtime_access(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.room_realtime_access(text, text) TO authenticated;

-- The global topic contains only an empty refresh notification, never room data.
DROP POLICY IF EXISTS "room directory receive" ON realtime.messages;
CREATE POLICY "room directory receive" ON realtime.messages FOR SELECT TO authenticated
USING (extension = 'broadcast' AND (SELECT realtime.topic()) = 'ye-rooms');
DROP POLICY IF EXISTS "room state receive" ON realtime.messages;
CREATE POLICY "room state receive" ON realtime.messages FOR SELECT TO authenticated
USING (extension = 'broadcast' AND public.room_realtime_access((SELECT realtime.topic()), 'state'));
DROP POLICY IF EXISTS "room state send" ON realtime.messages;
CREATE POLICY "room state send" ON realtime.messages FOR INSERT TO authenticated
WITH CHECK (extension = 'broadcast' AND public.room_realtime_access((SELECT realtime.topic()), 'state'));
DROP POLICY IF EXISTS "room art receive after submit" ON realtime.messages;
CREATE POLICY "room art receive after submit" ON realtime.messages FOR SELECT TO authenticated
USING (extension = 'broadcast' AND public.room_realtime_access((SELECT realtime.topic()), 'art-read'));
DROP POLICY IF EXISTS "room art send" ON realtime.messages;
CREATE POLICY "room art send" ON realtime.messages FOR INSERT TO authenticated
WITH CHECK (extension = 'broadcast' AND public.room_realtime_access((SELECT realtime.topic()), 'art-write'));

-- Server writes broadcast only a refresh signal, after the transaction commits.
CREATE OR REPLACE FUNCTION public.broadcast_game_room_state()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE room_id text;
BEGIN
  room_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.room_id ELSE NEW.room_id END;
  PERFORM realtime.send('{}'::jsonb, 'changed', 'ye-room-state:' || room_id, true);
  IF TG_OP IN ('INSERT','DELETE') THEN
    PERFORM realtime.send('{}'::jsonb, 'changed', 'ye-rooms', true);
  END IF;
  RETURN COALESCE(NEW, OLD);
EXCEPTION WHEN OTHERS THEN
  -- Realtime must never prevent the actual game transaction from succeeding.
  RETURN COALESCE(NEW, OLD);
END;
$$;
DROP TRIGGER IF EXISTS game_member_state_broadcast ON public.game_members;
CREATE TRIGGER game_member_state_broadcast AFTER INSERT OR UPDATE OR DELETE ON public.game_members
FOR EACH ROW EXECUTE FUNCTION public.broadcast_game_room_state();

CREATE OR REPLACE FUNCTION public.broadcast_game_room_record()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    PERFORM realtime.send('{}'::jsonb, 'changed', 'ye-room-state:' || COALESCE(NEW.id, OLD.id), true);
  END IF;
  IF TG_OP <> 'UPDATE' OR OLD.status IS DISTINCT FROM NEW.status THEN
    PERFORM realtime.send('{}'::jsonb, 'changed', 'ye-rooms', true);
  END IF;
  RETURN COALESCE(NEW, OLD);
EXCEPTION WHEN OTHERS THEN
  RETURN COALESCE(NEW, OLD);
END;
$$;
DROP TRIGGER IF EXISTS game_room_state_broadcast ON public.game_rooms;
CREATE TRIGGER game_room_state_broadcast AFTER INSERT OR UPDATE OR DELETE ON public.game_rooms
FOR EACH ROW EXECUTE FUNCTION public.broadcast_game_room_record();
DROP TRIGGER IF EXISTS game_relay_state_broadcast ON public.relay_entries;
CREATE TRIGGER game_relay_state_broadcast AFTER INSERT OR UPDATE OR DELETE ON public.relay_entries
FOR EACH ROW EXECUTE FUNCTION public.broadcast_game_room_state();

-- 20261013_relay_shared_canvas.sql
-- Run after 20261013_member_rooms.sql and 20261013_room_realtime.sql.
-- The final guesser stays outside the art channel until the drawing is complete.
ALTER TABLE public.game_rooms ADD COLUMN IF NOT EXISTS guesser_user_id UUID;
-- Rooms already in progress can finish with the last joined member as guesser.
UPDATE public.game_rooms r
SET guesser_user_id = (
  SELECT m.user_id FROM public.game_members m WHERE m.room_id = r.id
  ORDER BY m.joined_at DESC, m.user_id DESC LIMIT 1
)
WHERE r.game_type = 'relay' AND r.status = 'relay' AND r.guesser_user_id IS NULL;

CREATE OR REPLACE FUNCTION public.room_realtime_access(topic text, permission text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.game_members m
    JOIN public.game_rooms r ON r.id = m.room_id
    WHERE m.user_id = (SELECT auth.uid())
      AND r.expires_at > (extract(epoch from now()) * 1000)::bigint
      AND (
        r.visibility = 'public' OR r.host_user_id = (SELECT auth.uid()) OR EXISTS (
          SELECT 1 FROM public.friendships f
          WHERE f.user_low = LEAST(r.host_user_id, m.user_id)
            AND f.user_high = GREATEST(r.host_user_id, m.user_id)
            AND f.status = 'accepted'
        )
      )
      AND (
        (permission = 'state' AND topic = 'ye-room-state:' || r.id)
        OR (permission = 'art-read' AND topic = 'ye-room-art:' || r.id
          AND ((r.game_type = 'mafia' AND r.status = 'drawing' AND m.drawing IS NOT NULL)
            OR (r.game_type = 'relay' AND r.status = 'relay'
              AND r.turn_index < (SELECT count(*) - 1 FROM public.game_members x WHERE x.room_id = r.id)
              AND m.user_id <> r.guesser_user_id)))
        OR (permission = 'art-write' AND topic = 'ye-room-art:' || r.id
          AND ((r.game_type = 'mafia' AND r.status = 'drawing')
            OR (r.game_type = 'relay' AND r.status = 'relay'
              AND r.turn_index < (SELECT count(*) - 1 FROM public.game_members x WHERE x.room_id = r.id)
              AND m.user_id = (SELECT x.user_id FROM public.game_members x
                WHERE x.room_id = r.id AND x.user_id <> r.guesser_user_id
                ORDER BY x.joined_at,x.user_id LIMIT 1 OFFSET r.turn_index))))
      )
  );
$$;
REVOKE ALL ON FUNCTION public.room_realtime_access(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.room_realtime_access(text, text) TO authenticated;

-- 20261013_room_live_upgrade.sql
-- Run after 20261013_relay_shared_canvas.sql in Supabase SQL Editor.
-- Allows the relay guesser to watch the drawing without revealing the prompt.
-- Keeps the short drawer chat visible only to non-guessers in the final turn.
CREATE OR REPLACE FUNCTION public.room_realtime_access(topic text, permission text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.game_members m
    JOIN public.game_rooms r ON r.id = m.room_id
    WHERE m.user_id = (SELECT auth.uid())
      AND r.expires_at > (extract(epoch from now()) * 1000)::bigint
      AND (r.visibility = 'public' OR r.host_user_id = (SELECT auth.uid()) OR EXISTS (
        SELECT 1 FROM public.friendships f
        WHERE f.user_low = LEAST(r.host_user_id, m.user_id)
          AND f.user_high = GREATEST(r.host_user_id, m.user_id)
          AND f.status = 'accepted'
      ))
      AND (
        (permission = 'state' AND topic = 'ye-room-state:' || r.id)
        OR (permission = 'art-read' AND topic = 'ye-room-art:' || r.id
          AND ((r.game_type = 'mafia' AND r.status = 'drawing' AND m.drawing IS NOT NULL)
            OR (r.game_type = 'relay' AND r.status = 'relay'
              AND r.turn_index < (SELECT count(*) - 1 FROM public.game_members x WHERE x.room_id = r.id))))
        OR (permission = 'art-write' AND topic = 'ye-room-art:' || r.id
          AND ((r.game_type = 'mafia' AND r.status = 'drawing')
            OR (r.game_type = 'relay' AND r.status = 'relay'
              AND r.turn_index < (SELECT count(*) - 1 FROM public.game_members x WHERE x.room_id = r.id)
              AND m.user_id = (SELECT x.user_id FROM public.game_members x
                WHERE x.room_id = r.id AND x.user_id <> r.guesser_user_id
                ORDER BY x.joined_at,x.user_id LIMIT 1 OFFSET r.turn_index))))
        OR (permission = 'chat' AND topic = 'ye-room-drawers-chat:' || r.id
          AND r.game_type = 'relay' AND r.status = 'relay'
          AND r.turn_index = (SELECT count(*) - 1 FROM public.game_members x WHERE x.room_id = r.id)
          AND m.user_id <> r.guesser_user_id)
      )
  );
$$;
REVOKE ALL ON FUNCTION public.room_realtime_access(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.room_realtime_access(text, text) TO authenticated;

DROP POLICY IF EXISTS "room drawers chat receive" ON realtime.messages;
CREATE POLICY "room drawers chat receive" ON realtime.messages FOR SELECT TO authenticated
USING (extension = 'broadcast' AND public.room_realtime_access((SELECT realtime.topic()), 'chat'));
DROP POLICY IF EXISTS "room drawers chat send" ON realtime.messages;
CREATE POLICY "room drawers chat send" ON realtime.messages FOR INSERT TO authenticated
WITH CHECK (extension = 'broadcast' AND public.room_realtime_access((SELECT realtime.topic()), 'chat'));

-- Friend invitations are stored as notifications and removed from the room link
-- automatically when the room is deleted.
ALTER TABLE public.app_notifications
  ADD COLUMN IF NOT EXISTS room_id TEXT REFERENCES public.game_rooms(id) ON DELETE SET NULL;
ALTER TABLE public.app_notifications DROP CONSTRAINT IF EXISTS app_notifications_kind_check;
ALTER TABLE public.app_notifications ADD CONSTRAINT app_notifications_kind_check
  CHECK (kind IN ('friend_request','friend_accept','question_invite','question_solved','question_finished','room_invite'));
CREATE INDEX IF NOT EXISTS app_notifications_room_invite_idx
  ON public.app_notifications(room_id,recipient_id) WHERE kind='room_invite';

-- 20261013_room_bot_test.sql
-- Run after 20261013_room_live_upgrade.sql, before deploying bot test rooms.
-- Bots are synthetic room seats, never auth users. The room owner alone can enter a test room.
ALTER TABLE public.game_rooms ADD COLUMN IF NOT EXISTS test_mode BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.relay_entries ADD COLUMN IF NOT EXISTS bot_id UUID;

CREATE TABLE IF NOT EXISTS public.room_test_bots (
  room_id TEXT NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  bot_id UUID NOT NULL DEFAULT gen_random_uuid(),
  nickname TEXT NOT NULL,
  ready BOOLEAN NOT NULL DEFAULT FALSE,
  drawing TEXT,
  drawing_aspect DOUBLE PRECISION NOT NULL DEFAULT 1.4705882352941178,
  vote_for UUID,
  joined_at BIGINT NOT NULL,
  PRIMARY KEY(room_id,bot_id)
);
ALTER TABLE public.room_test_bots ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS room_test_bots_room_idx ON public.room_test_bots(room_id,joined_at);
ALTER TABLE public.relay_entries DROP CONSTRAINT IF EXISTS relay_entries_bot_id_fkey;
ALTER TABLE public.relay_entries ADD CONSTRAINT relay_entries_bot_id_fkey
  FOREIGN KEY(room_id,bot_id) REFERENCES public.room_test_bots(room_id,bot_id) ON DELETE CASCADE;
DROP TRIGGER IF EXISTS room_test_bot_state_broadcast ON public.room_test_bots;
CREATE TRIGGER room_test_bot_state_broadcast AFTER INSERT OR UPDATE OR DELETE ON public.room_test_bots
  FOR EACH ROW EXECUTE FUNCTION public.broadcast_game_room_state();

-- Same private channels as a real room, with the owner's test seats counted in relay turns.
CREATE OR REPLACE FUNCTION public.room_realtime_access(topic text, permission text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.game_members m JOIN public.game_rooms r ON r.id=m.room_id
    WHERE m.user_id=(SELECT auth.uid())
      AND r.expires_at>(extract(epoch from now())*1000)::bigint
      AND (r.test_mode AND r.host_user_id=(SELECT auth.uid()) OR NOT r.test_mode AND
        (r.visibility='public' OR r.host_user_id=(SELECT auth.uid()) OR EXISTS (
          SELECT 1 FROM public.friendships f WHERE f.user_low=LEAST(r.host_user_id,m.user_id)
            AND f.user_high=GREATEST(r.host_user_id,m.user_id) AND f.status='accepted')))
      AND (
        (permission='state' AND topic='ye-room-state:'||r.id)
        OR (permission='art-read' AND topic='ye-room-art:'||r.id AND (
          (r.game_type='mafia' AND r.status='drawing' AND m.drawing IS NOT NULL)
          OR (r.game_type='relay' AND r.status='relay' AND r.turn_index <
            (SELECT count(*)-1 FROM (SELECT user_id FROM public.game_members x WHERE x.room_id=r.id
              UNION ALL SELECT bot_id FROM public.room_test_bots b WHERE b.room_id=r.id) seats))))
        OR (permission='art-write' AND topic='ye-room-art:'||r.id AND (
          (r.game_type='mafia' AND r.status='drawing') OR
          (r.game_type='relay' AND r.status='relay' AND r.turn_index <
            (SELECT count(*)-1 FROM (SELECT user_id FROM public.game_members x WHERE x.room_id=r.id
              UNION ALL SELECT bot_id FROM public.room_test_bots b WHERE b.room_id=r.id) seats)
            AND (r.test_mode OR m.user_id=(SELECT x.user_id FROM public.game_members x
              WHERE x.room_id=r.id AND x.user_id<>r.guesser_user_id
              ORDER BY x.joined_at,x.user_id LIMIT 1 OFFSET r.turn_index)))))
        OR (permission='chat' AND topic='ye-room-drawers-chat:'||r.id
          AND r.game_type='relay' AND r.status='relay' AND r.turn_index=
            (SELECT count(*)-1 FROM (SELECT user_id FROM public.game_members x WHERE x.room_id=r.id
              UNION ALL SELECT bot_id FROM public.room_test_bots b WHERE b.room_id=r.id) seats)
          AND m.user_id<>r.guesser_user_id)
      )
  );
$$;
REVOKE ALL ON FUNCTION public.room_realtime_access(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.room_realtime_access(text,text) TO authenticated;

-- 20261014_live_recovery_presence.sql
-- Apply AFTER 20261013_room_bot_test.sql, before deploying v19. Safe to rerun.
ALTER TABLE public.game_rooms ADD COLUMN IF NOT EXISTS round_id UUID NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE public.game_rooms ADD COLUMN IF NOT EXISTS state_version BIGINT NOT NULL DEFAULT 1;
ALTER TABLE public.game_rooms ADD COLUMN IF NOT EXISTS bot_run_until BIGINT NOT NULL DEFAULT 0;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS allow_room_invites BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS last_seen_at BIGINT NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS profiles_invitable_idx ON public.user_profiles(last_seen_at DESC) WHERE allow_room_invites=true;
CREATE TABLE IF NOT EXISTS public.room_live_drawings (
  room_id TEXT NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  actor_id UUID NOT NULL,
  round_id UUID NOT NULL,
  turn_index INTEGER NOT NULL,
  version BIGINT NOT NULL,
  strokes JSONB NOT NULL CHECK(jsonb_typeof(strokes)='array'),
  active JSONB,
  aspect DOUBLE PRECISION NOT NULL CHECK(aspect BETWEEN .3 AND 6),
  updated_at BIGINT NOT NULL,
  PRIMARY KEY(room_id,actor_id)
);
ALTER TABLE public.room_live_drawings ENABLE ROW LEVEL SECURITY;
-- No browser table policies: authorization lives in the verified API, as for game_members.
CREATE OR REPLACE FUNCTION public.increment_room_version() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
  NEW.state_version := OLD.state_version + 1;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS room_version_before_update ON public.game_rooms;
CREATE TRIGGER room_version_before_update BEFORE UPDATE ON public.game_rooms
FOR EACH ROW EXECUTE FUNCTION public.increment_room_version();
CREATE OR REPLACE FUNCTION public.touch_room_member_state() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN
  UPDATE public.game_rooms SET state_version=state_version WHERE id=COALESCE(NEW.room_id,OLD.room_id);
  IF TG_OP IN ('INSERT','DELETE') THEN
    BEGIN
      PERFORM realtime.send('{}'::jsonb,'changed','ye-rooms',true);
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
  END IF;
  RETURN COALESCE(NEW,OLD);
END; $$;
DROP TRIGGER IF EXISTS game_member_state_broadcast ON public.game_members;
CREATE TRIGGER game_member_state_broadcast AFTER INSERT OR UPDATE OR DELETE ON public.game_members
FOR EACH ROW EXECUTE FUNCTION public.touch_room_member_state();
DROP TRIGGER IF EXISTS room_test_bot_state_broadcast ON public.room_test_bots;
CREATE TRIGGER room_test_bot_state_broadcast AFTER INSERT OR UPDATE OR DELETE ON public.room_test_bots
FOR EACH ROW EXECUTE FUNCTION public.touch_room_member_state();
DROP TRIGGER IF EXISTS game_relay_state_broadcast ON public.relay_entries;
CREATE TRIGGER game_relay_state_broadcast AFTER INSERT OR UPDATE OR DELETE ON public.relay_entries
FOR EACH ROW EXECUTE FUNCTION public.touch_room_member_state();
-- New round/turn topics avoid stale cached permissions from the preceding turn.
CREATE OR REPLACE FUNCTION public.room_realtime_access(topic text, permission text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
  SELECT 1 FROM public.game_members m JOIN public.game_rooms r ON r.id=m.room_id
  WHERE m.user_id=(SELECT auth.uid()) AND r.expires_at>(extract(epoch from now())*1000)::bigint
   AND (r.test_mode AND r.host_user_id=m.user_id OR NOT r.test_mode AND
    (r.visibility='public' OR r.host_user_id=m.user_id OR EXISTS (SELECT 1 FROM public.friendships f
     WHERE f.user_low=LEAST(r.host_user_id,m.user_id) AND f.user_high=GREATEST(r.host_user_id,m.user_id) AND f.status='accepted')))
   AND (
    (permission='state' AND topic='ye-room-state:'||r.id)
    OR (permission IN ('art-read','art-write') AND topic='ye-room-art:'||r.id||':'||r.round_id::text||':'||r.turn_index::text
     AND ((r.game_type='mafia' AND r.status='drawing' AND (permission='art-write' OR m.drawing IS NOT NULL))
      OR (r.game_type='relay' AND r.status='relay' AND r.turn_index <
       ((SELECT count(*) FROM public.game_members x WHERE x.room_id=r.id)+(SELECT count(*) FROM public.room_test_bots b WHERE b.room_id=r.id)-1)
       AND (permission='art-read' OR r.test_mode OR m.user_id=(SELECT x.user_id FROM public.game_members x
        WHERE x.room_id=r.id AND x.user_id<>r.guesser_user_id ORDER BY x.joined_at,x.user_id LIMIT 1 OFFSET r.turn_index)))))
    OR (permission='chat' AND topic='ye-room-drawers-chat:'||r.id
     AND r.game_type='relay' AND r.status='relay' AND m.user_id<>r.guesser_user_id AND r.turn_index=
      ((SELECT count(*) FROM public.game_members x WHERE x.room_id=r.id)+(SELECT count(*) FROM public.room_test_bots b WHERE b.room_id=r.id)-1))
   )
 );
$$;
REVOKE ALL ON FUNCTION public.room_realtime_access(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.room_realtime_access(text,text) TO authenticated;
-- Private inbox events contain no personal payload, only a signal to refetch the authenticated inbox.
DROP POLICY IF EXISTS "own room invite inbox" ON realtime.messages;
CREATE POLICY "own room invite inbox" ON realtime.messages FOR SELECT TO authenticated
USING (extension='broadcast' AND (SELECT realtime.topic())='ye-inbox:'||(SELECT auth.uid())::text);
CREATE OR REPLACE FUNCTION public.notify_room_invitation() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN
 IF NEW.kind='room_invite' THEN
  PERFORM realtime.send('{}'::jsonb,'invite','ye-inbox:'||NEW.recipient_id::text,true);
 END IF;
 RETURN NEW;
EXCEPTION WHEN OTHERS THEN RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS room_invite_inbox ON public.app_notifications;
CREATE TRIGGER room_invite_inbox AFTER INSERT ON public.app_notifications
FOR EACH ROW EXECUTE FUNCTION public.notify_room_invitation();

-- Keep the final access function aligned with the latest lobby/phase chat rules.
-- This block is deliberately last because earlier migrations in this file also
-- define room_realtime_access for their own intermediate schema versions.
CREATE OR REPLACE FUNCTION public.room_realtime_access(topic text, permission text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
  SELECT 1 FROM public.game_members m JOIN public.game_rooms r ON r.id=m.room_id
  WHERE m.user_id=(SELECT auth.uid()) AND r.expires_at>(extract(epoch from now())*1000)::bigint
   AND (r.test_mode AND r.host_user_id=m.user_id OR NOT r.test_mode AND
    (r.visibility='public' OR r.host_user_id=m.user_id OR EXISTS (SELECT 1 FROM public.friendships f
     WHERE f.user_low=LEAST(r.host_user_id,m.user_id) AND f.user_high=GREATEST(r.host_user_id,m.user_id) AND f.status='accepted')))
   AND (
    (permission='state' AND topic='ye-room-state:'||r.id)
    OR (permission IN ('art-read','art-write') AND topic='ye-room-art:'||r.id||':'||r.round_id::text||':'||r.turn_index::text
     AND ((r.game_type='mafia' AND r.status='drawing' AND (permission='art-write' OR m.drawing IS NOT NULL))
      OR (r.game_type='relay' AND r.status='relay' AND r.turn_index <
       ((SELECT count(*) FROM public.game_members x WHERE x.room_id=r.id)+(SELECT count(*) FROM public.room_test_bots b WHERE b.room_id=r.id)-1)
       AND (permission='art-read' OR r.test_mode OR m.user_id=(SELECT x.user_id FROM public.game_members x
        WHERE x.room_id=r.id AND x.user_id<>r.guesser_user_id ORDER BY x.joined_at,x.user_id LIMIT 1 OFFSET r.turn_index)))))
    OR (permission='chat' AND (
       (topic='ye-room-lobby-chat:'||r.id||':'||r.round_id::text AND r.status='waiting')
       OR (topic='ye-room-mafia-chat:'||r.id||':'||r.round_id::text AND r.game_type='mafia'
        AND r.status='drawing' AND m.drawing IS NOT NULL)
       OR (topic='ye-room-drawers-chat:'||r.id AND r.game_type='relay' AND r.status='relay'
        AND m.user_id<>r.guesser_user_id AND r.turn_index=
        ((SELECT count(*) FROM public.game_members x WHERE x.room_id=r.id)+(SELECT count(*) FROM public.room_test_bots b WHERE b.room_id=r.id)-1))
     ))
   )
 );
$$;
REVOKE ALL ON FUNCTION public.room_realtime_access(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.room_realtime_access(text,text) TO authenticated;


DROP POLICY IF EXISTS "room drawers chat receive" ON realtime.messages;
CREATE POLICY "room drawers chat receive" ON realtime.messages FOR SELECT TO authenticated
USING (extension='broadcast' AND public.room_realtime_access((SELECT realtime.topic()),'chat'));
-- Browser clients only read private chat broadcasts; authenticated API routes write them.
DROP POLICY IF EXISTS "room drawers chat send" ON realtime.messages;

COMMIT;
