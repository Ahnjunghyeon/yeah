import { currentUser } from "@/lib/current-user";
import { ensureProfile } from "@/lib/social";
import { socialApiError } from "@/lib/social-api-error";
import { chooseWords, ROOM_LIFETIME, roomDb, roomError, roomId, roomTitle } from "@/lib/rooms";

export const runtime = "nodejs";
export const preferredRegion = "icn1";
const noStore = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  try {
    const scope = new URL(request.url).searchParams.get("scope") ?? "public";
    if (!["public", "friends", "mine"].includes(scope)) return roomError("목록 종류를 확인해 주세요.");
    const userPromise = currentUser();
    const sql = roomDb();
    const now = Date.now();
    // On the landing page, the public room query and session check can run together.
    if (scope === "public") {
      const [rows, user] = await Promise.all([
        sql`SELECT r.id,r.title,r.game_type,r.visibility,r.status,r.created_at,
          p.nickname AS host_name,(SELECT COUNT(*)::int FROM game_members m WHERE m.room_id=r.id) AS member_count
          FROM game_rooms r JOIN user_profiles p ON p.user_id=r.host_user_id
          WHERE r.visibility='public' AND r.status='waiting' AND r.expires_at>${now}
          ORDER BY r.created_at DESC LIMIT 30`,
        userPromise,
      ]);
      return Response.json({ rooms: rows, signedIn: Boolean(user) }, { headers: noStore });
    }
    const user = await userPromise;
    if (scope !== "public" && !user) return roomError("로그인 후 친구방을 볼 수 있어요.", 401);
    const rows = scope === "friends" ? await sql`SELECT r.id,r.title,r.game_type,r.visibility,r.status,r.created_at,
        p.nickname AS host_name,(SELECT COUNT(*)::int FROM game_members m WHERE m.room_id=r.id) AS member_count
      FROM game_rooms r JOIN user_profiles p ON p.user_id=r.host_user_id
      WHERE r.visibility='friends' AND r.status='waiting' AND r.expires_at>${now}
        AND (r.host_user_id=${user!.id} OR EXISTS (SELECT 1 FROM friendships f
          WHERE f.status='accepted' AND f.user_low=LEAST(r.host_user_id,${user!.id}::uuid)
            AND f.user_high=GREATEST(r.host_user_id,${user!.id}::uuid)))
      ORDER BY r.created_at DESC LIMIT 30`
      : await sql`SELECT r.id,r.title,r.game_type,r.visibility,r.status,r.created_at,
        p.nickname AS host_name,(SELECT COUNT(*)::int FROM game_members m WHERE m.room_id=r.id) AS member_count
      FROM game_rooms r JOIN user_profiles p ON p.user_id=r.host_user_id
      WHERE r.expires_at>${now} AND EXISTS (SELECT 1 FROM game_members m WHERE m.room_id=r.id AND m.user_id=${user!.id})
        AND (r.visibility='public' OR r.host_user_id=${user!.id} OR EXISTS (SELECT 1 FROM friendships f
          WHERE f.status='accepted' AND f.user_low=LEAST(r.host_user_id,${user!.id}::uuid)
            AND f.user_high=GREATEST(r.host_user_id,${user!.id}::uuid)))
      ORDER BY r.created_at DESC LIMIT 30`;
    return Response.json({ rooms: rows, signedIn: Boolean(user) }, { headers: noStore });
  } catch (error) { return socialApiError("rooms GET", error); }
}

export async function POST(request: Request) {
  try {
    const user = await currentUser();
    if (!user) return roomError("방을 만들려면 로그인이 필요해요.", 401);
    if (Number(request.headers.get("content-length")) > 2048) return roomError("방 정보가 너무 커요.", 413);
    const body = await request.json().catch(() => null) as { title?: unknown; gameType?: unknown; visibility?: unknown } | null;
    const title = roomTitle(body?.title);
    if (!title) return roomError("방 제목을 2~30자로 입력해 주세요.");
    if (body?.gameType !== "mafia" && body?.gameType !== "relay") return roomError("게임 종류를 선택해 주세요.");
    if (body.visibility !== "public" && body.visibility !== "friends") return roomError("공개 범위를 선택해 주세요.");
    const gameType = body.gameType;
    const visibility = body.visibility;
    const profile = await ensureProfile(user);
    const sql = roomDb();
    const id = roomId();
    const now = Date.now();
    const [seed, odd] = chooseWords();
    const created = await sql.begin(async tx => {
      await tx`SELECT pg_advisory_xact_lock(hashtext(${user.id}))`;
      await tx`DELETE FROM game_rooms WHERE id IN (SELECT id FROM game_rooms WHERE expires_at<${now} LIMIT 100)`;
      const [count] = await tx<{ total: number }[]>`SELECT COUNT(*)::int AS total FROM game_rooms
        WHERE host_user_id=${user.id} AND game_type=${gameType} AND status<>'finished' AND expires_at>${now}`;
      if (count.total >= 2) return false;
      await tx`INSERT INTO game_rooms(id,host_user_id,title,game_type,visibility,status,seed_word,odd_word,created_at,expires_at)
        VALUES (${id},${user.id},${title},${gameType},${visibility},'waiting',${seed},${gameType === "mafia" ? odd : null},${now},${now + ROOM_LIFETIME})`;
      await tx`INSERT INTO game_members(room_id,user_id,nickname,joined_at) VALUES (${id},${user.id},${profile.nickname},${now})`;
      return true;
    });
    return created ? Response.json({ id }, { status: 201, headers: noStore }) : roomError("진행 중인 방은 게임 종류별로 두 개까지 만들 수 있어요. 기존 방을 마치거나 닫아 주세요.", 409);
  } catch (error) { return socialApiError("rooms POST", error); }
}
