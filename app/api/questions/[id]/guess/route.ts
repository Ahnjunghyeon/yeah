import { db, jsonError, normalizeAnswer } from "@/lib/game";
import { earnedHints, leaderboard } from "@/lib/hints";

export const runtime = "nodejs";

const MAX_ATTEMPTS = 5;

type AttemptOutcome = {
  kind: "missing" | "already-solved" | "accepted" | "exhausted";
  answer?: string;
  correct?: boolean;
  attempts?: number;
  nickname?: string;
  message?: string;
  creator?: string;
  anonymous?: boolean;
};

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^[0-9a-f]{18}$/.test(id)) return jsonError("문제를 찾을 수 없어요.", 404);
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return jsonError("입력 내용을 확인해 주세요."); }
  const value = typeof body.guess === "string" ? body.guess.trim() : "";
  const sessionId = body.sessionId;
  const nickname = typeof body.nickname === "string" ? body.nickname.trim() : "";
  if (!value || value.length > 40 || !normalizeAnswer(value)) return jsonError("답을 40자 이내로 입력해 주세요.");
  if (typeof sessionId !== "string" || !/^[0-9a-f-]{36}$/i.test(sessionId)) return jsonError("플레이 정보를 확인할 수 없어요.");
  if (!nickname || nickname.length > 16) return jsonError("별명을 16자 이내로 입력해 주세요.");

  const database = db();
  const now = Date.now();
  const normalized = normalizeAnswer(value);
  const outcome = await database.begin(async (tx) => {
    const [question] = await tx`SELECT answer,answer_normalized,message,creator,anonymous FROM questions WHERE id=${id} LIMIT 1`;
    if (!question) return { kind: "missing" } satisfies AttemptOutcome;

    await tx`INSERT INTO sessions (id,question_id,nickname,created_at)
      VALUES (${sessionId},${id},${nickname},${now})
      ON CONFLICT (id) DO NOTHING`;
    const [session] = await tx`SELECT id,solved_at,nickname FROM sessions WHERE id=${sessionId} AND question_id=${id} FOR UPDATE`;
    if (!session) return { kind: "missing" } satisfies AttemptOutcome;
    if (session.solved_at !== null) return { kind: "already-solved" } satisfies AttemptOutcome;
    if (!session.nickname) await tx`UPDATE sessions SET nickname=${nickname} WHERE id=${sessionId} AND question_id=${id}`;

    const [countRow] = await tx`SELECT COUNT(*)::int AS n FROM guesses WHERE session_id=${sessionId} AND question_id=${id}`;
    const attempts = Number(countRow?.n ?? 0);
    if (attempts >= MAX_ATTEMPTS) return { kind: "exhausted", answer: question.answer, attempts } satisfies AttemptOutcome;

    const correct = normalized === question.answer_normalized;
    await tx`INSERT INTO guesses (id,session_id,question_id,value,normalized,correct,created_at)
      VALUES (${crypto.randomUUID()},${sessionId},${id},${value},${normalized},${correct},${now})`;
    if (correct) await tx`UPDATE sessions SET solved_at=${now} WHERE id=${sessionId} AND question_id=${id} AND solved_at IS NULL`;
    return {
      kind: "accepted",
      answer: question.answer,
      correct,
      attempts: attempts + 1,
      nickname: session.nickname || nickname,
      message: question.message,
      creator: question.creator,
      anonymous: question.anonymous,
    } satisfies AttemptOutcome;
  });

  if (outcome.kind === "missing") return jsonError("문제를 찾을 수 없어요.", 404);
  if (outcome.kind === "already-solved") return jsonError("이미 정답을 맞혔어요.", 409);
  if (outcome.kind === "exhausted") return Response.json({ error: "도전 기회를 모두 사용했어요.", attempts: outcome.attempts, remaining: 0, exhausted: true, answer: outcome.answer, leaders: await leaderboard(id, sessionId) }, { status: 409 });

  const attempts = outcome.attempts!;
  const correct = outcome.correct!;
  const exhausted = !correct && attempts >= MAX_ATTEMPTS;
  return Response.json({ correct, attempts, nickname: outcome.nickname, remaining: Math.max(0, MAX_ATTEMPTS - attempts), exhausted, ...earnedHints(outcome.answer!, attempts), ...((correct || exhausted) ? { answer: outcome.answer, leaders: await leaderboard(id, sessionId) } : {}), ...(correct ? { message: outcome.message, creator: outcome.anonymous ? "" : outcome.creator } : {}) });
}
