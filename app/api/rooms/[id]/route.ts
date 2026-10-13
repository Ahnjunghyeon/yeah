import { randomInt } from "node:crypto";
import type { TransactionSql } from "postgres";
import { currentUser } from "@/lib/current-user";
import { safeStrokes } from "@/lib/game";
import { ensureProfile, friendPair } from "@/lib/social";
import { socialApiError } from "@/lib/social-api-error";
import { advance, DRAW_TIME, isFriend, RELAY_TIME, roomDb, roomError, validRoomId, type Member, type RelayEntry, type Room } from "@/lib/rooms";
import { guessText } from "@/lib/rooms";

export const runtime = "nodejs";
export const preferredRegion = "icn1";
const headers = { "Cache-Control": "no-store" };
type Ctx = { params: Promise<{ id: string }> };

async function membersFor(tx: TransactionSql, id: string) {
  return tx<Member[]>`SELECT user_id,nickname,ready,drawing,drawing_aspect,vote_for,joined_at::text
    FROM game_members WHERE room_id=${id} ORDER BY joined_at,user_id`;
}

async function nextRelay(tx: TransactionSql, room: Room, members: Member[]) {
  const next = room.turn_index + 1;
  if (next >= members.length) {
    room.status = "finished"; room.phase_ends_at = null;
    await tx`UPDATE game_rooms SET status='finished',phase_ends_at=NULL WHERE id=${room.id}`;
  } else {
    room.turn_index = next; room.phase_ends_at = String(Date.now() + RELAY_TIME);
    await tx`UPDATE game_rooms SET turn_index=${next},phase_ends_at=${room.phase_ends_at} WHERE id=${room.id}`;
  }
}

