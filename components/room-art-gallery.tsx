"use client";
import Image from "next/image";
import { useState } from "react";
import { StrokeArt } from "@/components/drawing-board";
import type { Stroke } from "@/lib/game";
export type RoomArt={id:string;name:string;image?:string|null;strokes:Stroke[];aspect:number;label:string};
export function RoomArtGallery({items}:{items:RoomArt[]}){
 const [selected,setSelected]=useState('');
 const art=items.find(item=>item.id===selected)??items[0];
 if(!art)return <p className="mafia-notice">아직 표시할 그림이 없어요.</p>;
 return <div className="room-art-viewer"><div className="room-art-tabs" role="group" aria-label="보고 싶은 그림 선택">{items.map(item=><button key={item.id} type="button" aria-pressed={item.id===art.id} onClick={()=>setSelected(item.id)}>{item.image?.startsWith('https://')?<Image src={item.image} width={30} height={30} alt="" unoptimized referrerPolicy="no-referrer"/>:<span className="room-art-initial">{item.name.slice(0,1)}</span>}<span>{item.name}</span></button>)}</div><div className="room-art-caption"><strong>{art.name}</strong><span>{art.label}</span></div><div className="room-art-canvas">{art.strokes.length?<StrokeArt strokes={art.strokes} aspect={art.aspect}/>:<div className="mafia-no-drawing">첫 선을 기다리는 중…</div>}</div></div>;
}
