-- Apply AFTER 20261013_room_bot_test.sql, before deploying v19. Safe to rerun.
BEGIN;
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
COMMIT;
