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
export const ROOM_SERIES_ROUNDS = 5;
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
    const entries = await tx<RelayEntry[]>`SELECT turn_index,COALESCE(bot_id,user_id) AS user_id,kind,word,drawing,drawing_aspect
      FROM relay_entries WHERE room_id=${room.id} ORDER BY turn_index`;
    const result = relayResult(room, members, entries);
    await saveRoundScores(tx, room, members, result.scores, "relay");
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
    if (member.user_id === room.guesser_user_id) return { userId: member.user_id, points: 70 };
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

// Both words in a pair should be drawable and close enough to confuse the table.
// Categories are used only to avoid giving the same sort of prompt each round.
export const WORD_PAIRS: ReadonlyArray<{ category: string; words: readonly [string, string] }> = [
  { category: "동물", words: ["고양이", "호랑이"] }, { category: "동물", words: ["강아지", "늑대"] },
  { category: "동물", words: ["펭귄", "오리"] }, { category: "동물", words: ["거북이", "달팽이"] },
  { category: "동물", words: ["토끼", "다람쥐"] }, { category: "동물", words: ["사자", "표범"] },
  { category: "동물", words: ["고래", "상어"] }, { category: "동물", words: ["나비", "잠자리"] },
  { category: "음식", words: ["도넛", "베이글"] }, { category: "음식", words: ["햄버거", "샌드위치"] },
  { category: "음식", words: ["케이크", "컵케이크"] }, { category: "음식", words: ["피자", "파이"] },
  { category: "음식", words: ["와플", "팬케이크"] }, { category: "음식", words: ["라면", "우동"] },
  { category: "음식", words: ["만두", "찐빵"] }, { category: "음식", words: ["아이스크림", "빙수"] },
  { category: "과일", words: ["수박", "참외"] }, { category: "과일", words: ["딸기", "체리"] },
  { category: "과일", words: ["복숭아", "자두"] }, { category: "과일", words: ["레몬", "라임"] },
  { category: "음료", words: ["커피", "핫초코"] }, { category: "음료", words: ["우유", "두유"] },
  { category: "음료", words: ["콜라", "사이다"] }, { category: "음료", words: ["밀크셰이크", "스무디"] },
  { category: "탈것", words: ["자전거", "오토바이"] }, { category: "탈것", words: ["기차", "지하철"] },
  { category: "탈것", words: ["비행기", "헬리콥터"] }, { category: "탈것", words: ["버스", "트럭"] },
  { category: "탈것", words: ["요트", "범선"] }, { category: "탈것", words: ["로켓", "우주선"] },
  { category: "사물", words: ["우산", "양산"] }, { category: "사물", words: ["연필", "볼펜"] },
  { category: "사물", words: ["안경", "선글라스"] }, { category: "사물", words: ["시계", "초시계"] },
  { category: "사물", words: ["가위", "칼"] }, { category: "사물", words: ["의자", "소파"] },
  { category: "사물", words: ["책", "노트"] }, { category: "사물", words: ["풍선", "비눗방울"] },
  { category: "자연", words: ["바다", "호수"] }, { category: "자연", words: ["태양", "달"] },
  { category: "자연", words: ["눈사람", "허수아비"] }, { category: "자연", words: ["화산", "산"] },
  { category: "자연", words: ["무지개", "오로라"] }, { category: "자연", words: ["소나무", "야자수"] },
  { category: "장소", words: ["성", "궁전"] }, { category: "장소", words: ["도서관", "서점"] },
  { category: "장소", words: ["학교", "유치원"] }, { category: "장소", words: ["캠핑장", "놀이공원"] },
  { category: "스포츠", words: ["축구", "농구"] }, { category: "스포츠", words: ["야구", "크리켓"] },
  { category: "스포츠", words: ["스키", "스노보드"] }, { category: "스포츠", words: ["테니스", "배드민턴"] },
  { category: "캐릭터", words: ["스파이더맨", "아이언맨"] }, { category: "캐릭터", words: ["짱구", "철수"] },
  { category: "캐릭터", words: ["도라에몽", "도라미"] }, { category: "캐릭터", words: ["코난", "괴도 키드"] },
  { category: "캐릭터", words: ["치이카와", "하치와레"] }, { category: "캐릭터", words: ["미키 마우스", "미니 마우스"] },
  { category: "캐릭터", words: ["토토로", "고양이버스"] }, { category: "캐릭터", words: ["피카츄", "라이츄"] },
];

