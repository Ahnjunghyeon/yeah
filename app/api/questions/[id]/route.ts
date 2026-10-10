import { db, jsonError } from "@/lib/game";
import { currentUser, solverDisplayName } from "@/lib/current-user";

export const runtime = "nodejs";
export const preferredRegion = "icn1";

type Row = { id: string; type: string; topic: string; hint: string; drawing: string | null; drawing_aspect: number; creator: string; anonymous: boolean; created_at: string; user_id: string | null };

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^[0-9a-f]{18}$/.test(id)) return jsonError("문제를 찾을 수 없어요.", 404);
  const [rows, user] = await Promise.all([
    db()`SELECT id,type,topic,hint,drawing,drawing_aspect,creator,anonymous,user_id,created_at::text AS created_at FROM questions WHERE id = ${id} LIMIT 1`,
    currentUser(),
  ]);
  const row = rows[0] as Row | undefined;
  if (!row) return jsonError("문제를 찾을 수 없어요.", 404);
  return Response.json({ id: row.id, type: row.type, topic: row.topic, hint: row.hint, drawing: row.drawing ? JSON.parse(row.drawing) : null, drawingAspect: row.drawing_aspect, creator: row.anonymous ? "" : row.creator, createdAt: Number(row.created_at), myName: user ? solverDisplayName(user) : null, canDelete: !!user && row.user_id === user.id });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const user = await currentUser();
  if (!user) return jsonError("로그인이 필요해요.", 401);
  if (!/^[0-9a-f]{18}$/.test(id)) return jsonError("문제를 찾을 수 없어요.", 404);
  const rows = await db()`DELETE FROM questions WHERE id=${id} AND user_id=${user.id} RETURNING id`;
  if (!rows.length) return jsonError("내가 낸 문제를 찾을 수 없어요.", 404);
  return Response.json({ deleted: true });
}
