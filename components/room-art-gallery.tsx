"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { memo, useRef, useState } from "react";
import { StrokeArt } from "@/components/drawing-board";
import { DrawingStreamPlaceholder } from "@/components/drawing-stream-placeholder";
import type { Stroke } from "@/lib/game";

export type RoomArt = {
  id: string;
  name: string;
  image?: string | null;
  strokes: Stroke[];
  aspect: number;
  label: string;
};

export const RoomArtGallery = memo(function RoomArtGallery({
  items,
  onItemSelect,
  actionSelectedId,
  actionDisabledIds = [],
  chatBubbles,
}: {
  items: RoomArt[];
  onItemSelect?: (id: string) => void;
  actionSelectedId?: string;
  actionDisabledIds?: string[];
  chatBubbles?: Record<string, string>;
}) {
  const [selected, setSelected] = useState("");
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const art = items.find(item => item.id === selected) ?? items[0];
  if (!art) return <p className="mafia-notice">아직 표시할 그림이 없어요.</p>;
  const activeIndex = items.findIndex(item => item.id === art.id);
  const selectItem = (id: string, selectAction = true) => {
    setSelected(id);
    if (selectAction && !actionDisabledIds.includes(id)) onItemSelect?.(id);
  };
  const selectByOffset = (offset: number) => {
    if (items.length < 2) return;
    const next = (activeIndex + offset + items.length) % items.length;
    selectItem(items[next].id, true);
  };

  return <div className="room-art-viewer">
    <div className="room-art-tabs" role="group" aria-label={onItemSelect ? "그림을 보고 투표할 사람 선택" : "보고 싶은 그림 선택"}>
      {items.map(item => {
        const isActionSelected = item.id === actionSelectedId;
        const isActionDisabled = actionDisabledIds.includes(item.id);
        return <button key={item.id} type="button" data-viewing={item.id === art.id} aria-pressed={onItemSelect ? isActionSelected : item.id === art.id}
          aria-label={`${item.name}${isActionDisabled ? " · 투표할 수 없음" : isActionSelected ? " · 투표 대상으로 선택됨" : onItemSelect ? " · 그림 확인 및 투표 선택" : ""}`}
          className={`${isActionSelected ? "is-vote-target" : ""}${chatBubbles?.[item.id] ? " has-chat-bubble" : ""}`} onClick={() => selectItem(item.id)}>
          {chatBubbles?.[item.id] && <span key={`${item.id}:${chatBubbles[item.id]}`} className={`room-art-chat-bubble${chatBubbles[item.id] === "···" ? " is-typing" : chatBubbles[item.id] === "+1" ? " is-chat-count" : " is-reaction"}`} aria-live="polite">{chatBubbles[item.id]}</span>}
          {item.image?.startsWith("https://")
            ? <Image src={item.image} width={30} height={30} alt="" unoptimized referrerPolicy="no-referrer" />
            : <span className="room-art-initial">{item.name.slice(0, 1)}</span>}
          <span>{item.name}</span>
        </button>;
      })}
    </div>
    <div className="room-art-caption" aria-live="polite"><strong>{art.name}</strong><span>{art.label} · {activeIndex + 1}/{items.length}</span></div>
    {onItemSelect && <p className="room-art-timeout-note">시간 내에 선택하지 않으면 랜덤으로 선택됩니다.</p>}
    <div className="room-art-canvas" tabIndex={0} onKeyDown={event => { if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); selectByOffset(event.key === "ArrowLeft" ? -1 : 1); } }} onTouchCancel={() => { touchStart.current = null; }} role="group" aria-roledescription="그림 갤러리"
      aria-label={`${art.name}의 그림. 좌우로 밀어 다른 그림을 볼 수 있어요.`}
      onTouchStart={event => { const touch = event.touches[0]; touchStart.current = { x: touch.clientX, y: touch.clientY }; }}
      onTouchEnd={event => {
        const start = touchStart.current;
        touchStart.current = null;
        if (!start || items.length < 2) return;
        const touch = event.changedTouches[0];
        const dx = touch.clientX - start.x, dy = touch.clientY - start.y;
        if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.25) selectByOffset(dx < 0 ? 1 : -1);
      }}>
      {art.strokes.length ? <StrokeArt strokes={art.strokes} aspect={art.aspect} />
        : art.label.includes("그리는") ? <DrawingStreamPlaceholder />
          : <div className="mafia-no-drawing">아직 그림이 없어요.</div>}
      {items.length > 1 && <>
        <button type="button" className="room-art-step previous" aria-label="이전 사람 그림" onClick={() => selectByOffset(-1)}><ChevronLeft size={19} /></button>
        <button type="button" className="room-art-step next" aria-label="다음 사람 그림" onClick={() => selectByOffset(1)}><ChevronRight size={19} /></button>
      </>}
    </div>
  </div>;
});
