import { currentRoomUserId } from "@/lib/current-room-user";
import { roomDb, roomError } from "@/lib/rooms";
import { socialApiError } from "@/lib/social-api-error";
export const runtime="nodejs";
export const preferredRegion="icn1";
const headers={"Cache-Control":"no-store"};
async function status(userId:string){
  const [profile]=await roomDb()`SELECT allow_room_invites FROM user_profiles WHERE user_id=${userId}`;
  const [invite]=profile?.allow_room_invites ? await roomDb()`SELECT n.id,n.room_id AS "roomId",p.nickname AS name,r.title
    FROM app_notifications n JOIN game_rooms r ON r.id=n.room_id JOIN user_profiles p ON p.user_id=n.actor_id
    WHERE n.recipient_id=${userId} AND n.kind='room_invite' AND n.read_at IS NULL AND n.created_at>${Date.now()-120000}
      AND r.status='waiting' AND r.expires_at>${Date.now()} AND NOT r.test_mode ORDER BY n.created_at DESC LIMIT 1` : [];
  return Response.json({allowed:profile?.allow_room_invites??false,invite:invite??null},{headers});
}
export async function GET(){try{const id=await currentRoomUserId();return id?await status(id):roomError('로그인이 필요해요.',401);}catch(e){return socialApiError('availability GET',e);}}
export async function POST(){try{
  const id=await currentRoomUserId();if(!id)return roomError('로그인이 필요해요.',401);
  await roomDb()`UPDATE user_profiles SET last_seen_at=${Date.now()} WHERE user_id=${id} AND last_seen_at<${Date.now()-20000}`;
  return await status(id);
}catch(e){return socialApiError('availability POST',e);}}
export async function PATCH(request:Request){try{
  const id=await currentRoomUserId();if(!id)return roomError('로그인이 필요해요.',401);
  const body=await request.json().catch(()=>null);
  if(typeof body?.allowed!=='boolean')return roomError('초대 수신 설정을 확인해 주세요.');
  const rows=await roomDb()`UPDATE user_profiles SET allow_room_invites=${body.allowed},last_seen_at=${Date.now()} WHERE user_id=${id} RETURNING user_id`;
  if(!rows.length)return roomError('프로필을 확인하려면 다시 로그인해 주세요.',409);
  return await status(id);
}catch(e){return socialApiError('availability PATCH',e);}}
