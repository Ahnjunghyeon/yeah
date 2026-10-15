"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect,useState } from "react";
import { Dialog } from "radix-ui";
import { Power,Send,UserRoundPlus,X } from "lucide-react";
import { readApiResponse } from "@/lib/read-api-response";
type Person={id:string;name:string;image:string|null;online:boolean;allowed:boolean;friend:boolean};
export function RoomInvites({roomId,memberIds,onCloseRoom}:{roomId:string;memberIds:string[];onCloseRoom:()=>void}){
 const [open,setOpen]=useState(false),[people,setPeople]=useState<Person[]|null>(null),[friendsOnly,setFriendsOnly]=useState(false);
 const [tab,setTab]=useState<'friends'|'online'>('friends'),[sent,setSent]=useState<string[]>([]),[busyId,setBusyId]=useState(''),[error,setError]=useState('');
 useEffect(()=>{
  if(!open)return;let active=true;let loading=false;
  const load=async()=>{if(loading||document.visibilityState!=="visible")return;loading=true;try{
   const response=await fetch(`/api/rooms/${roomId}/invite`,{cache:'no-store'});
   const result=await readApiResponse<{people:Person[];friendsOnly:boolean}>(response);
   if(active){setPeople(result.people);setFriendsOnly(result.friendsOnly);}
  }catch(e){if(active)setError(e instanceof Error?e.message:'목록을 불러오지 못했어요.');}finally{loading=false;}};
  void load();const timer=window.setInterval(()=>void load(),20000);return()=>{active=false;window.clearInterval(timer);};
 },[roomId,open]);
 async function invite(person:Person){setBusyId(person.id);setError('');try{
  const response=await fetch(`/api/rooms/${roomId}/invite`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({friendId:person.id})});
  await readApiResponse(response);setSent(previous=>[...previous,person.id]);
 }catch(e){setError(e instanceof Error?e.message:'초대하지 못했어요.');}finally{setBusyId('');}}
 const available=people?.filter(p=>!memberIds.includes(p.id)&&(tab==='friends'?p.friend:p.online&&p.allowed))??[];
 return <Dialog.Root open={open} onOpenChange={setOpen}><Dialog.Trigger asChild><button type="button" className="room-invite-trigger"><UserRoundPlus size={18}/> 친구·접속자 초대</button></Dialog.Trigger>
 <Dialog.Portal><Dialog.Overlay className="room-dialog-overlay"/><Dialog.Content className="room-dialog room-invite-dialog"><Dialog.Title>누구와 함께할까요?</Dialog.Title><Dialog.Description>초대를 허용한 회원에게 방 알림을 보내요.</Dialog.Description><Dialog.Close className="room-dialog-close" aria-label="초대창 닫기"><X size={20}/></Dialog.Close>
 <div className="room-dialog-tabs" role="group" aria-label="초대 대상"><button type="button" aria-pressed={tab==='friends'} onClick={()=>setTab('friends')}>내 친구</button><button type="button" aria-pressed={tab==='online'} onClick={()=>setTab('online')}>지금 접속 중</button></div>
 {friendsOnly&&<p className="room-dialog-note">친구방에서는 연결된 친구만 초대할 수 있어요.</p>}
 <div className="room-dialog-scroll">{people===null&&!error?<p>목록을 불러오는 중…</p>:available.length?available.map(p=><div className="room-invite-friend" key={p.id}><span className="room-invite-avatar">{p.image?.startsWith('https://')?<Image src={p.image} width={38} height={38} alt="" unoptimized referrerPolicy="no-referrer"/>:p.name.slice(0,1)}</span><div><strong>{p.name}</strong><small><i className={p.online?'is-online':''}/>{!p.allowed?'초대 받지 않음':p.online?'접속 중':'오프라인'}</small></div><button type="button" disabled={!!busyId||!p.allowed||sent.includes(p.id)} onClick={()=>void invite(p)}><Send size={14}/>{sent.includes(p.id)?'보냄':busyId===p.id?'보내는 중':'초대'}</button></div>):<div className="room-invites-empty">{tab==='friends'?<>초대할 친구가 아직 없어요. <Link href="/friends">친구 찾기</Link></>:'초대를 허용한 접속자가 아직 없어요.'}</div>}</div>
 <p className="room-dialog-note">접속 표시는 최근 90초 활동 기준입니다. 최대 48명을 표시하며, 게임 중인 회원은 제외해요.</p>{error&&<p className="mafia-error" role="alert">{error}</p>}
 <div className="room-dialog-footer"><button type="button" className="room-close-action" onClick={onCloseRoom}><Power size={15}/> 방 닫기</button></div>
 </Dialog.Content></Dialog.Portal></Dialog.Root>;
}
