import { db, jsonError, normalizeAnswer } from "@/lib/game";
import { earnedHints, leaderboard } from "@/lib/hints";
import { accountNickname, currentUser, profileImage } from "@/lib/current-user";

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
  const playerName = user ? accountNickname(user) : nickname;
  if (!playerName || playerName.length > 16) return jsonError("이름을 16자 이내로 입력해 주세요.");
  const playerImage = user ? profileImage(user) : null;
  const now = Date.now();
  const normalized = normalizeAnswer(value);
  const outcome = await database.begin(async (tx) => {
    await tx`INSERT INTO sessions (id,question_id,nickname,profile_image,created_at,user_id)
      SELECT ${sessionId},id,${playerName},${playerImage},${now},${user?.id ?? null} FROM questions WHERE id=${id}
      ON CONFLICT (id) DO NOTHING`;
    const [session] = await tx`SELECT s.id,s.solved_at,s.nickname,s.user_id,q.answer,q.answer_normalized,q.message,q.creator,q.anonymous
      FROM sessions s JOIN questions q ON q.id=s.question_id
      WHERE s.id=${sessionId} AND s.question_id=${id} FOR UPDATE OF s`;
    if (!session) return { kind: "missing" } satisfies AttemptOutcome;
    if (session.solved_at !== null) return { kind: "already-solved" } satisfies AttemptOutcome;
    if (user && (session.user_id === null || session.user_id === user.id)) {
      await tx`UPDATE sessions SET nickname=${playerName},profile_image=${playerImage},user_id=${user.id} WHERE id=${sessionId} AND question_id=${id}`;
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
    if (user && (correct || attempts + 1 >= MAX_ATTEMPTS)) {
      const invitations = await tx`UPDATE question_invitations SET completed_at=${now}
        WHERE question_id=${id} AND recipient_id=${user.id} AND completed_at IS NULL RETURNING sender_id`;
      for (const invite of invitations) {
        await tx`INSERT INTO app_notifications (id,recipient_id,actor_id,question_id,kind,created_at)
          VALUES (${crypto.randomUUID()},${invite.sender_id},${user.id},${id},${correct ? "question_solved" : "question_finished"},${now})`;
      }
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

  if (outcome.kind === "missing") return jsonError("문제를 찾을 수 없어요.", 404);
  if (outcome.kind === "already-solved") return jsonError("이미 정답을 맞혔어요.", 409);
  if (outcome.kind === "exhausted") return Response.json({ error: "도전 기회를 모두 사용했어요.", attempts: outcome.attempts, remaining: 0, exhausted: true, answer: outcome.answer, leaders: await leaderboard(id, sessionId) }, { status: 409 });

  const attempts = outcome.attempts!;
  const correct = outcome.correct!;
  const exhausted = !correct && attempts >= MAX_ATTEMPTS;
  return Response.json({ correct, attempts, nickname: outcome.nickname, remaining: Math.max(0, MAX_ATTEMPTS - attempts), exhausted, ...earnedHints(outcome.answer!, attempts), ...((correct || exhausted) ? { answer: outcome.answer, leaders: await leaderboard(id, sessionId) } : {}), ...(correct ? { message: outcome.message, creator: outcome.anonymous ? "" : outcome.creator } : {}) });
}
