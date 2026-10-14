"use client";
import { useState } from "react";
import { Dialog } from "radix-ui";
import { Check,Images,X } from "lucide-react";
import type { RoomState } from "@/components/game-room";
import { RoomArtGallery } from "@/components/room-art-gallery";
export function RoomResultDialog({room,busy,botBusy,onAction,onBotReady}:{room:RoomState;busy:boolean;botBusy:boolean;onAction:(action:string,values?:Record<string,unknown>)=>void;onBotReady:()=>void}){
 const [open,setOpen]=useState(true),[showArt,setShowArt]=useState(false);
 const me=room.me,ready=room.members.filter(m=>m.ready).length,allReady=room.members.length>=3&&ready===room.members.length;
 const title=room.gameType==='mafia'?(room.winner==='players'?'마피아를 찾아냈어요!':'이번엔 마피아의 승리!'):(room.relay?.final?.correct?'함께 그린 그림이 통했어요!':'아쉽지만, 다음 판이 있죠!');
 const votes=room.members.reduce<Record<string,number>>((acc,m)=>{if(m.voteFor)acc[m.voteFor]=(acc[m.voteFor]??0)+1;return acc;},{});
 const arts=room.gameType==='mafia'?room.members.map(m=>({id:m.id,name:m.nickname,image:m.profileImage,strokes:m.drawing??[],aspect:m.drawingAspect??500/340,label:`${votes[m.id]??0}표${m.id===room.oddUserId?' · 마피아':''}`})):(room.relay?.entries??[]).filter(e=>e.kind==='drawing').map(e=>({id:String(e.turnIndex),name:room.members.find(m=>m.id===e.userId)?.nickname??'친구',image:room.members.find(m=>m.id===e.userId)?.profileImage,strokes:e.drawing??[],aspect:e.drawingAspect,label:`${e.turnIndex+1}번째 그림`}));
 return <><section className="clay-surface mafia-panel room-result-summary"><div><h2>{title}</h2><p>{ready}/{room.memberCount}명 다음 판 준비</p></div><button type="button" className="clay-primary" onClick={()=>setOpen(true)}>결과 · 다음 판</button></section><Dialog.Root open={open} onOpenChange={setOpen}><Dialog.Portal><Dialog.Overlay className="room-dialog-overlay"/><Dialog.Content className="room-dialog room-result-dialog"><Dialog.Close className="room-dialog-close" aria-label="결과창 닫기"><X size={20}/></Dialog.Close><span className="room-result-check"><Check size={27}/></span><Dialog.Title>{title}</Dialog.Title><Dialog.Description>{room.gameType==='mafia'?`마피아는 ${room.members.find(m=>m.id===room.oddUserId)?.nickname??'친구'}님이었어요.`:'그림도, 결과도 여기서 확인해 보세요.'}</Dialog.Description>
 <div className="room-result-body"><div className="mafia-reveal"><span>{room.gameType==='mafia'?'친구들의 단어':'제시어'}<strong>{room.gameType==='mafia'?room.commonWord:room.relay?.seedWord}</strong></span><span>{room.gameType==='mafia'?'마피아의 단어':'마지막 답'}<strong>{room.gameType==='mafia'?room.oddWord:room.relay?.final?.guess||'시간 초과'}</strong></span></div>
 {room.gameType==='relay'&&room.relay?.final&&<div className="room-result-scores">{room.relay.final.scores.map(s=><span key={s.userId}>{room.members.find(m=>m.id===s.userId)?.nickname} <strong>+{s.points}</strong></span>)}</div>}
 <button type="button" className="room-result-art-toggle" aria-expanded={showArt} onClick={()=>setShowArt(!showArt)}><Images size={17}/>{showArt?'그림 접기':'그림을 확인해 볼까요?'}</button>{showArt&&<RoomArtGallery items={arts}/>}
 <div className="room-ready-chips" aria-label="다음 판 준비 상태">{room.members.map(m=><span className={m.ready?'ready':''} key={m.id}>{m.ready&&<Check size={12}/>} {m.nickname}</span>)}</div></div>
 <div className="room-result-footer"><p>{ready}/{room.memberCount}명 준비 · 모두 준비하면 방장이 시작해요.</p>{me&&<div className="room-lobby-actions"><button type="button" className={me.ready?'mafia-soft-button':'clay-primary'} disabled={busy} onClick={()=>onAction('ready',{ready:!me.ready})}>{me.ready?'준비 취소':'다음 판 바로 준비'}</button>{room.testMode&&<button type="button" className="mafia-soft-button" disabled={botBusy} onClick={onBotReady}>봇 모두 준비</button>}{me.isHost&&<button type="button" className="clay-primary" disabled={busy||!allReady} onClick={()=>onAction('start')}>다음 판 시작</button>}</div>}<small>다음 판을 시작하면 이전 그림과 결과가 정리돼요. 결과는 약 30분간 유지됩니다.</small></div>
 </Dialog.Content></Dialog.Portal></Dialog.Root></>;
}
