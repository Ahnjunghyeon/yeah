import { randomUUID } from "node:crypto";
import { currentRoomUserId } from "@/lib/current-room-user";
import { liveContext } from "@/lib/room-live";
import { roomReactionTopic } from "@/lib/room-protocol";
import { roomDb, roomError, validRoomId } from "@/lib/rooms";
import { socialApiError } from "@/lib/social-api-error";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };
const EMOJI = new Set(["👏", "😂", "🫶", "😮", "🔥"]);

export async function POST(request: Request, { params }: Ctx) {
  try {
    const [userId, { id }] = await Promise.all([currentRoomUserId(), params]);
    if (!userId) return roomError("로그인 후 리액션을 보낼 수 있어요.", 401);
    if (!validRoomId(id)) return roomError("방을 찾을 수 없어요.", 404);
    if (Number(request.headers.get("content-length")) > 256) return roomError("요청이 너무 길어요.", 413);
    const body = await request.json().catch(() => null) as { emoji?: unknown; roundId?: unknown } | null;
    if (typeof body?.emoji !== "string" || !EMOJI.has(body.emoji)) return roomError("리액션을 확인해 주세요.");

    const room = await liveContext(id, userId);
    if (!room) return roomError("참여한 방에서만 리액션을 보낼 수 있어요.", 403);
    if (room.status !== "finished") return roomError("결과 화면에서 리액션을 보낼 수 있어요.", 409);
    if (body.roundId !== room.round_id) return roomError("새 게임이 시작됐어요.", 409);

    const sql = roomDb();
    const now = Date.now();
    const admitted = await sql`INSERT INTO room_reaction_cooldowns(room_id,user_id,last_sent_at)
      VALUES (${id},${userId},${now}) ON CONFLICT(room_id,user_id)
      DO UPDATE SET last_sent_at=excluded.last_sent_at
      WHERE room_reaction_cooldowns.last_sent_at <= ${now - 600} RETURNING room_id`;
    if (!admitted.length) return roomError("잠깐만요. 리액션은 잠시 간격을 두고 보내 주세요.", 429);

    const reaction = { id: randomUUID(), userId, emoji: body.emoji, roundId: room.round_id };
    await sql`SELECT realtime.send(${sql.json(reaction)},'reaction',${roomReactionTopic(id, room.round_id)},true)`;
    return Response.json({ reaction }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return socialApiError("room reaction POST", error); }
}
