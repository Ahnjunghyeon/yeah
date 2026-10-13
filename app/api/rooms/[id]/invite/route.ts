import { currentRoomUserId } from "@/lib/current-room-user";
import { friendPair } from "@/lib/social";
import { socialApiError } from "@/lib/social-api-error";
import { roomDb, roomError, validRoomId } from "@/lib/rooms";

export const runtime = "nodejs";
export const preferredRegion = "icn1";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const [userId, { id }] = await Promise.all([currentRoomUserId(), params]);
    if (!userId) return roomError("로그인 후 친구를 초대할 수 있어요.", 401);
    if (!validRoomId(id)) return roomError("방을 찾을 수 없어요.", 404);
    const body = await request.json().catch(() => null) as { friendId?: unknown } | null;
    const friendId = body?.friendId;
    if (typeof friendId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(friendId) || friendId === userId) return roomError("초대할 친구를 선택해 주세요.");
    const sql = roomDb();
    const outcome = await sql.begin(async tx => {
      const [room] = await tx<{ host_user_id: string; status: string; test_mode: boolean; expires_at: string }[]>`SELECT host_user_id,status,test_mode,expires_at::text
        FROM game_rooms WHERE id=${id} FOR UPDATE`;
      if (!room || Number(room.expires_at) <= Date.now()) return "not-found";
      if (room.host_user_id !== userId) return "not-host";
      if (room.test_mode) return "test-room";
      if (room.status !== "waiting") return "started";
      const [low, high] = friendPair(userId, friendId);
      const friend = await tx`SELECT 1 FROM friendships WHERE user_low=${low} AND user_high=${high} AND status='accepted' LIMIT 1`;
      if (!friend.length) return "not-friend";
      const joined = await tx`SELECT 1 FROM game_members WHERE room_id=${id} AND user_id=${friendId} LIMIT 1`;
      if (joined.length) return "joined";
      const sent = await tx`SELECT 1 FROM app_notifications WHERE room_id=${id} AND recipient_id=${friendId} AND kind='room_invite' LIMIT 1`;
      if (sent.length) return "duplicate";
      await tx`INSERT INTO app_notifications(id,recipient_id,actor_id,room_id,kind,created_at)
        VALUES (${crypto.randomUUID()},${friendId},${userId},${id},'room_invite',${Date.now()})`;
      return "sent";
    });
    if (outcome === "not-found") return roomError("방을 찾을 수 없어요.", 404);
    if (outcome === "not-host") return roomError("방장만 친구를 초대할 수 있어요.", 403);
    if (outcome === "test-room") return roomError("혼자 테스트하는 방에는 친구를 초대할 수 없어요.", 403);
    if (outcome === "started") return roomError("시작 전 대기실에서 친구를 초대해 주세요.", 409);
    if (outcome === "not-friend") return roomError("친구로 등록한 사람만 초대할 수 있어요.", 403);
    if (outcome === "joined") return roomError("이미 방에 들어온 친구예요.", 409);
    if (outcome === "duplicate") return roomError("이미 초대한 친구예요.", 409);
    return Response.json({ sent: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return socialApiError("room invite POST", error); }
}
