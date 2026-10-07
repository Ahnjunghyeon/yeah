import { db, hashToken, jsonError } from "@/lib/game";
import { solverPage } from "@/lib/hints";

export const runtime = "nodejs";
export const preferredRegion = "icn1";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const token = request.headers.get("x-manage-token") ?? "";
  if (!/^[0-9a-f]{18}$/.test(id) || !/^[0-9a-f]{48}$/.test(token)) return jsonError("관리 링크를 확인해 주세요.", 403);
  const offsetValue = new URL(request.url).searchParams.get("offset") ?? "0";
  if (!/^(0|[1-9]\d{0,5})$/.test(offsetValue)) return jsonError("목록 위치를 확인해 주세요.");
  const offset = Number(offsetValue);
  const database = db();
  const [row] = await database`SELECT id,type,answer,hint,creator,anonymous,message,manage_hash,created_at::text AS created_at FROM questions WHERE id=${id} LIMIT 1`;
  if (!row || row.manage_hash !== await hashToken(token)) return jsonError("관리 링크를 확인해 주세요.", 403);
  const [totals] = await database`SELECT COUNT(*)::int AS players,COALESCE(SUM(CASE WHEN solved_at IS NOT NULL THEN 1 ELSE 0 END),0)::int AS solved FROM sessions WHERE question_id=${id}`;
  const guesses = await database`SELECT normalized,MIN(value) AS value,COUNT(*)::int AS count FROM guesses WHERE question_id=${id} AND correct=false GROUP BY normalized ORDER BY count DESC LIMIT 5`;
  const { solvers, hasMore } = await solverPage(id, 20, offset);
  return Response.json({ id, type: row.type, answer: row.answer, hint: row.hint, creator: row.creator, anonymous: row.anonymous, message: row.message, createdAt: Number(row.created_at), players: totals?.players ?? 0, solved: totals?.solved ?? 0, wrongAnswers: guesses.map(({ value, count }) => ({ value, count })), solvers, hasMore });
}
