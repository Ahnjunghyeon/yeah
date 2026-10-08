import { db, jsonError } from "@/lib/game";
import { accountNickname, currentUser } from "@/lib/current-user";

export const runtime = "nodejs";
export const preferredRegion = "icn1";

type Row = { id: string; type: string; topic: string; hint: string; drawing: string | null; drawing_aspect: number; creator: string; anonymous: boolean; created_at: string };

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^[0-9a-f]{18}$/.test(id)) return jsonError("문제를 찾을 수 없어요.", 404);
  const rows = await db()`SELECT id,type,topic,hint,drawing,drawing_aspect,creator,anonymous,created_at::text AS created_at FROM questions WHERE id = ${id} LIMIT 1`;
  const row = rows[0] as Row | undefined;
  if (!row) return jsonError("문제를 찾을 수 없어요.", 404);
  const user = await currentUser();
  return Response.json({ id: row.id, type: row.type, topic: row.topic, hint: row.hint, drawing: row.drawing ? JSON.parse(row.drawing) : null, drawingAspect: row.drawing_aspect, creator: row.anonymous ? "" : row.creator, createdAt: Number(row.created_at), myNickname: user ? accountNickname(user) : null });
}
