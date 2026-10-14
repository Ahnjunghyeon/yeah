import { randomInt } from "node:crypto";
import type { TransactionSql } from "postgres";
import { db, jsonError, normalizeAnswer, randomToken, safeStrokes, type Stroke } from "@/lib/game";
import { friendPair } from "@/lib/social";

export const roomDb = db;
export const roomError = jsonError;
export const roomId = () => randomToken(9);
export const ROOM_LIFETIME = 24 * 60 * 60 * 1000;
export const RESULT_LIFETIME = 30 * 60 * 1000;
export const DRAW_TIME = 90_000;
export const VOTE_TIME = 90_000;
export const RELAY_TIME = 20_000;
export const RELAY_GUESS_TIME = 60_000;
export const RELAY_STROKES_PER_PERSON = 12;
export const validRoomId = (id: string) => /^[0-9a-f]{18}$/.test(id);

export type RoomType = "mafia" | "relay";
export type RoomStatus = "waiting" | "drawing" | "voting" | "relay" | "finished";
export type Room = { round_id: string; state_version: string; id: string; host_user_id: string; title: string; game_type: RoomType; visibility: "public" | "friends"; test_mode: boolean; status: RoomStatus; seed_word: string; odd_word: string | null; odd_user_id: string | null; guesser_user_id: string | null; winner: "players" | "mafia" | null; phase_ends_at: string | null; turn_index: number; expires_at: string; created_at: string };
export type Member = { user_id: string; nickname: string; ready: boolean; drawing: string | null; drawing_aspect: number; vote_for: string | null; joined_at: string; is_bot: boolean; profile_image?: string | null };
export type RelayEntry = { turn_index: number; user_id: string; kind: "drawing" | "guess"; word: string | null; drawing: string | null; drawing_aspect: number };

export async function roomMembers(tx: TransactionSql, id: string) {
  return tx<Member[]>`SELECT m.user_id,m.nickname,m.ready,m.drawing,m.drawing_aspect,m.vote_for,m.joined_at::text,
      false AS is_bot,p.profile_image FROM game_members m LEFT JOIN user_profiles p ON p.user_id=m.user_id WHERE m.room_id=${id}
    UNION ALL
    SELECT b.bot_id AS user_id,b.nickname,b.ready,b.drawing,b.drawing_aspect,b.vote_for,b.joined_at::text,
      true AS is_bot,NULL::text AS profile_image FROM room_test_bots b WHERE b.room_id=${id}
    ORDER BY joined_at,user_id`;
}

export function entryActor(room: Room, member: Member) {
  return { userId: member.is_bot ? room.host_user_id : member.user_id, botId: member.is_bot ? member.user_id : null };
}

export function relayDrawers(room: Room, members: Member[]) {
  return members.filter(m => m.user_id !== room.guesser_user_id);
}

export function relayTurn(room: Room, members: Member[]) {
  const drawers = relayDrawers(room, members);
  return room.turn_index < drawers.length ? drawers[room.turn_index] : members.find(m => m.user_id === room.guesser_user_id);
}

export async function nextRelay(tx: TransactionSql, room: Room, members: Member[]) {
  const next = room.turn_index + 1;
  const ends = next >= members.length - 1 ? RELAY_GUESS_TIME : RELAY_TIME;
  if (next >= members.length) {
    room.status = "finished"; room.phase_ends_at = null;
    room.expires_at = String(Date.now() + RESULT_LIFETIME);
    await tx`UPDATE game_rooms SET status='finished',phase_ends_at=NULL,expires_at=${room.expires_at} WHERE id=${room.id}`;
    await tx`UPDATE game_members SET ready=false WHERE room_id=${room.id}`;
    if (room.test_mode) await tx`UPDATE room_test_bots SET ready=false WHERE room_id=${room.id}`;
  } else {
    room.turn_index = next; room.phase_ends_at = String(Date.now() + ends);
    await tx`UPDATE game_rooms SET turn_index=${next},phase_ends_at=${room.phase_ends_at} WHERE id=${room.id}`;
  }
}

export function relayResult(room: Room, members: Member[], entries: RelayEntry[]) {
  const drawers = relayDrawers(room, members);
  const guess = entries.find(e => e.kind === "guess" && e.user_id === room.guesser_user_id)?.word ?? "";
  const correct = !!guess && normalizeAnswer(guess) === normalizeAnswer(room.seed_word);
  const scores = members.map(member => {
    if (!correct) return { userId: member.user_id, points: 0 };
    if (member.user_id === room.guesser_user_id) return { userId: member.user_id, points: 100 };
    const position = drawers.findIndex(m => m.user_id === member.user_id);
    const entry = entries.find(e => e.kind === "drawing" && e.user_id === member.user_id);
    const previous = entries.filter(e => e.kind === "drawing" && e.turn_index < (entry?.turn_index ?? 0)).at(-1);
    const beforeCount = previous?.drawing ? (safeStrokes(JSON.parse(previous.drawing)) ?? []).length : 0;
    const ownCount = entry?.drawing ? (safeStrokes(JSON.parse(entry.drawing)) ?? []).length : 0;
    return { userId: member.user_id, points: ownCount > beforeCount ? Math.floor(100 / drawers.length) + (position < 100 % drawers.length ? 1 : 0) : 0 };
  });
  return { guess, correct, scores };
}

