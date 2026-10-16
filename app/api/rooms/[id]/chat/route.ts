import { randomUUID } from "node:crypto";
import { currentRoomUserId } from "@/lib/current-room-user";
import { liveContext } from "@/lib/room-live";
import { roomChatTopic, type RoomChatKind } from "@/lib/room-protocol";
import { roomDb, roomError, validRoomId } from "@/lib/rooms";
import { socialApiError } from "@/lib/social-api-error";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };
const headers = { "Cache-Control": "no-store" };
const historyUnavailable = (error: unknown) => !!error && typeof error === "object"
  && "code" in error && error.code === "42P01";

export async function GET(request: Request, { params }: Ctx) {
  try {
    const [userId, { id }] = await Promise.all([currentRoomUserId(), params]);
    if (!userId) return roomError("로그인 후 채팅할 수 있어요.", 401);
    if (!validRoomId(id)) return roomError("방을 찾을 수 없어요.", 404);
    const url = new URL(request.url);
    const kind = url.searchParams.get("kind");
    const roundId = url.searchParams.get("roundId");
    const room = await liveContext(id, userId);
    if (!room) return roomError("참여한 방에서만 채팅할 수 있어요.", 403);
    if (!roundId || roundId !== room.round_id || !kind
      || !(kind === "lobby" && room.status === "waiting"
        || kind === "mafia" && room.game_type === "mafia" && (room.status === "voting" || room.status === "drawing" && room.own_drawing !== null)
        || kind === "relay" && room.game_type === "relay" && room.status === "relay" && room.guesser_user_id !== userId
        || kind === "result" && room.status === "finished"))
      return roomError("현재 채팅 기록을 볼 수 없어요.", 403);
    if (kind === "relay") {
      const [count] = await roomDb()<Array<{ total: number }>>`SELECT
        ((SELECT COUNT(*) FROM game_members WHERE room_id=${id})+
         (SELECT COUNT(*) FROM room_test_bots WHERE room_id=${id}))::int AS total`;
      if (room.turn_index !== count.total - 1) return roomError("현재 채팅 기록을 볼 수 없어요.", 403);
    }
    try {
      const messages = await roomDb()<Array<{ id: string; userId: string; text: string; roundId: string; turnIndex: number; kind: string; createdAt: number }>>`
        SELECT id::text AS id,user_id::text AS "userId",text,round_id::text AS "roundId",
          turn_index AS "turnIndex",kind,created_at AS "createdAt"
        FROM (SELECT * FROM room_chat_messages WHERE room_id=${id} AND round_id=${roundId}::uuid
          AND kind=${kind} ORDER BY created_at DESC LIMIT 40) recent ORDER BY created_at,id`;
      return Response.json({ messages }, { headers });
    } catch (error) {
      if (historyUnavailable(error)) return Response.json({ messages: [] }, { headers });
      throw error;
    }
  } catch (error) { return socialApiError("room chat GET", error); }
}

export async function POST(request: Request, { params }: Ctx) {
  try {
    const [userId, { id }] = await Promise.all([currentRoomUserId(), params]);
    if (!userId) return roomError("로그인 후 채팅할 수 있어요.", 401);
    if (!validRoomId(id)) return roomError("방을 찾을 수 없어요.", 404);
    if (Number(request.headers.get("content-length")) > 1024) return roomError("메시지가 너무 길어요.", 413);
    const body = await request.json().catch(() => null) as { text?: unknown; roundId?: unknown; kind?: unknown; typing?: unknown; clientId?: unknown } | null;
    const typing = body?.typing === true;
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    if (!typing && (!text || text.length > 140 || /[\p{Cc}\p{Cf}]/u.test(text))) return roomError("140자 이내로 입력해 주세요.");
    if (!["lobby", "mafia", "relay", "result"].includes(String(body?.kind))) return roomError("채팅 단계를 확인해 주세요.");
    const room = await liveContext(id, userId);
    if (!room) return roomError("참여한 방에서만 채팅할 수 있어요.", 403);
    if (body?.roundId !== room.round_id) return roomError("새 게임이 시작됐어요. 다시 입력해 주세요.", 409);

    const kind = body.kind as RoomChatKind;
    const allowed = kind === "lobby" && room.status === "waiting"
      || kind === "mafia" && room.game_type === "mafia" && (room.status === "voting" || room.status === "drawing" && room.own_drawing !== null)
      || kind === "result" && room.status === "finished"
      || kind === "relay" && room.game_type === "relay" && room.status === "relay"
        && room.guesser_user_id !== userId && await (async () => {
          const [count] = await roomDb()<{ total: number }[]>`SELECT
            ((SELECT COUNT(*) FROM game_members WHERE room_id=${id})+
             (SELECT COUNT(*) FROM room_test_bots WHERE room_id=${id}))::int AS total`;
          return room.turn_index === count.total - 1;
        })();
    if (!allowed) return roomError("지금은 채팅할 수 없는 단계예요.", 403);

    const sql = roomDb();
    if (typing) {
      await sql`SELECT realtime.send(${sql.json({ userId, roundId: room.round_id, turnIndex: room.turn_index, kind })},'typing',${roomChatTopic(id, room.round_id, kind)},true)`;
      return Response.json({ ok: true }, { headers });
    }
    const clientId = typeof body?.clientId === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.clientId)
      ? body.clientId : randomUUID();
    try {
      const [existing] = await sql<Array<{ id: string; userId: string; text: string; roundId: string; turnIndex: number; kind: string; createdAt: number }>>`
        SELECT id::text AS id,user_id::text AS "userId",text,round_id::text AS "roundId",
          turn_index AS "turnIndex",kind,created_at AS "createdAt" FROM room_chat_messages
        WHERE id=${clientId}::uuid AND room_id=${id} AND user_id=${userId}::uuid`;
      if (existing) return Response.json({ message: existing }, { headers });
    } catch (error) { if (!historyUnavailable(error)) throw error; }
    const now = Date.now();
    const admitted = await sql`INSERT INTO room_chat_cooldowns(room_id,user_id,last_sent_at)
      VALUES (${id},${userId},${now}) ON CONFLICT(room_id,user_id)
      DO UPDATE SET last_sent_at=excluded.last_sent_at
      WHERE room_chat_cooldowns.last_sent_at <= ${now - 800} RETURNING room_id`;
    if (!admitted.length) return roomError("잠깐만요. 메시지는 잠시 간격을 두고 보내 주세요.", 429);

    const message = { id: clientId, userId, text, roundId: room.round_id, turnIndex: room.turn_index, kind, createdAt: now };
    try {
      await sql`INSERT INTO room_chat_messages(id,room_id,round_id,turn_index,user_id,kind,text,created_at)
        VALUES (${clientId}::uuid,${id},${room.round_id}::uuid,${room.turn_index},${userId}::uuid,${kind},${text},${now})`;
    } catch (error) { if (!historyUnavailable(error)) throw error; }
    // Once persisted, a transient broadcast error must not mark a delivered
    // message as failed. Peers recover it from the bounded history endpoint.
    try { await sql`SELECT realtime.send(${sql.json(message)},'message',${roomChatTopic(id, room.round_id, kind)},true)`; }
    catch (error) { console.warn("Room chat broadcast delayed", error); }
    return Response.json({ message }, { headers });
  } catch (error) { return socialApiError("room chat POST", error); }
}
