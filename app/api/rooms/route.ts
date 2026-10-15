import { currentUser } from "@/lib/current-user";
import { currentRoomUserId } from "@/lib/current-room-user";
import { after } from "next/server";
import { ensureProfile } from "@/lib/social";
import { socialApiError } from "@/lib/social-api-error";
import { ROOM_LIFETIME, roomDb, roomError, roomId, roomTitle } from "@/lib/rooms";

export const runtime = "nodejs";
export const preferredRegion = "icn1";
const noStore = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  try {
    const scope = new URL(request.url).searchParams.get("scope") ?? "public";
    if (!["public", "friends", "mine"].includes(scope)) return roomError("목록 종류를 확인해 주세요.");
    const userPromise = currentRoomUserId();
    const sql = roomDb();
    const now = Date.now();
    // On the landing page, the public room query and session check can run together.
    if (scope === "public") {
      const [rows, userId] = await Promise.all([
        sql`SELECT r.id,r.title,r.game_type,r.visibility,r.status,r.created_at,
          p.nickname AS host_name,(SELECT COUNT(*)::int FROM game_members m WHERE m.room_id=r.id) AS member_count
          FROM game_rooms r JOIN user_profiles p ON p.user_id=r.host_user_id
          WHERE r.visibility='public' AND r.test_mode=false AND r.status='waiting' AND r.expires_at>${now}
            AND (SELECT COUNT(*) FROM game_members m WHERE m.room_id=r.id)<8
          ORDER BY r.created_at DESC LIMIT 30`,
        userPromise,
      ]);
      return Response.json({ rooms: rows, signedIn: Boolean(userId) }, { headers: noStore });
    }
    const userId = await userPromise;
    if (!userId) return roomError("로그인 후 친구방을 볼 수 있어요.", 401);
    const rows = scope === "friends" ? await sql`SELECT r.id,r.title,r.game_type,r.visibility,r.status,r.created_at,
        p.nickname AS host_name,(SELECT COUNT(*)::int FROM game_members m WHERE m.room_id=r.id) AS member_count
      FROM game_rooms r JOIN user_profiles p ON p.user_id=r.host_user_id
      WHERE r.visibility='friends' AND r.test_mode=false AND r.status='waiting' AND r.expires_at>${now}
        AND (SELECT COUNT(*) FROM game_members m WHERE m.room_id=r.id)<8
        AND (r.host_user_id=${userId} OR EXISTS (SELECT 1 FROM friendships f
          WHERE f.status='accepted' AND f.user_low=LEAST(r.host_user_id,${userId}::uuid)
            AND f.user_high=GREATEST(r.host_user_id,${userId}::uuid)))
      ORDER BY r.created_at DESC LIMIT 30`
      : await sql`SELECT r.id,r.title,r.game_type,r.visibility,r.status,r.created_at,
        p.nickname AS host_name,r.test_mode,(SELECT COUNT(*)::int FROM game_members m WHERE m.room_id=r.id) +
          (SELECT COUNT(*)::int FROM room_test_bots b WHERE b.room_id=r.id) AS member_count
      FROM game_rooms r JOIN user_profiles p ON p.user_id=r.host_user_id
      WHERE r.expires_at>${now} AND EXISTS (SELECT 1 FROM game_members m WHERE m.room_id=r.id AND m.user_id=${userId})
        AND (r.visibility='public' OR r.host_user_id=${userId} OR EXISTS (SELECT 1 FROM friendships f
          WHERE f.status='accepted' AND f.user_low=LEAST(r.host_user_id,${userId}::uuid)
            AND f.user_high=GREATEST(r.host_user_id,${userId}::uuid)))
      ORDER BY r.created_at DESC LIMIT 30`;
    return Response.json({ rooms: rows, signedIn: true }, { headers: noStore });
  } catch (error) { return socialApiError("rooms GET", error); }
}

export async function POST(request: Request) {
  try {
    const startedAt = performance.now();
    const userId = await currentRoomUserId();
    if (!userId) return roomError("방을 만들려면 로그인이 필요해요.", 401);
    if (Number(request.headers.get("content-length")) > 2048) return roomError("방 정보가 너무 커요.", 413);
    const body = await request.json().catch(() => null) as { title?: unknown; gameType?: unknown; visibility?: unknown; testMode?: unknown } | null;
    const title = roomTitle(body?.title);
    if (!title) return roomError("방 제목을 2~30자로 입력해 주세요.");
    if (body?.gameType !== "mafia" && body?.gameType !== "relay") return roomError("게임 종류를 선택해 주세요.");
    if (body.visibility !== "public" && body.visibility !== "friends") return roomError("공개 범위를 선택해 주세요.");
    const gameType = body.gameType;
    const testMode = body.testMode === true;
    const visibility = testMode ? "friends" : body.visibility;
    const sql = roomDb();
    const [existingProfile] = await sql<{ nickname: string }[]>`SELECT nickname FROM user_profiles WHERE user_id=${userId}`;
    const profile = existingProfile ?? await currentUser().then(user => user ? ensureProfile(user) : null);
    if (!profile) return roomError("프로필을 불러오지 못했어요. 다시 로그인해 주세요.", 401);
    const authDoneAt = performance.now();
    const id = roomId();
    const now = Date.now();
    const created = await sql.begin(async tx => {
      await tx`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;
      const [count] = await tx<{ total: number }[]>`SELECT COUNT(*)::int AS total FROM game_rooms
        WHERE host_user_id=${userId} AND game_type=${gameType} AND test_mode=${testMode} AND status<>'finished' AND expires_at>${now}`;
      if (count.total >= 2) return false;
      await tx`INSERT INTO game_rooms(id,host_user_id,title,game_type,visibility,test_mode,status,seed_word,odd_word,created_at,expires_at)
        VALUES (${id},${userId},${title},${gameType},${visibility},${testMode},'waiting','',NULL,${now},${now + (testMode ? 60 * 60 * 1000 : ROOM_LIFETIME)})`;
      await tx`INSERT INTO game_members(room_id,user_id,nickname,joined_at) VALUES (${id},${userId},${profile.nickname},${now})`;
      return true;
    });
    // Cleanup is bounded and does not hold the create button or the host's lock.
    after(async () => {
      try { await sql`DELETE FROM game_rooms WHERE id IN (SELECT id FROM game_rooms WHERE expires_at<${now} LIMIT 100)`; }
      catch (error) { console.error("Expired room cleanup failed", error); }
    });
    return created ? Response.json({ id }, { status: 201, headers: { ...noStore, "Server-Timing": `auth;dur=${(authDoneAt - startedAt).toFixed(1)}, db;dur=${(performance.now() - authDoneAt).toFixed(1)}` } }) : roomError("진행 중인 방은 게임 종류별로 두 개까지 만들 수 있어요. 기존 방을 마치거나 닫아 주세요.", 409);
  } catch (error) { return socialApiError("rooms POST", error); }
}