export function relayDrawingAllowed(previous: Stroke[], next: Stroke[], drawers: number) {
  const added = next.slice(previous.length);
  const max = Math.min(RELAY_STROKES_PER_PERSON, Math.floor(100 / Math.max(1, drawers)));
  return added.length > 0 && added.length <= max && next.length <= 100
    && JSON.stringify(next.slice(0, previous.length)) === JSON.stringify(previous)
    && added.reduce((sum, stroke) => sum + stroke.points.length, 0) <= 350;
}

const WORD_PAIRS = [
  ["고양이", "호랑이"], ["강아지", "늑대"], ["사과", "토마토"], ["햄버거", "샌드위치"],
  ["자전거", "오토바이"], ["우산", "양산"], ["수박", "참외"], ["커피", "핫초코"],
  ["기차", "지하철"], ["바다", "호수"], ["도넛", "베이글"], ["펭귄", "오리"],
  ["케이크", "컵케이크"], ["비행기", "헬리콥터"], ["눈사람", "허수아비"],
  ["거북이", "달팽이"], ["딸기", "체리"],
] as const;

export function chooseWords() {
  const pair = WORD_PAIRS[randomInt(WORD_PAIRS.length)];
  return randomInt(2) ? [pair[1], pair[0]] : [pair[0], pair[1]];
}

export function roomTitle(value: unknown) {
  if (typeof value !== "string") return null;
  const title = value.trim().replace(/\s+/g, " ");
  return title.length >= 2 && title.length <= 30 && !/[\p{Cc}\p{Cf}<>]/u.test(title) ? title : null;
}

export function guessText(value: unknown) {
  if (typeof value !== "string") return null;
  const word = value.trim().replace(/\s+/g, " ");
  return word.length >= 1 && word.length <= 30 && !/[\p{Cc}\p{Cf}<>]/u.test(word) ? word : null;
}

export async function isFriend(tx: TransactionSql, a: string, b: string) {
  const [low, high] = friendPair(a, b);
  const rows = await tx`SELECT 1 FROM friendships WHERE user_low=${low} AND user_high=${high} AND status='accepted' LIMIT 1`;
  return rows.length > 0;
}

export function mafiaWinner(members: Member[], oddId: string) {
  const votes = new Map<string, number>();
  for (const member of members) if (member.vote_for) votes.set(member.vote_for, (votes.get(member.vote_for) ?? 0) + 1);
  const oddVotes = votes.get(oddId) ?? 0;
  return oddVotes > 0 && [...votes].every(([id, total]) => id === oddId || oddVotes > total) ? "players" as const : "mafia" as const;
}

export async function advance(tx: TransactionSql, room: Room, members: Member[]) {
  const now = Date.now();
  if (room.status === "drawing" && (Number(room.phase_ends_at) <= now || members.every(m => m.drawing !== null))) {
    room.status = "voting";
    room.phase_ends_at = String(now + VOTE_TIME);
    await tx`UPDATE game_rooms SET status='voting',phase_ends_at=${now + VOTE_TIME} WHERE id=${room.id}`;
  }
  if (room.status === "voting" && (Number(room.phase_ends_at) <= now || members.every(m => m.vote_for !== null))) {
    room.status = "finished";
    room.winner = mafiaWinner(members, room.odd_user_id!);
    room.phase_ends_at = null;
    room.expires_at = String(now + RESULT_LIFETIME);
    await tx`UPDATE game_rooms SET status='finished',winner=${room.winner},phase_ends_at=NULL,expires_at=${room.expires_at} WHERE id=${room.id}`;
    await tx`UPDATE game_members SET ready=false WHERE room_id=${room.id}`;
    if (room.test_mode) await tx`UPDATE room_test_bots SET ready=false WHERE room_id=${room.id}`;
  }
  if (room.status === "relay" && Number(room.phase_ends_at) <= now) {
    const index = room.turn_index;
    const current = relayTurn(room, members);
    const kind = index < members.length - 1 ? "drawing" : "guess";
    const [previous] = kind === "drawing" ? await tx<RelayEntry[]>`SELECT drawing,drawing_aspect FROM relay_entries
      WHERE room_id=${room.id} AND kind='drawing' AND turn_index<${index} ORDER BY turn_index DESC LIMIT 1` : [];
    if (current) {
      const actor = entryActor(room, current);
      await tx`INSERT INTO relay_entries(room_id,turn_index,user_id,bot_id,kind,drawing,drawing_aspect,created_at)
        VALUES (${room.id},${index},${actor.userId},${actor.botId},${kind},${kind === "drawing" ? previous?.drawing ?? null : null},${previous?.drawing_aspect ?? 500 / 340},${now}) ON CONFLICT DO NOTHING`;
    }
    await nextRelay(tx, room, members);
  }
}
