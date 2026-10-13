import { db, jsonError, normalizeAnswer } from "@/lib/game";
import { earnedHints, safeLeaderboard } from "@/lib/hints";
import { currentUser, profileImage, solverDisplayName } from "@/lib/current-user";

export const runtime = "nodejs";
export const preferredRegion = "icn1";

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
  const database = db();
  const user = await currentUser();
  const playerName = user ? solverDisplayName(user) : nickname;
  if (!playerName || playerName.length > 16) return jsonError("이름을 16자 이내로 입력해 주세요.");
  const playerImage = user ? profileImage(user) : null;
  const now = Date.now();
  const normalized = normalizeAnswer(value);
  let outcome: AttemptOutcome;
  try {
    outcome = await database.begin(async (tx) => {
    await tx`INSERT INTO sessions (id,question_id,nickname,created_at,user_id)
      SELECT ${sessionId},id,${playerName},${now},${user?.id ?? null} FROM questions WHERE id=${id}
      ON CONFLICT (id) DO NOTHING`;
    const [session] = await tx`SELECT s.id,s.solved_at,s.nickname,s.user_id,q.answer,q.answer_normalized,q.message,q.creator,q.anonymous
      FROM sessions s JOIN questions q ON q.id=s.question_id
      WHERE s.id=${sessionId} AND s.question_id=${id} FOR UPDATE OF s`;
    if (!session) return { kind: "missing" } satisfies AttemptOutcome;
    if (session.solved_at !== null) return { kind: "already-solved" } satisfies AttemptOutcome;
    if (user && (session.user_id === null || session.user_id === user.id)) {
      await tx`UPDATE sessions SET nickname=${playerName},user_id=${user.id} WHERE id=${sessionId} AND question_id=${id}`;
    } else if (!session.nickname) {
      await tx`UPDATE sessions SET nickname=${playerName} WHERE id=${sessionId} AND question_id=${id}`;
    }

    const [countRow] = await tx`SELECT COUNT(*)::int AS n FROM guesses WHERE session_id=${sessionId} AND question_id=${id}`;
    const attempts = Number(countRow?.n ?? 0);
    if (attempts >= MAX_ATTEMPTS) return { kind: "exhausted", answer: session.answer, attempts } satisfies AttemptOutcome;

    const correct = normalized === session.answer_normalized;
    await tx`INSERT INTO guesses (id,session_id,question_id,value,normalized,correct,created_at)
      VALUES (${crypto.randomUUID()},${sessionId},${id},${value},${normalized},${correct},${now})`;
    if (correct) {
      await tx`UPDATE sessions SET solved_at=${now} WHERE id=${sessionId} AND question_id=${id} AND solved_at IS NULL`;
    }
    return {
      kind: "accepted",
      answer: session.answer,
      correct,
      attempts: attempts + 1,
      nickname: user && (session.user_id === null || session.user_id === user.id) ? playerName : session.nickname || playerName,
      message: session.message,
      creator: session.creator,
      anonymous: session.anonymous,
    } satisfies AttemptOutcome;
    });
  } catch (cause) {
    console.error("Guess transaction failed", cause);
    const code = cause && typeof cause === "object" && "code" in cause ? cause.code : undefined;
    return jsonError(code === "42703" || code === "42P01"
      ? "게임 데이터베이스 구조를 확인해 주세요. 필요한 SQL 마이그레이션이 적용되지 않았을 수 있어요."
      : "정답을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.", 503);
  }

  if (outcome.kind === "accepted" && user) {
    // Profile enrichment and invitations are optional. Their failures must never undo an attempt.
    try {
      await database`UPDATE sessions SET profile_image=${playerImage} WHERE id=${sessionId} AND question_id=${id}`;
    } catch (cause) { console.error("Solver profile image update failed", cause); }
    if (outcome.correct || outcome.attempts === MAX_ATTEMPTS) {
      try {
        const invitations = await database`UPDATE question_invitations SET completed_at=${now}
          WHERE question_id=${id} AND recipient_id=${user.id} AND completed_at IS NULL RETURNING sender_id`;
        for (const invite of invitations) {
          await database`INSERT INTO app_notifications (id,recipient_id,actor_id,question_id,kind,created_at)
            VALUES (${crypto.randomUUID()},${invite.sender_id},${user.id},${id},${outcome.correct ? "question_solved" : "question_finished"},${now})`;
        }
      } catch (cause) { console.error("Question completion notification failed", cause); }
    }
  }

  if (outcome.kind === "missing") return jsonError("문제를 찾을 수 없어요.", 404);
  if (outcome.kind === "already-solved") return jsonError("이미 정답을 맞혔어요.", 409);
  if (outcome.kind === "exhausted") return Response.json({ error: "도전 기회를 모두 사용했어요.", attempts: outcome.attempts, remaining: 0, exhausted: true, answer: outcome.answer, leaders: await safeLeaderboard(id, sessionId) }, { status: 409 });

  const attempts = outcome.attempts!;
  const correct = outcome.correct!;
  const exhausted = !correct && attempts >= MAX_ATTEMPTS;
  return Response.json({ correct, attempts, nickname: outcome.nickname, remaining: Math.max(0, MAX_ATTEMPTS - attempts), exhausted, ...earnedHints(outcome.answer!, attempts), ...((correct || exhausted) ? { answer: outcome.answer, leaders: await safeLeaderboard(id, sessionId) } : {}), ...(correct ? { message: outcome.message, creator: outcome.anonymous ? "" : outcome.creator } : {}) });
}