export async function GET(_request: Request, { params }: Ctx) {
  try {
    const user = await currentUser();
    if (!user) return roomError("로그인 후 게임에 참여할 수 있어요.", 401);
    const { id } = await params;
    if (!validRoomId(id)) return roomError("방을 찾을 수 없어요.", 404);
    const sql = roomDb();
    let [room] = await sql<Room[]>`SELECT id,host_user_id,title,game_type,visibility,status,seed_word,odd_word,odd_user_id,winner,
      phase_ends_at::text,turn_index,expires_at::text,created_at::text FROM game_rooms WHERE id=${id}`;
    if (!room || Number(room.expires_at) <= Date.now()) return roomError("방이 없거나 이용 시간이 지났어요.", 404);
    if (room.visibility === "friends" && room.host_user_id !== user.id) {
      const [low, high] = friendPair(room.host_user_id, user.id);
      const accepted = await sql`SELECT 1 FROM friendships WHERE user_low=${low} AND user_high=${high} AND status='accepted' LIMIT 1`;
      if (!accepted.length) return roomError("친구에게만 공개된 방이에요.", 403);
    }
    if ((room.status === "drawing" || room.status === "voting" || room.status === "relay") && Number(room.phase_ends_at) <= Date.now()) {
      await sql.begin(async tx => {
        const [locked] = await tx<Room[]>`SELECT id,host_user_id,title,game_type,visibility,status,seed_word,odd_word,odd_user_id,winner,
          phase_ends_at::text,turn_index,expires_at::text,created_at::text FROM game_rooms WHERE id=${id} FOR UPDATE`;
        if (locked && locked.status !== "finished") await advance(tx, locked, await membersFor(tx, id));
      });
      [room] = await sql<Room[]>`SELECT id,host_user_id,title,game_type,visibility,status,seed_word,odd_word,odd_user_id,winner,
        phase_ends_at::text,turn_index,expires_at::text,created_at::text FROM game_rooms WHERE id=${id}`;
      if (!room) return roomError("방을 찾을 수 없어요.", 404);
    }
    const members = await sql<Member[]>`SELECT user_id,nickname,ready,drawing,drawing_aspect,vote_for,joined_at::text
      FROM game_members WHERE room_id=${id} ORDER BY joined_at,user_id`;
    const me = members.find(m => m.user_id === user.id);
    if (!me && room.status !== "waiting") return roomError("이미 시작한 방이에요.", 403);
    const showDrawings = room.status === "voting" || room.status === "finished";
    const entries = room.game_type === "relay" && me && room.status !== "waiting"
      ? await sql<RelayEntry[]>`SELECT turn_index,user_id,kind,word,drawing,drawing_aspect FROM relay_entries WHERE room_id=${id} ORDER BY turn_index`
      : [];
    const turnMember = room.status === "relay" ? members[room.turn_index] : null;
    const activeTurn = room.status === "relay" && turnMember?.user_id === user.id;
    const previousGuess = [...entries].reverse().find(e => e.kind === "guess" && e.word)?.word;
    const previousDrawing = [...entries].reverse().find(e => e.kind === "drawing" && e.drawing);
    return Response.json({
      id, title: room.title, gameType: room.game_type, visibility: room.visibility, status: room.status,
      phaseEndsAt: room.phase_ends_at ? Number(room.phase_ends_at) : null, turnIndex: room.turn_index,
      memberCount: members.length, turnName: turnMember?.nickname ?? null,
      winner: room.status === "finished" ? room.winner : null,
      oddUserId: room.status === "finished" ? room.odd_user_id : null,
      commonWord: room.status === "finished" ? room.seed_word : null,
      oddWord: room.status === "finished" ? room.odd_word : null,
      me: me ? { id: user.id, nickname: me.nickname, ready: me.ready, isHost: room.host_user_id === user.id,
        submitted: me.drawing !== null, voted: me.vote_for !== null,
        word: room.game_type === "mafia" && (room.status === "drawing" || room.status === "voting") ? (user.id === room.odd_user_id ? room.odd_word : room.seed_word) : null } : null,
      canJoin: room.status === "waiting" && !me && members.length < 8,
      members: members.map(m => ({ id: m.user_id, nickname: m.nickname, ready: m.ready, submitted: m.drawing !== null, voted: m.vote_for !== null,
        drawing: showDrawings && m.drawing ? JSON.parse(m.drawing) : null,
        drawingAspect: showDrawings ? m.drawing_aspect : null, voteFor: room.status === "finished" ? m.vote_for : null })),
      relay: room.game_type === "relay" ? {
        currentKind: room.status === "relay" ? (room.turn_index % 2 === 0 ? "drawing" : "guess") : null,
        myTurn: activeTurn,
        promptWord: activeTurn && room.turn_index % 2 === 0 ? (previousGuess || room.seed_word) : null,
        promptDrawing: activeTurn && room.turn_index % 2 === 1 && previousDrawing?.drawing ? JSON.parse(previousDrawing.drawing) : null,
        promptAspect: activeTurn && room.turn_index % 2 === 1 ? previousDrawing?.drawing_aspect ?? null : null,
        seedWord: room.status === "finished" ? room.seed_word : null,
        entries: room.status === "finished" ? entries.map(e => ({ turnIndex: e.turn_index, userId: e.user_id, kind: e.kind,
          word: e.word, drawing: e.drawing ? JSON.parse(e.drawing) : null, drawingAspect: e.drawing_aspect })) : null,
      } : null,
    }, { headers });
  } catch (error) { return socialApiError("room GET", error); }
}

