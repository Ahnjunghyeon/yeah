import { currentUser } from "@/lib/current-user";
import { db, jsonError } from "@/lib/game";

export const runtime = "nodejs";
export const preferredRegion = "icn1";

async function contextUser(context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return { id, user: await currentUser() };
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id, user } = await contextUser(context);
  if (!user) return Response.json({ saved: false });
  const rows = await db()`SELECT 1 FROM saved_questions WHERE user_id=${user.id} AND question_id=${id} LIMIT 1`;
  return Response.json({ saved: rows.length > 0 });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return jsonError("요청을 확인할 수 없어요.", 403);
  const { id, user } = await contextUser(context);
  if (!user) return jsonError("로그인 후 킵할 수 있어요.", 401);
  if (!/^[0-9a-f]{18}$/.test(id)) return jsonError("문제를 찾을 수 없어요.", 404);
  const result = await db().begin(async tx => {
    await tx`SELECT pg_advisory_xact_lock(hashtext(${user.id}))`;
    const [exists] = await tx`SELECT 1 FROM questions WHERE id=${id}`;
    if (!exists) return "missing";
    const [saved] = await tx`SELECT 1 FROM saved_questions WHERE user_id=${user.id} AND question_id=${id}`;
    if (saved) return "saved";
    const [count] = await tx`SELECT COUNT(*)::int AS n FROM saved_questions WHERE user_id=${user.id}`;
    if (Number(count.n) >= 5) return "full";
    await tx`INSERT INTO saved_questions (user_id, question_id, created_at) VALUES (${user.id},${id},${Date.now()})`;
    return "saved";
  });
  if (result === "missing") return jsonError("문제를 찾을 수 없어요.", 404);
  if (result === "full") return jsonError("킵 보관함은 최대 5개예요. 보관함에서 하나를 정리해 주세요.", 409);
  return Response.json({ saved: true });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return jsonError("요청을 확인할 수 없어요.", 403);
  const { id, user } = await contextUser(context);
  if (!user) return jsonError("로그인이 필요해요.", 401);
  await db()`DELETE FROM saved_questions WHERE user_id=${user.id} AND question_id=${id}`;
  return Response.json({ saved: false });
}
