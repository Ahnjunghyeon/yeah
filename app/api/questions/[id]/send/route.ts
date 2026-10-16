import { currentUser } from "@/lib/current-user";
import { db, jsonError } from "@/lib/game";
import { friendPair } from "@/lib/social";

export const runtime = "nodejs";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return jsonError("로그인이 필요해요.", 401);
  const { id } = await context.params;
  if (!/^[0-9a-f]{18}$/.test(id)) return jsonError("문제를 찾을 수 없어요.", 404);
  let body: { friendId?: unknown };
  try { body = await request.json() as { friendId?: unknown }; } catch { return jsonError("친구를 선택해 주세요."); }
  const friendId = typeof body.friendId === "string" ? body.friendId : "";
  if (!/^[0-9a-f-]{36}$/i.test(friendId) || friendId === user.id) return jsonError("친구를 확인해 주세요.");
  const [low, high] = friendPair(user.id, friendId);
  const now = Date.now();
  const result = await db().begin(async tx => {
    const [question] = await tx`SELECT id FROM questions WHERE id=${id} AND user_id=${user.id} LIMIT 1`;
    if (!question) return "not-owner";
    const [friend] = await tx`SELECT user_low FROM friendships WHERE user_low=${low} AND user_high=${high} AND status='accepted' LIMIT 1`;
    if (!friend) return "not-friend";
    const blocked = await tx`SELECT 1 FROM user_blocks WHERE (blocker_id=${user.id} AND blocked_id=${friendId}) OR (blocker_id=${friendId} AND blocked_id=${user.id}) LIMIT 1`;
    if (blocked.length) return "blocked";
    const rows = await tx`INSERT INTO question_invitations (question_id,sender_id,recipient_id,sent_at)
      VALUES (${id},${user.id},${friendId},${now}) ON CONFLICT DO NOTHING RETURNING question_id`;
    if (!rows.length) return "duplicate";
    await tx`INSERT INTO app_notifications (id,recipient_id,actor_id,question_id,kind,created_at)
      VALUES (${crypto.randomUUID()},${friendId},${user.id},${id},'question_invite',${now})`;
    return "sent";
  });
  if (result === "not-owner") return jsonError("내가 낸 문제만 보낼 수 있어요.", 403);
  if (result === "not-friend") return jsonError("친구로 등록한 뒤 보내 주세요.", 403);
  if (result === "blocked") return jsonError("차단 관계에서는 문제를 보낼 수 없어요.", 403);
  if (result === "duplicate") return jsonError("이미 이 친구에게 보낸 문제예요.", 409);
  return Response.json({ sent: true });
}