export async function POST(request: Request, { params }: Ctx) {
  try {
    const user = await currentUser();
    if (!user) return roomError("로그인 후 게임에 참여할 수 있어요.", 401);
    const { id } = await params;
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
    const profile = action === "join" ? await ensureProfile(user) : null;
    const sql = roomDb();
    const outcome = await sql.begin(async tx => {
      const [room] = await tx<Room[]>`SELECT id,host_user_id,title,game_type,visibility,status,seed_word,odd_word,odd_user_id,winner,
        phase_ends_at::text,turn_index,expires_at::text,created_at::text FROM game_rooms WHERE id=${id} FOR UPDATE`;
      if (!room || Number(room.expires_at) <= Date.now()) return { error: "방이 없거나 이용 시간이 지났어요.", status: 404 };
      if (room.visibility === "friends" && room.host_user_id !== user.id && !await isFriend(tx, room.host_user_id, user.id))
        return { error: "친구에게만 공개된 방이에요.", status: 403 };
      const members = await membersFor(tx, id);
      await advance(tx, room, members);
      const me = members.find(m => m.user_id === user.id);
      if (action === "join") {
        if (room.status !== "waiting") return { error: "이미 시작한 방이에요.", status: 409 };
        if (me) return { ok: true };
        if (members.length >= 8) return { error: "이 방은 최대 8명까지 참여할 수 있어요.", status: 409 };
        await tx`INSERT INTO game_members(room_id,user_id,nickname,joined_at) VALUES (${id},${user.id},${profile!.nickname},${Date.now()})`;
        return { ok: true };
      }
      if (!me) return { error: "이 방의 참가자가 아니에요.", status: 403 };
      if (action === "ready") {
        if (room.status !== "waiting" || typeof body.ready !== "boolean") return { error: "대기 중에만 준비 상태를 바꿀 수 있어요.", status: 409 };
        await tx`UPDATE game_members SET ready=${body.ready} WHERE room_id=${id} AND user_id=${user.id}`;
        return { ok: true };
      }
      if (action === "leave") {
        if (room.status !== "waiting") return { error: "시작한 게임에서는 방을 나갈 수 없어요.", status: 409 };
        if (room.host_user_id === user.id) await tx`DELETE FROM game_rooms WHERE id=${id}`;
        else await tx`DELETE FROM game_members WHERE room_id=${id} AND user_id=${user.id}`;
        return { left: true };
      }
      if (action === "close") {
        if (room.host_user_id !== user.id) return { error: "방장만 방을 닫을 수 있어요.", status: 403 };
        await tx`DELETE FROM game_rooms WHERE id=${id}`;
        return { left: true };
      }
      if (action === "start") {
        if (room.status !== "waiting" || room.host_user_id !== user.id) return { error: "방장만 대기 중인 방을 시작할 수 있어요.", status: 403 };
        if (members.length < 3 || !members.every(m => m.ready)) return { error: "세 명 이상 모여 모두 준비하면 시작할 수 있어요.", status: 409 };
        const nextStatus = room.game_type === "mafia" ? "drawing" : "relay";
        const odd = room.game_type === "mafia" ? members[randomInt(members.length)].user_id : null;
        const ends = Date.now() + DRAW_TIME;
        await tx`UPDATE game_rooms SET status=${nextStatus},odd_user_id=${odd},phase_ends_at=${ends},turn_index=0 WHERE id=${id}`;
        return { ok: true };
      }
      if (action === "draw") {
        if (room.game_type !== "mafia" || room.status !== "drawing") return { error: "그림 제출 시간이 아니에요.", status: 409 };
        if (me.drawing !== null) return { error: "이미 그림을 냈어요.", status: 409 };
        await tx`UPDATE game_members SET drawing=${JSON.stringify(drawing)},drawing_aspect=${aspect} WHERE room_id=${id} AND user_id=${user.id}`;
        members.find(m => m.user_id === user.id)!.drawing = JSON.stringify(drawing);
        await advance(tx, room, members);
        return { ok: true };
      }
      if (action === "vote") {
        if (room.game_type !== "mafia" || room.status !== "voting") return { error: "투표 시간이 아니에요.", status: 409 };
        const targetId = typeof body.targetId === "string" ? body.targetId : "";
        if (targetId === user.id || !members.some(m => m.user_id === targetId)) return { error: "다른 참가자를 골라 주세요.", status: 400 };
        if (me.vote_for !== null) return { error: "이미 투표했어요.", status: 409 };
        await tx`UPDATE game_members SET vote_for=${targetId} WHERE room_id=${id} AND user_id=${user.id}`;
        me.vote_for = targetId;
        await advance(tx, room, members);
        return { ok: true };
      }
      if (action === "relay_draw" || action === "relay_guess") {
        if (room.game_type !== "relay" || room.status !== "relay") return { error: "지금은 차례가 아니에요.", status: 409 };
        if (members[room.turn_index]?.user_id !== user.id) return { error: "친구 차례가 끝날 때까지 기다려 주세요.", status: 403 };
        if ((room.turn_index % 2 === 0) !== (action === "relay_draw")) return { error: "이번 차례의 입력을 확인해 주세요.", status: 400 };
        await tx`INSERT INTO relay_entries(room_id,turn_index,user_id,kind,word,drawing,drawing_aspect,created_at)
          VALUES (${id},${room.turn_index},${user.id},${action === "relay_draw" ? "drawing" : "guess"},${guess},${drawing ? JSON.stringify(drawing) : null},${aspect},${Date.now()})`;
        await nextRelay(tx, room, members);
        return { ok: true };
      }
      return { error: "지원하지 않는 동작이에요.", status: 400 };
    });
    if ("error" in outcome && outcome.error) return roomError(outcome.error, outcome.status || 400);
    return Response.json(outcome, { headers });
  } catch (error) { return socialApiError("room POST", error); }
}
