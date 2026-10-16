import { currentRoomUserId } from "@/lib/current-room-user";
import { friendPair } from "@/lib/social";
import { socialApiError } from "@/lib/social-api-error";
import { roomDb, roomError, validRoomId } from "@/lib/rooms";
export const runtime="nodejs";
type Ctx={params:Promise<{id:string}>};
const headers={"Cache-Control":"no-store"};
export async function GET(_request:Request,{params}:Ctx){try{
  const [userId,{id}]=await Promise.all([currentRoomUserId(),params]);
  if(!userId)return roomError('로그인이 필요해요.',401);
  if(!validRoomId(id))return roomError('방을 찾을 수 없어요.',404);
  const [room]=await roomDb()`SELECT visibility FROM game_rooms WHERE id=${id} AND host_user_id=${userId}
    AND NOT test_mode AND status='waiting' AND expires_at>${Date.now()}`;
  if(!room)return roomError('방장만 대기실에서 초대할 수 있어요.',403);
  const people=await roomDb()`SELECT p.user_id AS id,p.nickname AS name,p.profile_image AS image,p.allow_room_invites AS allowed,
    (p.allow_room_invites AND p.last_seen_at>${Date.now()-90000}) AS online,
    EXISTS(SELECT 1 FROM friendships f WHERE f.user_low=LEAST(p.user_id,${userId}::uuid) AND f.user_high=GREATEST(p.user_id,${userId}::uuid) AND f.status='accepted') AS friend
    FROM user_profiles p WHERE p.user_id<>${userId}
      AND NOT EXISTS(SELECT 1 FROM user_blocks b WHERE (b.blocker_id=${userId} AND b.blocked_id=p.user_id) OR (b.blocker_id=p.user_id AND b.blocked_id=${userId}))
      AND NOT EXISTS(SELECT 1 FROM game_members m WHERE m.room_id=${id} AND m.user_id=p.user_id)
      AND (EXISTS(SELECT 1 FROM friendships f WHERE f.user_low=LEAST(p.user_id,${userId}::uuid) AND f.user_high=GREATEST(p.user_id,${userId}::uuid) AND f.status='accepted')
        OR (${room.visibility==='public'} AND p.allow_room_invites AND p.last_seen_at>${Date.now()-90000}))
      AND NOT EXISTS(SELECT 1 FROM game_members m JOIN game_rooms r ON r.id=m.room_id WHERE m.user_id=p.user_id AND r.status IN ('drawing','voting','relay') AND r.expires_at>${Date.now()})
    ORDER BY friend DESC,online DESC,p.nickname LIMIT 48`;
  return Response.json({people,friendsOnly:room.visibility==='friends'},{headers});
}catch(e){return socialApiError('room invite GET',e);}}
export async function POST(request:Request,{params}:Ctx){try{
  const [userId,{id}]=await Promise.all([currentRoomUserId(),params]);
  if(!userId)return roomError('로그인이 필요해요.',401);
  if(!validRoomId(id))return roomError('방을 찾을 수 없어요.',404);
  const body=await request.json().catch(()=>null), target=body?.friendId;
  if(typeof target!=='string'|| !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(target)||target===userId)return roomError('초대할 사람을 선택해 주세요.');
  const outcome=await roomDb().begin(async tx=>{
    const [room]=await tx`SELECT host_user_id,status,test_mode,visibility,expires_at FROM game_rooms WHERE id=${id} FOR UPDATE`;
    if(!room||room.host_user_id!==userId||room.test_mode||room.status!=='waiting'||Number(room.expires_at)<=Date.now())return '대기 중인 내 방에서만 초대할 수 있어요.';
    await tx`SELECT pg_advisory_xact_lock(hashtext(${`room-invite:${userId}`}))`;
    const [receiver]=await tx`SELECT allow_room_invites,last_seen_at FROM user_profiles WHERE user_id=${target} FOR UPDATE`;
    if(!receiver?.allow_room_invites)return '이 사용자는 게임 초대를 받지 않고 있어요.';
    const blocked=await tx`SELECT 1 FROM user_blocks WHERE (blocker_id=${userId} AND blocked_id=${target}) OR (blocker_id=${target} AND blocked_id=${userId}) LIMIT 1`;
    if(blocked.length)return '차단한 회원에게는 초대할 수 없어요.';
    const [low,high]=friendPair(userId,target);
    const friend=await tx`SELECT 1 FROM friendships WHERE user_low=${low} AND user_high=${high} AND status='accepted'`;
    if(!friend.length && (room.visibility==='friends'||Number(receiver.last_seen_at)<Date.now()-90000))return '친구방은 친구만, 전체방은 접속 중인 회원에게 초대할 수 있어요.';
    const joined=await tx`SELECT 1 FROM game_members WHERE room_id=${id} AND user_id=${target}`;
    if(joined.length)return '이미 방에 들어온 친구예요.';
    const active=await tx`SELECT 1 FROM game_members m JOIN game_rooms r ON r.id=m.room_id WHERE m.user_id=${target} AND r.status IN ('drawing','voting','relay') AND r.expires_at>${Date.now()} LIMIT 1`;
    if(active.length)return '이 사용자는 다른 게임을 진행 중이에요.';
    const [limit]=await tx`SELECT count(*)::int AS n FROM app_notifications WHERE actor_id=${userId} AND kind='room_invite' AND created_at>${Date.now()-60000}`;
    if(limit.n>=10)return '초대는 1분에 10번까지 보낼 수 있어요. 잠시 기다려 주세요.';
    const sent=await tx`SELECT 1 FROM app_notifications WHERE actor_id=${userId} AND recipient_id=${target} AND kind='room_invite'
      AND (room_id=${id} OR created_at>${Date.now()-60000}) LIMIT 1`;
    if(sent.length)return '이미 초대했어요. 상대방의 참여를 기다려 주세요.';
    await tx`INSERT INTO app_notifications(id,recipient_id,actor_id,room_id,kind,created_at)
      VALUES(${crypto.randomUUID()},${target},${userId},${id},'room_invite',${Date.now()})`;
    return null;
  });
  return outcome?roomError(outcome,409):Response.json({sent:true},{headers});
}catch(e){return socialApiError('room invite POST',e);}}
