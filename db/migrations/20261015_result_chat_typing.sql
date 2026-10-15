-- Run after 20261014_room_prompts_and_chat.sql.
-- Allows authenticated room members to read ephemeral result chat and typing events.
-- Writes still go through the Next.js server, which assigns the sender identity.
BEGIN;

CREATE OR REPLACE FUNCTION public.room_result_chat_access(topic text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
  SELECT 1 FROM public.game_members m JOIN public.game_rooms r ON r.id=m.room_id
  WHERE m.user_id=(SELECT auth.uid()) AND r.status='finished'
    AND r.expires_at>(extract(epoch from now())*1000)::bigint
    AND topic='ye-room-result-chat:'||r.id||':'||r.round_id::text
    AND (r.test_mode AND r.host_user_id=m.user_id OR NOT r.test_mode AND
      (r.visibility='public' OR r.host_user_id=m.user_id OR EXISTS (
        SELECT 1 FROM public.friendships f WHERE f.user_low=LEAST(r.host_user_id,m.user_id)
          AND f.user_high=GREATEST(r.host_user_id,m.user_id) AND f.status='accepted')))
 );
$$;
REVOKE ALL ON FUNCTION public.room_result_chat_access(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.room_result_chat_access(text) TO authenticated;

DROP POLICY IF EXISTS "room drawers chat receive" ON realtime.messages;
CREATE POLICY "room drawers chat receive" ON realtime.messages FOR SELECT TO authenticated
USING (extension='broadcast' AND (
  public.room_realtime_access((SELECT realtime.topic()),'chat')
  OR public.room_result_chat_access((SELECT realtime.topic()))
));

COMMIT;
