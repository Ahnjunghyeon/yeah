import { randomInt } from "node:crypto";
import { currentUser } from "@/lib/current-user";
import { currentRoomUserId } from "@/lib/current-room-user";
import { safeStrokes } from "@/lib/game";
import { ensureProfile } from "@/lib/social";
import { socialApiError } from "@/lib/social-api-error";
import { advance, chooseRoomWords, DRAW_TIME, isFriend, nextRelay, RELAY_TIME, relayDrawingAllowed, relayTurn, ROOM_LIFETIME, roomDb, roomError, roomMembers, validRoomId, type RelayEntry, type Room } from "@/lib/rooms";
import { guessText } from "@/lib/rooms";
import { roomResponse } from "@/lib/room-state";

export const runtime = "nodejs";
export const preferredRegion = "icn1";
const headers = { "Cache-Control": "no-store" };
type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Ctx) {
  try {
    const [userId, { id }] = await Promise.all([currentRoomUserId(), params]);
    if (!userId) return roomError("로그인 후 게임에 참여할 수 있어요.", 401);
    if (!validRoomId(id)) return roomError("방을 찾을 수 없어요.", 404);
    return await roomResponse(id, userId);
  } catch (error) { return socialApiError("room GET", error); }
}

export async function POST(request: Request, { params }: Ctx) {
  try {
    const startedAt = performance.now();
    const [userId, { id }] = await Promise.all([currentRoomUserId(), params]);
    if (!userId) return roomError("로그인 후 게임에 참여할 수 있어요.", 401);
    if (!validRoomId(id)) return roomError("방을 찾을 수 없어요.", 404);
    if (Number(request.headers.get("content-length")) > 128_000) return roomError("입력 내용이 너무 커요.", 413);
    const body = await request.json().catch(() => null) as { action?: unknown; ready?: unknown; drawing?: unknown; drawingAspect?: unknown; targetId?: unknown; guess?: unknown } | null;
    if (!body || typeof body.action !== "string") return roomError("요청을 확인해 주세요.");
    const action = body.action;
    const drawing = action === "draw" || action === "relay_draw" ? safeStrokes(body.drawing) : null;
    if ((action === "draw" || action === "relay_draw") && !drawing?.length) return roomError("그림을 그려 주세요.");
    const aspect = action === "draw" || action === "relay_draw" ? Number(body.drawingAspect) : 500 / 340;
    if (!Number.isFinite(aspect) || aspect < .3 || aspect > 6) return roomError("그림 비율을 확인해 주세요.");
    const guess = action === "relay_guess" ? guessText(body.guess) : null;
    if (action === "relay_guess" && !guess) return roomError("떠오르는 단어를 입력해 주세요.");
    const sql = roomDb();
    const [existingProfile] = action === "join" ? await sql<{ nickname: string }[]>`SELECT nickname FROM user_profiles WHERE user_id=${userId}` : [];
    const profile = action === "join" ? existingProfile ?? await currentUser().then(user => user ? ensureProfile(user) : null) : null;
    const authDoneAt = performance.now();
    const outcome = await sql.begin(async tx => {
      const [room] = await tx<Room[]>`SELECT round_id,state_version::text,id,host_user_id,title,game_type,visibility,test_mode,status,seed_word,odd_word,odd_user_id,guesser_user_id,winner,
        phase_ends_at::text,turn_index,expires_at::text,created_at::text FROM game_rooms WHERE id=${id} FOR UPDATE`;
      if (!room || Number(room.expires_at) <= Date.now()) return { error: "방이 없거나 이용 시간이 지났어요.", status: 404 };
      if (room.test_mode && room.host_user_id !== userId) return { error: "테스트방은 만든 사람만 이용할 수 있어요.", status: 403 };
      if (room.visibility === "friends" && room.host_user_id !== userId && !await isFriend(tx, room.host_user_id, userId))
        return { error: "친구에게만 공개된 방이에요.", status: 403 };
      const members = await roomMembers(tx, id);
      const beforeAdvance = room.status;
      await advance(tx, room, members);
      if (beforeAdvance !== room.status && room.status === "finished") members.forEach(member => { member.ready = false; });
      const me = members.find(m => m.user_id === userId);
      if (action === "join") {
        if (room.status !== "waiting") return { error: "이미 시작한 방이에요.", status: 409 };
        if (me) return { ok: true };
        if (members.length >= 8) return { error: "이 방은 최대 8명까지 참여할 수 있어요.", status: 409 };
        if (!profile) return { error: "로그인 정보를 다시 확인해 주세요.", status: 401 };
        await tx`INSERT INTO game_members(room_id,user_id,nickname,joined_at) VALUES (${id},${userId},${profile.nickname},${Date.now()})`;
        return { ok: true };
      }
      if (!me) return { error: "이 방의 참가자가 아니에요.", status: 403 };
      if (action === "ready") {
        if ((room.status !== "waiting" && room.status !== "finished") || typeof body.ready !== "boolean") return { error: "대기 중이거나 게임이 끝난 뒤 준비할 수 있어요.", status: 409 };
        await tx`UPDATE game_members SET ready=${body.ready} WHERE room_id=${id} AND user_id=${userId}`;
        const [version]=await tx`SELECT state_version::text FROM game_rooms WHERE id=${id}`;
        return { ok: true, stateVersion:Number(version.state_version) };
      }
      if (action === "leave") {
        if (room.status === "waiting") {
          if (room.host_user_id === userId) await tx`DELETE FROM game_rooms WHERE id=${id}`;
          else await tx`DELETE FROM game_members WHERE room_id=${id} AND user_id=${userId}`;
        } else if (room.status === "drawing" || room.status === "voting" || room.status === "relay") {
          // Cancel the current round cleanly; remaining participants return to the lobby.
          await tx`DELETE FROM game_members WHERE room_id=${id} AND user_id=${userId}`;
          const [nextHost] = await tx<{ user_id: string }[]>`SELECT user_id FROM game_members WHERE room_id=${id} ORDER BY joined_at,user_id LIMIT 1`;
          if (!nextHost) {
            await tx`DELETE FROM game_rooms WHERE id=${id}`;
            return { left: true };
          }
          await tx`DELETE FROM room_live_drawings WHERE room_id=${id}`;
          await tx`DELETE FROM relay_entries WHERE room_id=${id}`;
          await tx`UPDATE game_members SET ready=false,drawing=NULL,drawing_aspect=${500 / 340},vote_for=NULL WHERE room_id=${id}`;
          if (room.test_mode) await tx`UPDATE room_test_bots SET ready=false,drawing=NULL,drawing_aspect=${500 / 340},vote_for=NULL WHERE room_id=${id}`;
          await tx`UPDATE game_rooms SET host_user_id=${room.host_user_id === userId ? nextHost.user_id : room.host_user_id},status='waiting',seed_word='',odd_word=NULL,odd_user_id=NULL,guesser_user_id=NULL,winner=NULL,phase_ends_at=NULL,turn_index=0,bot_run_until=0,expires_at=${Date.now() + ROOM_LIFETIME} WHERE id=${id}`;
        } else {
          await tx`DELETE FROM game_members WHERE room_id=${id} AND user_id=${userId}`;
          if (room.host_user_id === userId) {
            const [nextHost] = await tx<{ user_id: string }[]>`SELECT user_id FROM game_members WHERE room_id=${id} ORDER BY joined_at,user_id LIMIT 1`;
            if (nextHost) await tx`UPDATE game_rooms SET host_user_id=${nextHost.user_id} WHERE id=${id}`;
            else await tx`DELETE FROM game_rooms WHERE id=${id}`;
          }
        }
        return { left: true };
      }
      if (action === "close") {
        if (room.host_user_id !== userId) return { error: "방장만 방을 닫을 수 있어요.", status: 403 };
        if (room.status === "drawing" || room.status === "voting" || room.status === "relay") return { error: "게임 진행 중에는 방을 닫을 수 없어요. 나가면 현재 판은 종료돼요.", status: 409 };
        await tx`DELETE FROM game_rooms WHERE id=${id}`;
        return { left: true };
      }
      if (action === "replay") {
        if (room.host_user_id !== userId || room.status !== "finished") return { error: "방장만 게임이 끝난 뒤 다시 시작할 수 있어요.", status: 403 };
        // Keep the last guesser for round-robin assignment; clear only this round's data.
        await tx`DELETE FROM room_live_drawings WHERE room_id=${id}`;
        await tx`DELETE FROM relay_entries WHERE room_id=${id}`;
        await tx`UPDATE game_members SET ready=false,drawing=NULL,drawing_aspect=${500 / 340},vote_for=NULL WHERE room_id=${id}`;
        if (room.test_mode) await tx`UPDATE room_test_bots SET ready=false,drawing=NULL,drawing_aspect=${500 / 340},vote_for=NULL WHERE room_id=${id}`;
        await tx`UPDATE game_rooms SET round_id=gen_random_uuid(),status='waiting',seed_word='',odd_word=NULL,
          odd_user_id=NULL,winner=NULL,phase_ends_at=NULL,turn_index=0,expires_at=${Date.now() + ROOM_LIFETIME} WHERE id=${id}`;
        return { ok: true };
      }
      if (action === "start") {
        if ((room.status !== "waiting" && room.status !== "finished") || room.host_user_id !== userId) return { error: "방장만 게임을 시작할 수 있어요.", status: 403 };
        if (members.length < 3 || !members.every(m => m.ready)) return { error: "세 명 이상 모여 모두 준비하면 시작할 수 있어요.", status: 409 };
        const nextStatus = room.game_type === "mafia" ? "drawing" : "relay";
        const odd = room.game_type === "mafia" ? members[randomInt(members.length)].user_id : null;
        // First game is random; later games cycle through the same seats so everyone guesses once.
        const lastGuesserIndex = members.findIndex(m => m.user_id === room.guesser_user_id);
        const guesser = room.game_type === "relay"
          ? members[lastGuesserIndex < 0 ? randomInt(members.length) : (lastGuesserIndex + 1) % members.length].user_id : null;
        // Pick when the round actually starts; every real participant shares the history.
        const [newSeed, newOdd] = await chooseRoomWords(tx, members.filter(member => !member.is_bot).map(member => member.user_id));
        if (room.status === "finished") {
          await tx`DELETE FROM relay_entries WHERE room_id=${id}`;
          await tx`UPDATE game_members SET ready=false,drawing=NULL,drawing_aspect=${500 / 340},vote_for=NULL WHERE room_id=${id}`;
          if (room.test_mode) await tx`UPDATE room_test_bots SET ready=false,drawing=NULL,drawing_aspect=${500 / 340},vote_for=NULL WHERE room_id=${id}`;
        }
        await tx`DELETE FROM room_live_drawings WHERE room_id=${id}`;
        const ends = Date.now() + (room.game_type === "mafia" ? DRAW_TIME : RELAY_TIME);
        await tx`UPDATE game_rooms SET round_id=gen_random_uuid(),bot_run_until=0,status=${nextStatus},seed_word=${newSeed},odd_word=${room.game_type === "mafia" ? newOdd : null},
          odd_user_id=${odd},guesser_user_id=${guesser},winner=NULL,phase_ends_at=${ends},turn_index=0,expires_at=${Date.now() + ROOM_LIFETIME} WHERE id=${id}`;
        return { ok: true };
      }
      if (action === "draw") {
        if (room.game_type !== "mafia" || room.status !== "drawing") return { error: "그림 제출 시간이 아니에요.", status: 409 };
        if (me.drawing !== null) return { error: "이미 그림을 냈어요.", status: 409 };
        await tx`UPDATE game_members SET drawing=${JSON.stringify(drawing)},drawing_aspect=${aspect} WHERE room_id=${id} AND user_id=${userId}`;
        members.find(m => m.user_id === userId)!.drawing = JSON.stringify(drawing);
        await advance(tx, room, members);
        return { ok: true };
      }
      if (action === "vote") {
        if (room.game_type !== "mafia" || room.status !== "voting") return { error: "투표 시간이 아니에요.", status: 409 };
        const targetId = typeof body.targetId === "string" ? body.targetId : "";
        if (targetId === userId || !members.some(m => m.user_id === targetId)) return { error: "다른 참가자를 골라 주세요.", status: 400 };
        if (me.vote_for !== null) return { error: "이미 투표했어요.", status: 409 };
        await tx`UPDATE game_members SET vote_for=${targetId} WHERE room_id=${id} AND user_id=${userId}`;
        me.vote_for = targetId;
        await advance(tx, room, members);
        return { ok: true };
      }
      if (action === "relay_draw" || action === "relay_guess") {
        if (room.game_type !== "relay" || room.status !== "relay") return { error: "지금은 차례가 아니에요.", status: 409 };
        if (relayTurn(room, members)?.user_id !== userId) return { error: "친구 차례가 끝날 때까지 기다려 주세요.", status: 403 };
        if ((room.turn_index < members.length - 1) !== (action === "relay_draw")) return { error: "이번 차례의 입력을 확인해 주세요.", status: 400 };
        if (action === "relay_draw") {
          const [previous] = await tx<RelayEntry[]>`SELECT drawing,drawing_aspect FROM relay_entries WHERE room_id=${id} AND kind='drawing' AND turn_index<${room.turn_index} ORDER BY turn_index DESC LIMIT 1`;
          const base = previous?.drawing ? safeStrokes(JSON.parse(previous.drawing)) : [];
          if (!base || !drawing || !relayDrawingAllowed(base, drawing, members.length - 1)) return { error: "앞사람의 그림을 유지하며 내 차례에 새 선을 추가해 주세요.", status: 400 };
          if (base.length && Math.abs(aspect - previous.drawing_aspect) > .00001) return { error: "앞사람의 그림 비율을 바꿀 수 없어요.", status: 400 };
        }
        await tx`INSERT INTO relay_entries(room_id,turn_index,user_id,kind,word,drawing,drawing_aspect,created_at)
          VALUES (${id},${room.turn_index},${userId},${action === "relay_draw" ? "drawing" : "guess"},${guess},${drawing ? JSON.stringify(drawing) : null},${aspect},${Date.now()})`;
        await nextRelay(tx, room, members);
        return { ok: true };
      }
      return { error: "지원하지 않는 동작이에요.", status: 400 };
    });
    if ("error" in outcome && outcome.error) return roomError(outcome.error, outcome.status || 400);
    const mutationDoneAt = performance.now();
    const timing = () => `auth;dur=${(authDoneAt - startedAt).toFixed(1)}, db;dur=${(mutationDoneAt - authDoneAt).toFixed(1)}, view;dur=${(performance.now() - mutationDoneAt).toFixed(1)}`;
    if (outcome.left) return Response.json(outcome, { headers: { ...headers, "Server-Timing": timing() } });
    if (action === "ready") return Response.json({ ok: true, ready: body.ready, stateVersion: outcome.stateVersion }, { headers: { ...headers, "Server-Timing": timing() } });
    const detail = await roomResponse(id, userId);
    if (!detail.ok) return detail;
    const latestRoom = await detail.json();
    return Response.json({ ...outcome, room: latestRoom }, { headers: { ...headers, "Server-Timing": timing() } });
  } catch (error) { return socialApiError("room POST", error); }
}
