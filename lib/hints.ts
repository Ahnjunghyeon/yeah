import { db } from "@/lib/game";
export { earnedHints } from "@/lib/hint-values";

export async function solverPage(questionId: string, limit: number, offset: number, sessionId = "") {
  const rows = await db()`SELECT s.id,s.nickname,s.profile_image,g.attempts
    FROM sessions s
    JOIN LATERAL (
      SELECT COUNT(*)::int AS attempts FROM guesses WHERE session_id=s.id AND question_id=s.question_id
    ) g ON true
    WHERE s.question_id=${questionId} AND s.solved_at IS NOT NULL
    ORDER BY g.attempts ASC,s.solved_at ASC,s.id ASC LIMIT ${limit + 1} OFFSET ${offset}`;
  return { solvers: rows.slice(0, limit).map((row, index) => ({
    rank: offset + index + 1,
    nickname: row.nickname || "익명",
    profileImage: row.profile_image || null,
    attempts: Number(row.attempts),
    you: row.id === sessionId,
  })), hasMore: rows.length > limit };
}

export async function leaderboard(questionId: string, sessionId: string) {
  const { solvers } = await solverPage(questionId, 5, 0, sessionId);
  return solvers;
}
