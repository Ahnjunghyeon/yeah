"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext,useContext,useEffect,useRef,useState,type ReactNode } from "react";
import { BellOff, X } from "lucide-react";
import { createClient } from "@/lib/supabase/browser";
import type { RealtimeChannel } from "@supabase/supabase-js";
type Invitation={id:string;roomId:string;name:string;title:string};
type Availability={signedIn:boolean;allowed:boolean|null;busy:boolean;error:string;change:(allowed:boolean)=>void};
const Context=createContext<Availability>({signedIn:false,allowed:null,busy:false,error:"",change:()=>{}});
export function RoomPresence({userId,children}:{userId:string|null;children:ReactNode}){
 const [allowed,setAllowed]=useState<boolean|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [invite,setInvite]=useState<Invitation|null>(null),[dismissed,setDismissed]=useState<string|null>(null);
 const path=usePathname(),pending=useRef(false),mutation=useRef(false);
 useEffect(()=>{
  if(!userId)return;
  let active=true;const controller=new AbortController();
  const refresh=async(heartbeat=false)=>{
   if(pending.current||document.visibilityState!=="visible")return;
   pending.current=true;
   try{
    const res=await fetch('/api/availability',{method:heartbeat?'POST':'GET',cache:'no-store',signal:controller.signal});
    const data=await res.json();if(!res.ok)throw Error(data.error||'초대 설정을 불러오지 못했어요.');
    if(active){if(!mutation.current)setAllowed(data.allowed);setInvite(data.invite);setError("");}
   }catch(e){if(active)setError(e instanceof Error?e.message:'연결을 확인해 주세요.');}
   finally{pending.current=false;}
  };
  void refresh(true);
  const timer=window.setInterval(()=>void refresh(true),30000);
  const visible=()=>void refresh(true);
  document.addEventListener('visibilitychange',visible);
  const supabase=createClient();let channel:RealtimeChannel|null=null;
  void supabase.auth.getSession().then(async({data})=>{
   if(!active||!data.session)return;
   await supabase.realtime.setAuth(data.session.access_token);if(!active)return;
   channel=supabase.channel(`ye-inbox:${userId}`,{config:{private:true}}).on('broadcast',{event:'invite'},()=>{
    void refresh();window.dispatchEvent(new Event('yoiyoi:notifications'));
   }).subscribe();
  }).catch(()=>{});
  return()=>{active=false;controller.abort();window.clearInterval(timer);document.removeEventListener('visibilitychange',visible);if(channel)void supabase.removeChannel(channel);};
 },[userId]);
 async function change(next:boolean){
  if(busy||!userId)return;
  const before=allowed;mutation.current=true;setBusy(true);setAllowed(next);setError("");
  try{const res=await fetch('/api/availability',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({allowed:next})});
   const data=await res.json();if(!res.ok)throw Error(data.error||'저장하지 못했어요.');setAllowed(data.allowed);if(!data.allowed)setInvite(null);
  }catch(e){setAllowed(before);setError(e instanceof Error?e.message:'저장하지 못했어요.');}
  finally{mutation.current=false;setBusy(false);}
 }
 function dismiss(){if(!invite)return;setDismissed(invite.id);void fetch('/api/notifications',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:invite.id})}).then(()=>window.dispatchEvent(new Event('yoiyoi:notifications'))).catch(()=>{});}
 return <Context.Provider value={{signedIn:!!userId,allowed,busy,error,change}}>{children}
 {allowed&&invite&&invite.id!==dismissed&&path!==`/rooms/${invite.roomId}`&&<aside className="room-invite-toast" aria-live="polite"><div><strong>{invite.name}님이 초대했어요</strong><span>{invite.title}</span></div><Link href={`/rooms/${invite.roomId}`} onClick={dismiss}>방 보기</Link><button type="button" onClick={dismiss} aria-label="초대 알림 닫기"><X size={18}/></button></aside>}
 </Context.Provider>;
}
export function InvitePreference(){
 const state=useContext(Context);
 if(!state.signedIn)return null;
 return <div className="invite-preference"><label><BellOff size={18}/><span>게임 초대 끄기</span><input type="checkbox" checked={state.allowed!==true} disabled={state.busy||state.allowed===null} onChange={e=>state.change(!e.target.checked)}/></label><small>해제하면 최근 접속 목록에 이름·사진이 표시되고 다른 회원의 방 초대를 받을 수 있어요.</small>{state.error&&<p role="alert">{state.error}</p>}</div>;
}
