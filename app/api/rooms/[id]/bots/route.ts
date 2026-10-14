import { currentRoomUserId } from "@/lib/current-room-user";
import { safeStrokes } from "@/lib/game";
import { socialApiError } from "@/lib/social-api-error";
import { testBotStrokes } from "@/lib/test-bot-art";
import { advance, nextRelay, relayTurn, roomDb, roomError, roomMembers, validRoomId, type RelayEntry, type Room } from "@/lib/rooms";
import { persistLiveFrame } from "@/lib/room-live";
import { artTopic } from "@/lib/room-protocol";
import { roomResponse } from "@/lib/room-state";

export const runtime = "nodejs";
export const preferredRegion = "icn1";
type Ctx = { params: Promise<{ id: string }> };
const noStore = { "Cache-Control": "no-store" };

export async function POST(request: Request, { params }: Ctx) {
  try {
    const [userId, { id }] = await Promise.all([currentRoomUserId(), params]);
    if (!userId) return roomError("로그인 후 테스트할 수 있어요.", 401);
    if (!validRoomId(id)) return roomError("방을 찾을 수 없어요.", 404);
    if (Number(request.headers.get("content-length")) > 1024) return roomError("요청이 너무 커요.", 413);
    const body = await request.json().catch(() => null) as { action?: unknown; botId?: unknown; ready?: unknown } | null;
    if (!body || !["add", "remove", "ready", "step"].includes(String(body.action))) return roomError("봇 동작을 확인해 주세요.");
    const sql = roomDb();
    const action = body.action;
    const outcome = await sql.begin(async tx => {
      const [room] = await tx<Room[]>`SELECT round_id,state_version::text,id,host_user_id,title,game_type,visibility,test_mode,status,seed_word,odd_word,
        odd_user_id,guesser_user_id,winner,phase_ends_at::text,turn_index,expires_at::text,created_at::text
        FROM game_rooms WHERE id=${id} FOR UPDATE`;
      if (!room || !room.test_mode || room.host_user_id !== userId || Number(room.expires_at) <= Date.now())
        return { error: "본인의 테스트방에서만 봇을 조작할 수 있어요.", status: 403 };
      const members = await roomMembers(tx, id);
      const bots = members.filter(m => m.is_bot);
      if (action === "add") {
        if (room.status !== "waiting" || members.length >= 8) return { error: "대기 중인 방에는 최대 8명까지 들어올 수 있어요.", status: 409 };
        const freeNumber = Array.from({length:7},(_,i)=>i+1).find(n=>!bots.some(b=>b.nickname===`그림봇 ${n}`)) ?? bots.length+1;
        const nickname = `그림봇 ${freeNumber}`;
        await tx`INSERT INTO room_test_bots(room_id,nickname,joined_at) VALUES (${id},${nickname},${Date.now() + bots.length + 1})`;
        return { ok: true };
      }
      const botId = typeof body.botId === "string" ? body.botId : "";
      if (action === "remove") {
        if (room.status !== "waiting" || !bots.some(b => b.user_id === botId)) return { error: "대기 중인 봇만 뺄 수 있어요.", status: 409 };
        await tx`DELETE FROM room_test_bots WHERE room_id=${id} AND bot_id=${botId}`;
        return { ok: true };
      }
      if (action === "ready") {
        if ((room.status !== "waiting" && room.status !== "finished") || typeof body.ready !== "boolean")
          return { error: "대기 중이거나 게임이 끝난 뒤 준비할 수 있어요.", status: 409 };
        // One control readies all test bots, while the player's own ready button stays independent.
        await tx`UPDATE room_test_bots SET ready=${body.ready} WHERE room_id=${id}`;
        return { ok: true };
      }
      if (action !== "step") return { error: "지원하지 않는 동작이에요.", status: 400 };
      if (room.status === "drawing" || room.status === "relay") {
        const claimed=await tx`UPDATE game_rooms SET bot_run_until=${Date.now()+12000} WHERE id=${id} AND bot_run_until<${Date.now()} RETURNING id`;
        if (!claimed.length) return { idle:true };
      }
      if (room.status === "drawing") {
        // Wait until the real player has submitted, so they can watch bot strokes arrive.
        const me = members.find(m => m.user_id === userId);
        const bot = bots.find(b => b.drawing === null);
        if (!me?.drawing || !bot) { await tx`UPDATE game_rooms SET bot_run_until=0 WHERE id=${id}`; return { idle:true }; }
        const drawing = testBotStrokes(bot.user_id === room.odd_user_id ? room.odd_word ?? room.seed_word : room.seed_word, bots.indexOf(bot));
        return { draw: { botId: bot.user_id, drawing, aspect: 500 / 340, roomStatus: "drawing", roundId: room.round_id, turnIndex: room.turn_index } };
      }
      if (room.status === "voting") {
        if (!members.find(m => m.user_id === userId)?.vote_for) return { idle: true };
        const bot = bots.find(b => b.vote_for === null);
        if (!bot) return { idle: true };
        const target = members.find(m => m.user_id === room.odd_user_id && m.user_id !== bot.user_id)
          ?? members.find(m => m.user_id !== bot.user_id);
        if (!target) return { idle: true };
        await tx`UPDATE room_test_bots SET vote_for=${target.user_id} WHERE room_id=${id} AND bot_id=${bot.user_id}`;
        bot.vote_for = target.user_id;
        await advance(tx, room, members);
        return { ok: true };
      }
      if (room.status === "relay") {
        const bot = relayTurn(room, members);
        if (!bot?.is_bot) { await tx`UPDATE game_rooms SET bot_run_until=0 WHERE id=${id}`; return { idle:true }; }
        const last = room.turn_index >= members.length - 1;
        if (last) {
          await tx`INSERT INTO relay_entries(room_id,turn_index,user_id,bot_id,kind,word,created_at)
            VALUES (${id},${room.turn_index},${userId},${bot.user_id},'guess',${room.seed_word},${Date.now()})`;
          await nextRelay(tx, room, members);
          return { ok: true };
        }
        const [previous] = await tx<RelayEntry[]>`SELECT drawing,drawing_aspect FROM relay_entries WHERE room_id=${id} AND kind='drawing'
          AND turn_index<${room.turn_index} ORDER BY turn_index DESC LIMIT 1`;
        const base = previous?.drawing ? safeStrokes(JSON.parse(previous.drawing)) ?? [] : [];
        const drawing = testBotStrokes(room.seed_word, bots.indexOf(bot), base);
        return { draw: { botId: bot.user_id, drawing, aspect: previous?.drawing_aspect ?? 500 / 340,
          roomStatus: "relay", roundId: room.round_id, turnIndex: room.turn_index } };
      }
      return { idle: true };
    });
    if ("error" in outcome && outcome.error) return roomError(outcome.error, outcome.status || 400);
    if ("draw" in outcome && outcome.draw) {
      const { botId, drawing, aspect, roomStatus, roundId, turnIndex } = outcome.draw;
      const baseline = roomStatus === "relay" ? drawing.slice(0, -3) : [];
      const topic=artTopic(id,roundId,turnIndex);
      // A bounded checkpoint remains available even when Realtime is unavailable.
      for (let index = baseline.length; index < drawing.length; index++) {
        for (const fraction of [.5,1]) {
          const complete=fraction===1;
          const frame={userId:botId,roundId,turnIndex,version:Date.now()*1000,
            strokes:drawing.slice(0,complete?index+1:index),
            active:complete?null:{...drawing[index],points:drawing[index].points.slice(0,Math.max(1,Math.ceil(drawing[index].points.length*fraction)))},aspect};
          await persistLiveFrame(sql,id,frame);
          try { await sql`SELECT realtime.send(${sql.json(frame)},'snapshot',${topic},true)`; }
          catch(error){ console.warn("Bot art Broadcast unavailable; checkpoint retained", error instanceof Error ? error.message : "unknown"); }
          await new Promise(resolve=>setTimeout(resolve,350));
        }
      }
      await sql.begin(async tx => {
        const [room] = await tx<Room[]>`SELECT round_id,state_version::text,id,host_user_id,title,game_type,visibility,test_mode,status,seed_word,odd_word,
          odd_user_id,guesser_user_id,winner,phase_ends_at::text,turn_index,expires_at::text,created_at::text
          FROM game_rooms WHERE id=${id} FOR UPDATE`;
        if (!room || !room.test_mode || room.host_user_id !== userId || room.status !== roomStatus
          || room.round_id !== roundId || room.turn_index !== turnIndex) return;
        await tx`UPDATE game_rooms SET bot_run_until=0 WHERE id=${id}`;
        const members = await roomMembers(tx, id);
        if (roomStatus === "drawing") {
          const bot = members.find(m => m.user_id === botId && m.is_bot);
          if (!bot || bot.drawing !== null) return;
          await tx`UPDATE room_test_bots SET drawing=${JSON.stringify(drawing)},drawing_aspect=${aspect} WHERE room_id=${id} AND bot_id=${botId}`;
          bot.drawing = JSON.stringify(drawing);
          await advance(tx, room, members);
        } else {
          if (relayTurn(room, members)?.user_id !== botId) return;
          await tx`INSERT INTO relay_entries(room_id,turn_index,user_id,bot_id,kind,drawing,drawing_aspect,created_at)
            VALUES (${id},${room.turn_index},${userId},${botId},'drawing',${JSON.stringify(drawing)},${aspect},${Date.now()})`;
          await nextRelay(tx, room, members);
        }
      });
    }
    if ("idle" in outcome) return Response.json({ idle: true }, { headers: noStore });
    const response = await roomResponse(id, userId);
    if (!response.ok) return response;
    return Response.json({ ok: true, room: await response.json() }, { headers: noStore });
  } catch (error) { return socialApiError("room bots POST", error); }
}
