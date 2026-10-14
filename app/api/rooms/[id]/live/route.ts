import { currentRoomUserId } from "@/lib/current-room-user";
import { safeStrokes } from "@/lib/game";
import { liveContext, persistLiveFrame } from "@/lib/room-live";
import { roomDb, roomError, validRoomId } from "@/lib/rooms";
import { socialApiError } from "@/lib/social-api-error";
export const runtime = "nodejs";
export const preferredRegion = "icn1";
type Ctx = { params: Promise<{ id: string }> };
const headers = { "Cache-Control": "no-store" };
export async function GET(_request: Request, { params }: Ctx) {
  try {
    const [userId, { id }] = await Promise.all([currentRoomUserId(), params]);
    if (!userId) return roomError("로그인이 필요해요.",401);
    if (!validRoomId(id)) return roomError("방을 찾을 수 없어요.",404);
    const room=await liveContext(id,userId);
    if (!room) return roomError("참여한 방에서만 그림을 볼 수 있어요.",403);
    const readable=room.status==='drawing' && room.own_drawing!==null || room.status==='relay';
    const rows=readable ? await roomDb()`SELECT actor_id AS "userId",round_id AS "roundId",turn_index AS "turnIndex",
      version::float8 AS version,strokes,active,aspect FROM room_live_drawings
      WHERE room_id=${id} AND round_id=${room.round_id} AND turn_index=${room.turn_index}
        AND actor_id<>${userId} AND (${room.game_type==='mafia'} OR actor_id=${room.artist_id})` : [];
    return Response.json({roundId:room.round_id,turnIndex:room.turn_index,status:room.status,stateVersion:Number(room.state_version),drawings:rows},{headers});
  } catch(error){return socialApiError('room live GET',error);}
}
export async function POST(request: Request,{params}:Ctx){
  try {
    const [userId,{id}]=await Promise.all([currentRoomUserId(),params]);
    if(!userId)return roomError('로그인이 필요해요.',401);
    if(!validRoomId(id))return roomError('방을 찾을 수 없어요.',404);
    const raw=await request.text();
    if(raw.length>120000)return roomError('그림 데이터가 너무 커요.',413);
    let b;try{b=JSON.parse(raw);}catch{return roomError('그림을 확인해 주세요.');}
    const strokes=safeStrokes(b?.strokes), active=b?.active==null?null:safeStrokes([b.active])?.[0];
    if(!strokes || b?.active!=null && !active || !Number.isSafeInteger(b?.version) || b.version<0 || !Number.isFinite(b?.aspect) || b.aspect<.3 || b.aspect>6
      || strokes.reduce((n,s)=>n+s.points.length,0)+(active?.points.length??0)>3000) return roomError('그림 형식을 확인해 주세요.');
    const room=await liveContext(id,userId);
    if(!room)return roomError('참가자만 그림을 보낼 수 있어요.',403);
    if(b.roundId!==room.round_id || b.turnIndex!==room.turn_index)return roomError('이미 다음 차례로 넘어갔어요.',409);
    if(!(room.status==='drawing' && room.own_drawing===null || room.status==='relay' && room.artist_id===userId))return roomError('현재 그림을 그리는 차례가 아니에요.',403);
    await persistLiveFrame(roomDb(),id,{userId,roundId:room.round_id,turnIndex:room.turn_index,version:b.version,strokes,active:active??null,aspect:b.aspect});
    return Response.json({ok:true},{headers});
  }catch(error){return socialApiError('room live POST',error);}
}
