import { currentRoomUserId } from "@/lib/current-room-user";
import { liveContext } from "@/lib/room-live";
import { friendPair } from "@/lib/social";
import { roomDb, roomError, validRoomId } from "@/lib/rooms";
import { socialApiError } from "@/lib/social-api-error";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };
const validUserId = (value: unknown): value is string => typeof value === "string"
  && /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value);

export async function POST(request: Request, { params }: Ctx) {
  try {
    const [userId, { id: roomId }] = await Promise.all([currentRoomUserId(), params]);
    if (!userId) return roomError("로그인이 필요해요.", 401);
    if (!validRoomId(roomId)) return roomError("방을 찾을 수 없어요.", 404);
    const body = await request.json().catch(() => null) as { userId?: unknown } | null;
    const requestedId = body?.userId;
    if (!validUserId(requestedId) || requestedId === userId) return roomError("친구를 확인해 주세요.");
    const targetId = requestedId;
    const room = await liveContext(roomId, userId);
    if (!room) return roomError("이 방의 참가자만 친구를 추가할 수 있어요.", 403);
    const sql = roomDb();
    const result = await sql.begin(async tx => {
      const members = await tx`SELECT user_id FROM game_members WHERE room_id=${roomId} AND user_id IN (${userId},${targetId})`;
      if (members.length !== 2) return { error: "같은 방에 있는 회원만 친구로 추가할 수 있어요.", httpStatus: 404 as const };
      const blocked = await tx`SELECT 1 FROM user_blocks WHERE (blocker_id=${userId} AND blocked_id=${targetId}) OR (blocker_id=${targetId} AND blocked_id=${userId}) LIMIT 1`;
      if (blocked.length) return { error: "차단 관계에서는 친구 요청을 보낼 수 없어요.", httpStatus: 403 as const };
      const [low, high] = friendPair(userId, targetId);
      const [existing] = await tx<{ status: string; requested_by: string }[]>`SELECT status,requested_by FROM friendships WHERE user_low=${low} AND user_high=${high} LIMIT 1`;
      if (existing?.status === "accepted") return { status: "accepted" as const };
      if (existing?.status === "pending") return { status: existing.requested_by === userId ? "pending-outgoing" as const : "pending-incoming" as const };
      const now = Date.now();
      await tx`INSERT INTO friendships(user_low,user_high,requested_by,status,created_at)
        VALUES(${low},${high},${userId},'pending',${now}) ON CONFLICT(user_low,user_high)
        DO UPDATE SET requested_by=excluded.requested_by,status='pending',created_at=excluded.created_at,accepted_at=NULL`;
      await tx`INSERT INTO app_notifications(id,recipient_id,actor_id,kind,created_at)
        VALUES(${crypto.randomUUID()},${targetId},${userId},'friend_request',${now})`;
      return { status: "sent" as const };
    });
    if ("error" in result && result.error) return roomError(result.error, result.httpStatus);
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return socialApiError("room friend POST", error); }
}
