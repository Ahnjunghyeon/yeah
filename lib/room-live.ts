import type { Sql } from "postgres";
import { roomDb, type Room } from "@/lib/rooms";
import type { Stroke } from "@/lib/game";

export type LiveFrame = { userId: string; roundId: string; turnIndex: number; version: number; strokes: Stroke[]; active: Stroke | null; aspect: number };

export type LiveContext = Room & { own_drawing: string | null; artist_id: string | null };
export async function liveContext(id: string, userId: string): Promise<LiveContext | null> {
  const [row] = await roomDb()<LiveContext[]>`SELECT r.*,m.drawing AS own_drawing,
    (SELECT actor.user_id FROM (
      SELECT user_id,joined_at FROM game_members WHERE room_id=r.id
      UNION ALL SELECT bot_id,joined_at FROM room_test_bots WHERE room_id=r.id
    ) actor WHERE actor.user_id<>r.guesser_user_id ORDER BY actor.joined_at,actor.user_id LIMIT 1 OFFSET r.turn_index) AS artist_id
    FROM game_rooms r JOIN game_members m ON m.room_id=r.id AND m.user_id=${userId}
    WHERE r.id=${id} AND r.expires_at>${Date.now()}
      AND (NOT r.test_mode OR r.host_user_id=${userId})
      AND (r.visibility='public' OR r.host_user_id=${userId} OR EXISTS (SELECT 1 FROM friendships f
        WHERE f.user_low=LEAST(r.host_user_id,${userId}::uuid) AND f.user_high=GREATEST(r.host_user_id,${userId}::uuid) AND f.status='accepted'))`;
  return row ?? null;
}
export async function persistLiveFrame(sql: Sql, id: string, frame: LiveFrame) {
  await sql`INSERT INTO room_live_drawings(room_id,actor_id,round_id,turn_index,version,strokes,active,aspect,updated_at)
    SELECT ${id},${frame.userId}::uuid,${frame.roundId}::uuid,${frame.turnIndex},${frame.version},${sql.json(frame.strokes)},
      ${sql.json(frame.active)},${frame.aspect},${Date.now()} FROM game_rooms r
      WHERE r.id=${id} AND r.round_id=${frame.roundId}::uuid AND r.turn_index=${frame.turnIndex}
        AND r.status IN ('drawing','relay') AND r.expires_at>${Date.now()}
    ON CONFLICT(room_id,actor_id) DO UPDATE SET round_id=excluded.round_id,turn_index=excluded.turn_index,version=excluded.version,
      strokes=excluded.strokes,active=excluded.active,aspect=excluded.aspect,updated_at=excluded.updated_at
    WHERE room_live_drawings.round_id<>excluded.round_id OR room_live_drawings.turn_index<>excluded.turn_index OR room_live_drawings.version<excluded.version`;
}
