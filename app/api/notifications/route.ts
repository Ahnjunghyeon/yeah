import { currentUser } from "@/lib/current-user";
import { db, jsonError } from "@/lib/game";
import { ensureProfile } from "@/lib/social";
import { socialApiError } from "@/lib/social-api-error";

export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
  const user = await currentUser();
  if (!user) return jsonError("로그인이 필요해요.", 401);
  if (new URL(request.url).searchParams.get("count") === "1") {
    const [row] = await db()`SELECT COUNT(*)::int AS unread FROM app_notifications n WHERE n.recipient_id=${user.id} AND n.read_at IS NULL
      AND NOT EXISTS(SELECT 1 FROM user_blocks b WHERE (b.blocker_id=n.recipient_id AND b.blocked_id=n.actor_id) OR (b.blocker_id=n.actor_id AND b.blocked_id=n.recipient_id))`;
    return Response.json({ unread: Number(row?.unread ?? 0) });
  }
  await ensureProfile(user);
  const [items, counts] = await Promise.all([
    db()`SELECT n.id,n.kind,n.question_id,n.room_id,n.created_at::text,n.read_at::text,p.nickname,p.profile_image
      FROM app_notifications n JOIN user_profiles p ON p.user_id=n.actor_id
      WHERE n.recipient_id=${user.id}
        AND NOT EXISTS(SELECT 1 FROM user_blocks b WHERE (b.blocker_id=n.recipient_id AND b.blocked_id=n.actor_id) OR (b.blocker_id=n.actor_id AND b.blocked_id=n.recipient_id))
      ORDER BY n.created_at DESC LIMIT 30`,
    db()`SELECT COUNT(*)::int AS unread FROM app_notifications n WHERE n.recipient_id=${user.id} AND n.read_at IS NULL
      AND NOT EXISTS(SELECT 1 FROM user_blocks b WHERE (b.blocker_id=n.recipient_id AND b.blocked_id=n.actor_id) OR (b.blocker_id=n.actor_id AND b.blocked_id=n.recipient_id))`,
  ]);
  return Response.json({ unread: Number(counts[0]?.unread ?? 0), items: items.map(item => ({
    id: item.id, kind: item.kind, questionId: item.question_id, roomId: item.room_id,
    name: item.nickname, image: item.profile_image, createdAt: Number(item.created_at),
    read: item.read_at !== null,
  })) });
  } catch (error) { return socialApiError("notifications GET", error); }
}

export async function PATCH(request: Request) {
  try {
  const user = await currentUser();
  if (!user) return jsonError("로그인이 필요해요.", 401);
  let body: { id?: unknown; all?: unknown };
  try { body = await request.json() as { id?: unknown; all?: unknown }; } catch { return jsonError("알림을 확인해 주세요."); }
  const now = Date.now();
  if (body.all === true) {
    await db()`UPDATE app_notifications SET read_at=${now} WHERE recipient_id=${user.id} AND read_at IS NULL`;
  } else if (typeof body.id === "string" && /^[0-9a-f-]{36}$/i.test(body.id)) {
    await db()`UPDATE app_notifications SET read_at=${now} WHERE id=${body.id} AND recipient_id=${user.id} AND read_at IS NULL`;
  } else return jsonError("알림을 확인해 주세요.");
  return Response.json({ read: true });
  } catch (error) { return socialApiError("notifications PATCH", error); }
}

export async function DELETE(request: Request) {
  try {
    const user = await currentUser();
    if (!user) return jsonError("로그인이 필요해요.", 401);
    const body = await request.json().catch(() => null) as { id?: unknown; all?: unknown } | null;
    if (body?.all === true) {
      const rows = await db()`DELETE FROM app_notifications WHERE recipient_id=${user.id} RETURNING id`;
      return Response.json({ deleted: rows.length });
    }
    if (typeof body?.id !== "string" || !/^[0-9a-f-]{36}$/i.test(body.id)) return jsonError("삭제할 알림을 확인해 주세요.");
    const rows = await db()`DELETE FROM app_notifications WHERE id=${body.id} AND recipient_id=${user.id} RETURNING id`;
    return rows.length ? Response.json({ deleted: 1 }) : jsonError("알림을 찾을 수 없어요.", 404);
  } catch (error) { return socialApiError("notifications DELETE", error); }
}
