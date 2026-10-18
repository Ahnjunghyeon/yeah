import type { TransactionSql } from "postgres";
import { safeStrokes, type Stroke } from "@/lib/game";
import { friendPair } from "@/lib/social";
import { advance, relayDrawers, relayResult, relayTurn, roomSeriesLength, roomDb, roomError, roomMembers, type Member, type RelayEntry, type Room } from "@/lib/rooms";

const headers = { "Cache-Control": "no-store" };

function storedDrawing(value: string | null) {
  if (!value) return null;
  try {
    const strokes = safeStrokes(JSON.parse(value));
    return strokes?.length ? strokes : null;
  } catch {
    return null;
  }
}

async function membersFor(tx: TransactionSql, id: string) {
  return roomMembers(tx, id);
}

export async function roomResponse(id: string, userId: string) {
    const sql = roomDb();
    type StoredScore = { round_id: string; user_id: string; points: number; game_type: "mafia" | "relay"; role: string; created_at: number };
    // One SQL snapshot: roster and version must correspond to the same database read.
    const load = async (): Promise<[Array<Room & { score_rows: StoredScore[]; completed_rounds: number }>, Member[], StoredScore[], number]> => {
      const rows = await sql<Array<Room & { roster: Member[]; score_rows: StoredScore[]; completed_rounds: number }>>`SELECT r.*, r.state_version::text AS state_version,
        COALESCE((SELECT jsonb_agg(seat ORDER BY seat.joined_at,seat.user_id) FROM (
          SELECT m.user_id,m.nickname,m.ready,m.drawing,m.drawing_aspect,m.vote_for,m.joined_at::text,
            false AS is_bot,p.profile_image FROM game_members m LEFT JOIN user_profiles p ON p.user_id=m.user_id WHERE m.room_id=r.id
          UNION ALL SELECT b.bot_id,b.nickname,b.ready,b.drawing,b.drawing_aspect,b.vote_for,b.joined_at::text,
          true,NULL::text FROM room_test_bots b WHERE b.room_id=r.id
        ) seat),'[]'::jsonb) AS roster,
        COALESCE((SELECT jsonb_agg(jsonb_build_object('round_id',s.round_id::text,'user_id',s.user_id::text,'points',s.points,'game_type',s.game_type,'role',s.role,'created_at',s.created_at))
          FROM room_round_scores s WHERE s.room_id=r.id),'[]'::jsonb) AS score_rows,
        (SELECT COUNT(DISTINCT s.round_id)::int FROM room_round_scores s WHERE s.room_id=r.id) AS completed_rounds
        FROM game_rooms r WHERE r.id=${id}`;
      return [rows, rows[0]?.roster ?? [], rows[0]?.score_rows ?? [], Number(rows[0]?.completed_rounds ?? 0)];
    };
    let [rooms, members, storedScores, completedRounds] = await load();
    let room = rooms[0];
    if (!room || Number(room.expires_at) <= Date.now()) return roomError("방이 없거나 이용 시간이 지났어요.", 404);
    if (room.test_mode && room.host_user_id !== userId) return roomError("테스트방은 만든 사람만 이용할 수 있어요.", 403);
    if (room.visibility === "friends" && room.host_user_id !== userId) {
      const [low, high] = friendPair(room.host_user_id, userId);
      const accepted = await sql`SELECT 1 FROM friendships WHERE user_low=${low} AND user_high=${high} AND status='accepted' LIMIT 1`;
      if (!accepted.length) return roomError("친구에게만 공개된 방이에요.", 403);
    }
    if ((room.status === "drawing" || room.status === "voting" || room.status === "relay") && Number(room.phase_ends_at) <= Date.now()) {
      await sql.begin(async tx => {
        const [locked] = await tx<Room[]>`SELECT round_id,state_version::text,id,host_user_id,title,game_type,visibility,test_mode,status,seed_word,odd_word,odd_user_id,guesser_user_id,winner,
          phase_ends_at::text,turn_index,expires_at::text,created_at::text FROM game_rooms WHERE id=${id} FOR UPDATE`;
        if (locked && locked.status !== "finished") await advance(tx, locked, await membersFor(tx, id));
      });
      [rooms, members, storedScores, completedRounds] = await load();
      room = rooms[0];
      if (!room) return roomError("방을 찾을 수 없어요.", 404);
    }
    const me = members.find(m => m.user_id === userId);
    if (!me && room.status !== "waiting") return roomError("이미 시작한 방이에요.", 403);
    const showDrawings = room.status === "voting" || room.status === "finished" || room.game_type === "mafia" && room.status === "drawing" && !!me?.drawing;
    const drawingByUser = new Map(showDrawings && room.game_type === "mafia"
      ? members.map(member => [member.user_id, storedDrawing(member.drawing)] as const)
      : []);
    const needsDrawingRecovery = [...drawingByUser.values()].some(strokes => !strokes);
    const recoveredFrames = needsDrawingRecovery && (room.status === "voting" || room.status === "finished")
      ? await sql<Array<{ user_id: string; strokes: Stroke[]; aspect: number }>>`SELECT actor_id::text AS user_id,strokes,aspect
          FROM room_live_drawings WHERE room_id=${id} AND round_id=${room.round_id}
            AND actor_id IN (SELECT user_id FROM game_members WHERE room_id=${id} UNION ALL SELECT bot_id FROM room_test_bots WHERE room_id=${id})`
      : [];
    const recoveredDrawingByUser = new Map(recoveredFrames.map(frame => [frame.user_id, frame]));
    const entries = room.game_type === "relay" && me && room.status === "finished"
      ? await sql<RelayEntry[]>`SELECT turn_index,COALESCE(bot_id,user_id) AS user_id,kind,word,drawing,drawing_aspect FROM relay_entries WHERE room_id=${id} ORDER BY turn_index`
      : room.game_type === "relay" && me && room.status === "relay"
        ? await sql<RelayEntry[]>`SELECT turn_index,COALESCE(bot_id,user_id) AS user_id,kind,word,drawing,drawing_aspect FROM relay_entries WHERE room_id=${id} AND kind='drawing' ORDER BY turn_index DESC LIMIT 1`
        : [];
    const drawers = relayDrawers(room, members);
    const turnMember = room.status === "relay" ? relayTurn(room, members) : null;
    const activeTurn = room.status === "relay" && turnMember?.user_id === userId;
    const previousDrawing = [...entries].reverse().find(e => e.kind === "drawing" && e.drawing);
    const drawingTurn = room.status === "relay" && room.turn_index < drawers.length;
    const canSeeRelayDrawing = !!me && (room.status === "relay" || room.status === "finished");
    const sharedDrawing = canSeeRelayDrawing ? storedDrawing(previousDrawing?.drawing ?? null) : null;
    const final = room.status === "finished" && room.game_type === "relay" && room.guesser_user_id ? relayResult(room, members, entries) : null;
    const seriesLength = roomSeriesLength(room.game_type, members.length);
    const seriesRound = room.status === "finished" ? completedRounds : Math.min(completedRounds + 1, seriesLength);
    const pointsByUser = new Map<string, number>();
    for (const score of storedScores) pointsByUser.set(score.user_id, (pointsByUser.get(score.user_id) ?? 0) + Number(score.points));
    const scores = members.map(member => ({
      userId: member.user_id,
      nickname: member.nickname,
      points: pointsByUser.get(member.user_id) ?? 0,
    })).sort((a, b) => b.points - a.points || a.nickname.localeCompare(b.nickname));
    const finishedScores = room.status === "finished" ? storedScores.filter(score => score.round_id === room.round_id) : [];
    const roundScores = finishedScores.map(score => ({ userId: score.user_id, role: score.role, points: Number(score.points) }));
    return Response.json({
      id, roundId: room.round_id, stateVersion: Number(room.state_version), title: room.title, gameType: room.game_type, visibility: room.visibility, testMode: room.test_mode, status: room.status,
      phaseEndsAt: room.phase_ends_at ? Number(room.phase_ends_at) : null, turnIndex: room.turn_index,
      memberCount: members.length, turnName: turnMember?.nickname ?? null,
      seriesRound, seriesLength, seriesComplete: room.status === "finished" && completedRounds >= seriesLength,
      finishedAt: finishedScores.length ? Math.max(...finishedScores.map(score => Number(score.created_at))) : null,
      scores, roundScores,
      winner: room.status === "finished" ? room.winner : null,
      oddUserId: room.status === "finished" ? room.odd_user_id : null,
      commonWord: room.status === "finished" ? room.seed_word : null,
      oddWord: room.status === "finished" ? room.odd_word : null,
      me: me ? { id: userId, nickname: me.nickname, ready: me.ready, isHost: room.host_user_id === userId,
        isMafia: room.game_type === "mafia" && (room.status === "drawing" || room.status === "voting") && room.odd_user_id === userId,
        submitted: me.drawing !== null, voted: me.vote_for !== null,
        myDrawing: room.status === "drawing" ? storedDrawing(me.drawing) : null,
        myDrawingAspect: room.status === "drawing" && me.drawing ? me.drawing_aspect : null,
        word: room.game_type === "mafia" && (room.status === "drawing" || room.status === "voting") ? (userId === room.odd_user_id ? room.odd_word : room.seed_word) : null } : null,
      canJoin: !room.test_mode && room.status === "waiting" && !me && members.length < 8,
      members: members.map(m => {
        const drawing = showDrawings ? drawingByUser.get(m.user_id) ?? recoveredDrawingByUser.get(m.user_id)?.strokes ?? null : null;
        return { id: m.user_id, nickname: m.nickname, profileImage: m.profile_image?.startsWith("https://") ? m.profile_image : null, isHost: m.user_id === room.host_user_id, isBot: m.is_bot, ready: m.ready, submitted: m.drawing !== null, voted: m.vote_for !== null,
          drawing,
          drawingAspect: showDrawings ? (drawing === recoveredDrawingByUser.get(m.user_id)?.strokes ? recoveredDrawingByUser.get(m.user_id)?.aspect : m.drawing_aspect) ?? m.drawing_aspect : null,
          voteFor: room.status === "finished" ? m.vote_for : null };
      }),
      relay: room.game_type === "relay" ? {
        currentKind: room.status === "relay" ? (drawingTurn ? "drawing" : "guess") : null,
        myTurn: activeTurn,
        isGuesser: !!me && userId === room.guesser_user_id,
        guesserId: room.status === "waiting" ? null : room.guesser_user_id,
        drawerCount: drawers.length,
        strokeLimit: Math.min(12, Math.floor(100 / Math.max(1, drawers.length))),
        currentDrawerId: drawingTurn ? turnMember?.user_id ?? null : null,
        promptWord: room.status === "relay" && me && userId !== room.guesser_user_id ? room.seed_word : null,
        sharedDrawing: canSeeRelayDrawing ? sharedDrawing ?? [] : null,
        promptDrawing: activeTurn && !drawingTurn ? sharedDrawing ?? [] : null,
        promptAspect: canSeeRelayDrawing ? previousDrawing?.drawing_aspect ?? 500 / 340 : null,
        seedWord: room.status === "finished" ? room.seed_word : null,
        final: final ? { guess: final.guess, correct: final.correct, scores: final.scores } : null,
        entries: room.status === "finished" ? entries.map(e => ({ turnIndex: e.turn_index, userId: e.user_id, kind: e.kind,
          word: e.word, drawing: storedDrawing(e.drawing), drawingAspect: e.drawing_aspect })) : null,
      } : null,
    }, { headers });
}

