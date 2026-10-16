import { currentUser } from "@/lib/current-user";
import { db, jsonError } from "@/lib/game";
import { friendPair } from "@/lib/social";
import { socialApiError } from "@/lib/social-api-error";

export const runtime = "nodejs";
const validId = (value: unknown): value is string => typeof value === "string" && /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value);

export async function GET() {
  try {
    const user = await currentUser();
    if (!user) return jsonError("로그인이 필요해요.", 401);
    const rows = await db()`SELECT b.blocked_id AS id,p.nickname AS name,p.profile_image AS image,b.created_at::text
      FROM user_blocks b JOIN user_profiles p ON p.user_id=b.blocked_id
      WHERE b.blocker_id=${user.id} ORDER BY b.created_at DESC LIMIT 200`;
    return Response.json({ blocked: rows.map(row => ({ id: row.id, name: row.name, image: row.image, createdAt: Number(row.created_at) })) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return socialApiError("blocks GET", error); }
}

export async function POST(request: Request) {
  try {
    const user = await currentUser();
    if (!user) return jsonError("로그인이 필요해요.", 401);
    const body = await request.json().catch(() => null) as { userId?: unknown } | null;
    if (!validId(body?.userId) || body.userId === user.id) return jsonError("차단할 회원을 확인해 주세요.");
    const targetId = body.userId;
    const sql = db();
    const exists = await sql`SELECT 1 FROM user_profiles WHERE user_id=${targetId}`;
    if (!exists.length) return jsonError("회원을 찾을 수 없어요.", 404);
    await sql.begin(async tx => {
      await tx`INSERT INTO user_blocks(blocker_id,blocked_id,created_at) VALUES(${user.id},${targetId},${Date.now()}) ON CONFLICT DO NOTHING`;
      const [low, high] = friendPair(user.id, targetId);
      await tx`DELETE FROM friendships WHERE user_low=${low} AND user_high=${high}`;
      await tx`DELETE FROM app_notifications WHERE (recipient_id=${user.id} AND actor_id=${targetId}) OR (recipient_id=${targetId} AND actor_id=${user.id})`;
    });
    return Response.json({ blocked: true });
  } catch (error) { return socialApiError("blocks POST", error); }
}

export async function DELETE(request: Request) {
  try {
    const user = await currentUser();
    if (!user) return jsonError("로그인이 필요해요.", 401);
    const userId = new URL(request.url).searchParams.get("userId");
    if (!validId(userId) || userId === user.id) return jsonError("차단 해제할 회원을 확인해 주세요.");
    const rows = await db()`DELETE FROM user_blocks WHERE blocker_id=${user.id} AND blocked_id=${userId} RETURNING blocked_id`;
    return rows.length ? Response.json({ unblocked: true }) : jsonError("차단 목록에서 찾을 수 없어요.", 404);
  } catch (error) { return socialApiError("blocks DELETE", error); }
}
