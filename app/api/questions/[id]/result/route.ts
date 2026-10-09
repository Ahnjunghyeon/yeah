import { db, jsonError } from "@/lib/game";
import { earnedHints, safeLeaderboard } from "@/lib/hints";

export const runtime = "nodejs";
export const preferredRegion = "icn1";

type ResultRow = { solved_at: string | null; nickname: string; answer: string; message: string; creator: string; anonymous: boolean; attempts: number };

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const sessionId = new URL(request.url).searchParams.get("session");
  if (!/^[0-9a-f]{18}$/.test(id) || !sessionId || !/^[0-9a-f-]{36}$/i.test(sessionId)) return jsonError("플레이 정보를 확인할 수 없어요.");
  const rows = await db()`SELECT s.solved_at::text AS solved_at,s.nickname,q.answer,q.message,q.creator,q.anonymous,
    (SELECT COUNT(*)::int FROM guesses g WHERE g.session_id=s.id AND g.question_id=s.question_id) AS attempts
    FROM sessions s JOIN questions q ON q.id=s.question_id WHERE s.id=${sessionId} AND s.question_id=${id} LIMIT 1`;
  const row = rows[0] as ResultRow | undefined;
  const completed = !!row && (row.solved_at !== null || row.attempts >= 5);
  if (!row) return Response.json({ solved: false, attempts: 0, remaining: 5, exhausted: false });
  return Response.json({
    solved: row.solved_at !== null,
    nickname: row.nickname,
    attempts: row.attempts,
    remaining: Math.max(0, 5 - row.attempts),
    exhausted: row.solved_at === null && row.attempts >= 5,
    ...earnedHints(row.answer, row.attempts),
    ...(completed ? { leaders: await safeLeaderboard(id, sessionId) } : {}),
    ...(row.solved_at !== null ? { answer: row.answer, message: row.message, creator: row.anonymous ? "" : row.creator } : row.attempts >= 5 ? { answer: row.answer } : {}),
  });
}