export async function chooseRoomWords(tx: TransactionSql, userIds: string[]) {
  // Concurrent rooms sharing a participant must not choose against stale history.
  for (const userId of [...new Set(userIds)].sort())
    await tx`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;
  const now = Date.now();
  const usage = await tx<{ pair_key: string; category: string; used_at: string }[]>`
    SELECT pair_key,category,MAX(used_at)::text AS used_at FROM room_word_history
    WHERE user_id=ANY(${userIds}::uuid[]) GROUP BY pair_key,category`;
  const pairLast = new Map<string, number>();
  const categoryLast = new Map<string, number>();
  for (const item of usage) {
    const at = Number(item.used_at);
    pairLast.set(item.pair_key, Math.max(pairLast.get(item.pair_key) ?? 0, at));
    categoryLast.set(item.category, Math.max(categoryLast.get(item.category) ?? 0, at));
  }
  const key = (pair: (typeof WORD_PAIRS)[number]) => [...pair.words].sort().join("|");
  const fresh = WORD_PAIRS.filter(pair => (pairLast.get(key(pair)) ?? 0) < now - 30 * 24 * 60 * 60 * 1000);
  const pool = fresh.length ? fresh : WORD_PAIRS;
  const oldestCategory = Math.min(...pool.map(pair => categoryLast.get(pair.category) ?? 0));
  const categories = pool.filter(pair => (categoryLast.get(pair.category) ?? 0) === oldestCategory);
  const oldestPair = Math.min(...categories.map(pair => pairLast.get(key(pair)) ?? 0));
  const candidates = categories.filter(pair => (pairLast.get(key(pair)) ?? 0) === oldestPair);
  const selected = candidates[randomInt(candidates.length)];
  const pairKey = key(selected);
  for (const userId of userIds) {
    await tx`INSERT INTO room_word_history(user_id,pair_key,category,used_at)
      VALUES (${userId},${pairKey},${selected.category},${now})
      ON CONFLICT(user_id,pair_key) DO UPDATE SET used_at=excluded.used_at`;
  }
  return randomInt(2) ? [selected.words[1], selected.words[0]] as const : [selected.words[0], selected.words[1]] as const;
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

export async function saveRoundScores(
  tx: TransactionSql,
  room: Room,
  members: Member[],
  results: { userId: string; points: number }[],
  gameType: RoomType,
) {
  const points = new Map(results.map(result => [result.userId, result.points]));
  for (const member of members) {
    const role = gameType === "mafia"
      ? member.user_id === room.odd_user_id ? "mafia" : "citizen"
      : member.user_id === room.guesser_user_id ? "guesser" : "drawer";
    await tx`INSERT INTO room_round_scores(room_id,round_id,user_id,game_type,role,points,created_at)
      VALUES (${room.id},${room.round_id}::uuid,${member.user_id}::uuid,${gameType},${role},${points.get(member.user_id) ?? 0},${Date.now()})
      ON CONFLICT(room_id,round_id,user_id) DO NOTHING`;
  }
}

export async function advance(tx: TransactionSql, room: Room, members: Member[]) {
  const now = Date.now();
  if (room.status === "drawing" && (Number(room.phase_ends_at) <= now || members.every(m => m.drawing !== null))) {
    room.status = "voting";
    room.phase_ends_at = String(now + VOTE_TIME);
    await tx`UPDATE game_rooms SET status='voting',phase_ends_at=${now + VOTE_TIME} WHERE id=${room.id}`;
  }
  if (room.status === "voting" && (Number(room.phase_ends_at) <= now || members.every(m => m.vote_for !== null))) {
    if (Number(room.phase_ends_at) <= now) {
      for (const member of members) {
        if (member.vote_for) continue;
        const candidates = members.filter(candidate => candidate.user_id !== member.user_id);
        if (!candidates.length) continue;
        const targetId = candidates[randomInt(candidates.length)].user_id;
        member.vote_for = targetId;
        if (member.is_bot) await tx`UPDATE room_test_bots SET vote_for=${targetId} WHERE room_id=${room.id} AND bot_id=${member.user_id}`;
        else await tx`UPDATE game_members SET vote_for=${targetId} WHERE room_id=${room.id} AND user_id=${member.user_id}`;
      }
    }
    room.status = "finished";
    room.winner = mafiaWinner(members, room.odd_user_id!);
    const roundScores = members.map(member => ({
      userId: member.user_id,
      points: room.winner === "mafia"
        ? member.user_id === room.odd_user_id ? 100 : 0
        : member.user_id === room.odd_user_id ? 0 : 50,
    }));
    await saveRoundScores(tx, room, members, roundScores, "mafia");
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
