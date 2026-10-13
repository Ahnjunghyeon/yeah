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
