import { randomInt } from "node:crypto";
import type { TransactionSql } from "postgres";
import { db, jsonError, randomToken } from "@/lib/game";
import { friendPair } from "@/lib/social";

export const roomDb = db;
export const roomError = jsonError;
export const roomId = () => randomToken(9);
export const ROOM_LIFETIME = 24 * 60 * 60 * 1000;
export const DRAW_TIME = 90_000;
export const VOTE_TIME = 90_000;
export const RELAY_TIME = 90_000;
export const validRoomId = (id: string) => /^[0-9a-f]{18}$/.test(id);

export type RoomType = "mafia" | "relay";
export type RoomStatus = "waiting" | "drawing" | "voting" | "relay" | "finished";
export type Room = { id: string; host_user_id: string; title: string; game_type: RoomType; visibility: "public" | "friends"; status: RoomStatus; seed_word: string; odd_word: string | null; odd_user_id: string | null; winner: "players" | "mafia" | null; phase_ends_at: string | null; turn_index: number; expires_at: string; created_at: string };
export type Member = { user_id: string; nickname: string; ready: boolean; drawing: string | null; drawing_aspect: number; vote_for: string | null; joined_at: string };
export type RelayEntry = { turn_index: number; user_id: string; kind: "drawing" | "guess"; word: string | null; drawing: string | null; drawing_aspect: number };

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
    await tx`UPDATE game_rooms SET status='finished',winner=${room.winner},phase_ends_at=NULL WHERE id=${room.id}`;
  }
  if (room.status === "relay" && Number(room.phase_ends_at) <= now) {
    const index = room.turn_index;
    const current = members[index];
    if (current) await tx`INSERT INTO relay_entries(room_id,turn_index,user_id,kind,created_at)
      VALUES (${room.id},${index},${current.user_id},${index % 2 === 0 ? "drawing" : "guess"},${now}) ON CONFLICT DO NOTHING`;
    if (index + 1 >= members.length) {
      room.status = "finished";
      room.phase_ends_at = null;
      await tx`UPDATE game_rooms SET status='finished',phase_ends_at=NULL WHERE id=${room.id}`;
    } else {
      room.turn_index = index + 1;
      room.phase_ends_at = String(now + RELAY_TIME);
      await tx`UPDATE game_rooms SET turn_index=${index + 1},phase_ends_at=${now + RELAY_TIME} WHERE id=${room.id}`;
    }
  }
}
