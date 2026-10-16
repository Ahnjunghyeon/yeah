import { currentUser } from "@/lib/current-user";
import { db, jsonError } from "@/lib/game";
import { ensureProfile, friendPair } from "@/lib/social";
import { socialApiError } from "@/lib/social-api-error";
import { friendTag, parseFriendSearch } from "@/lib/friend-identity";

export const runtime = "nodejs";
type Input = { action?: unknown; userId?: unknown; name?: unknown; tag?: unknown };

export async function GET(request: Request) {
  try {
  const user = await currentUser();
  if (!user) return jsonError("로그인이 필요해요.", 401);
  const search = new URL(request.url).searchParams.get("search");
  if (search !== null) {
    const identity = parseFriendSearch(search);
    if (!identity) return jsonError("이름과 #숫자 4자리를 함께 입력해 주세요.");
    const matches = await db()`SELECT user_id,nickname,profile_image,friend_code
      FROM user_profiles WHERE user_id<>${user.id}
      AND lower(nickname)=lower(${identity.name})
      AND RIGHT('0000' || regexp_replace(friend_code,'[^0-9]','','g'),4)=${identity.tag}
      AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE (b.blocker_id=${user.id} AND b.blocked_id=user_profiles.user_id) OR (b.blocker_id=user_profiles.user_id AND b.blocked_id=${user.id}))
      ORDER BY nickname,user_id LIMIT 12`;
    return Response.json({ results: matches.map(row => ({ id: row.user_id, name: row.nickname,
      image: row.profile_image, tag: friendTag(row.friend_code) })) });
  }
  const profile = await ensureProfile(user);
  const rows = await db()`SELECT p.user_id,p.nickname,p.profile_image,f.status,f.requested_by
    FROM friendships f JOIN user_profiles p ON p.user_id=CASE WHEN f.user_low=${user.id} THEN f.user_high ELSE f.user_low END
    WHERE (f.user_low=${user.id} OR f.user_high=${user.id})
      AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE (b.blocker_id=${user.id} AND b.blocked_id=p.user_id) OR (b.blocker_id=p.user_id AND b.blocked_id=${user.id}))
    ORDER BY f.created_at DESC LIMIT 100`;
  return Response.json({ identity: { name: profile.nickname, tag: friendTag(profile.friend_code) },
    friends: rows.filter(row => row.status === "accepted").map(row => ({ id: row.user_id, name: row.nickname, image: row.profile_image })),
    incoming: rows.filter(row => row.status === "pending" && row.requested_by !== user.id).map(row => ({ id: row.user_id, name: row.nickname, image: row.profile_image })),
    outgoing: rows.filter(row => row.status === "pending" && row.requested_by === user.id).map(row => ({ id: row.user_id, name: row.nickname, image: row.profile_image })),
  });
  } catch (error) { return socialApiError("friends GET", error); }
}

export async function POST(request: Request) {
  try {
  const user = await currentUser();
  if (!user) return jsonError("로그인이 필요해요.", 401);
  let body: Input;
  try { body = await request.json() as Input; } catch { return jsonError("입력 내용을 확인해 주세요."); }
  const database = db();
  await ensureProfile(user);
  const now = Date.now();
  if (body.action === "request") {
    const targetId = typeof body.userId === "string" ? body.userId : "";
    if (!/^[0-9a-f-]{36}$/i.test(targetId) || targetId === user.id) return jsonError("친구를 확인해 주세요.");
    const identity = typeof body.name === "string" && typeof body.tag === "string"
      ? parseFriendSearch(`${body.name}#${body.tag}`) : null;
    if (!identity) return jsonError("이름과 #숫자 4자리를 확인해 주세요.");
    const [target] = await database`SELECT user_id FROM user_profiles
      WHERE user_id=${targetId} AND lower(nickname)=lower(${identity.name})
      AND RIGHT('0000' || regexp_replace(friend_code,'[^0-9]','','g'),4)=${identity.tag} LIMIT 1`;
    if (!target) return jsonError("해당 사용자를 찾지 못했어요.", 404);
    const blocked = await database`SELECT 1 FROM user_blocks WHERE (blocker_id=${user.id} AND blocked_id=${target.user_id}) OR (blocker_id=${target.user_id} AND blocked_id=${user.id}) LIMIT 1`;
    if (blocked.length) return jsonError("친구 요청을 보낼 수 없는 회원이에요.", 403);
    const [low, high] = friendPair(user.id, target.user_id);
    const added = await database.begin(async tx => {
      const rows = await tx`INSERT INTO friendships (user_low,user_high,requested_by,status,created_at)
        VALUES (${low},${high},${user.id},'pending',${now}) ON CONFLICT DO NOTHING RETURNING user_low`;
      if (!rows.length) return false;
      await tx`INSERT INTO app_notifications (id,recipient_id,actor_id,kind,created_at)
        VALUES (${crypto.randomUUID()},${target.user_id},${user.id},'friend_request',${now})`;
      return true;
    });
    return added ? Response.json({ sent: true }) : jsonError("이미 친구이거나 요청을 보냈어요.", 409);
  }
  if (body.action === "accept") {
    const targetId = typeof body.userId === "string" ? body.userId : "";
    if (!/^[0-9a-f-]{36}$/i.test(targetId) || targetId === user.id) return jsonError("친구를 확인해 주세요.");
    const [low, high] = friendPair(user.id, targetId);
    const accepted = await database.begin(async tx => {
      const blocked = await tx`SELECT 1 FROM user_blocks WHERE (blocker_id=${user.id} AND blocked_id=${targetId}) OR (blocker_id=${targetId} AND blocked_id=${user.id}) LIMIT 1`;
      if (blocked.length) return false;
      const rows = await tx`UPDATE friendships SET status='accepted',accepted_at=${now}
        WHERE user_low=${low} AND user_high=${high} AND requested_by=${targetId} AND status='pending'
        RETURNING user_low`;
      if (!rows.length) return false;
      await tx`INSERT INTO app_notifications (id,recipient_id,actor_id,kind,created_at)
        VALUES (${crypto.randomUUID()},${targetId},${user.id},'friend_accept',${now})`;
      return true;
    });
    return accepted ? Response.json({ accepted: true }) : jsonError("수락할 요청이 없거나 현재 연결할 수 없는 회원이에요.", 404);
  }
  return jsonError("지원하지 않는 요청이에요.");
  } catch (error) { return socialApiError("friends POST", error); }
}

export async function DELETE(request: Request) {
  try {
  const user = await currentUser();
  if (!user) return jsonError("로그인이 필요해요.", 401);
  const targetId = new URL(request.url).searchParams.get("userId") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(targetId) || targetId === user.id) return jsonError("친구를 확인해 주세요.");
  const [low, high] = friendPair(user.id, targetId);
  const rows = await db()`DELETE FROM friendships WHERE user_low=${low} AND user_high=${high} RETURNING user_low`;
  return rows.length ? Response.json({ removed: true }) : jsonError("친구나 요청을 찾을 수 없어요.", 404);
  } catch (error) { return socialApiError("friends DELETE", error); }
}
