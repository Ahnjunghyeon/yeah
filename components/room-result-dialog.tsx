"use client";

import { useState, type ReactNode } from "react";
import { Dialog } from "radix-ui";
import { Check, Images, Power, X } from "lucide-react";
import type { RoomState } from "@/components/game-room";
import { RoomArtGallery } from "@/components/room-art-gallery";

export function RoomResultDialog({
  room,
  busy,
  botBusy,
  chatPanel,
  onAction,
  onBotReady,
  onCloseRoom,
}: {
  room: RoomState;
  busy: boolean;
  botBusy: boolean;
  chatPanel: ReactNode;
  onAction: (action: string, values?: Record<string, unknown>) => void;
  onBotReady: () => void;
  onCloseRoom: () => void;
}) {
  const [open, setOpen] = useState(true);
  const [showArt, setShowArt] = useState(false);
  const me = room.me;
  const ready = room.members.filter((member) => member.ready).length;
  const allReady = room.members.length >= 3 && ready === room.members.length;
  const title = room.gameType === "mafia"
    ? room.winner === "players" ? "마피아를 찾아냈어요!" : "이번엔 마피아의 승리!"
    : room.relay?.final?.correct ? "함께 그린 그림이 통했어요!" : "아쉽지만, 다음 판이 있죠!";
  const mafiaName = room.members.find((member) => member.id === room.oddUserId)?.nickname ?? "마피아";
  const votes = room.members.reduce<Record<string, number>>((acc, member) => {
    if (member.voteFor) acc[member.voteFor] = (acc[member.voteFor] ?? 0) + 1;
    return acc;
  }, {});
  const arts = room.gameType === "mafia"
    ? room.members.map((member) => ({
      id: member.id,
      name: member.nickname,
      image: member.profileImage,
      strokes: member.drawing ?? [],
      aspect: member.drawingAspect ?? 500 / 340,
      label: `${votes[member.id] ?? 0}표${member.id === room.oddUserId ? " · 마피아" : ""}`,
    }))
    : (room.relay?.entries ?? []).filter((entry) => entry.kind === "drawing").map((entry) => ({
      id: String(entry.turnIndex),
      name: room.members.find((member) => member.id === entry.userId)?.nickname ?? "친구",
      image: room.members.find((member) => member.id === entry.userId)?.profileImage,
      strokes: entry.drawing ?? [],
      aspect: entry.drawingAspect,
      label: `${entry.turnIndex + 1}번째 그림`,
    }));

  return <>
    <section className="clay-surface mafia-panel room-result-summary">
      <div><h2>{title}</h2><p>{ready}/{room.memberCount}명 다음 판 준비</p></div>
      <button type="button" className="clay-primary" onClick={() => setOpen(true)}>결과 · 다음 판</button>
    </section>
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="room-dialog-overlay" />
        <Dialog.Content className="room-dialog room-result-dialog">
          <header className="room-result-heading">
            <div className="room-result-title-line"><span className="room-result-check"><Check size={22} /></span><div><Dialog.Title>{title}</Dialog.Title><Dialog.Description>{room.gameType === "mafia" ? "누가 어떤 단어를 받았을까요?" : "함께 그린 그림과 점수를 확인해요."}</Dialog.Description></div></div>
            <div className="room-dialog-top-actions">
              {me?.isHost && <button type="button" className="room-close-action" aria-label="방 닫기" title="방 닫기" disabled={busy} onClick={onCloseRoom}><Power size={18} /></button>}
              <Dialog.Close className="room-dialog-close" aria-label="결과창 닫기"><X size={20} /></Dialog.Close>
            </div>
          </header>
          <div className="room-result-layout">
            <section className="room-result-body" aria-label="게임 결과와 그림">
              <div className="mafia-reveal">
                <span>{room.gameType === "mafia" ? "친구들의 단어" : "제시어"}<strong>{room.gameType === "mafia" ? room.commonWord : room.relay?.seedWord}</strong></span>
                <span>{room.gameType === "mafia" ? `마피아 ${mafiaName}님의 단어` : "마지막 답"}<strong>{room.gameType === "mafia" ? room.oddWord : room.relay?.final?.guess || "시간 초과"}</strong></span>
              </div>
              {room.gameType === "relay" && room.relay?.final && <div className="room-result-scores">{room.relay.final.scores.map((score) => <span key={score.userId}>{room.members.find((member) => member.id === score.userId)?.nickname} <strong>+{score.points}</strong></span>)}</div>}
              <button type="button" className="room-result-art-toggle" aria-expanded={showArt} aria-controls="room-result-art-gallery" onClick={() => setShowArt((value) => !value)}><Images size={17} />{showArt ? "그림 접기" : `그림 확인하기 · ${arts.length}명`}</button>
              {showArt && <div id="room-result-art-gallery"><RoomArtGallery items={arts} /></div>}
            </section>
            <aside className="room-result-chat-column" aria-label="게임 종료 후 채팅">
              {chatPanel ?? <p className="room-result-chat-empty">채팅을 연결하고 있어요…</p>}
            </aside>
          </div>
          <footer className="room-result-footer">
            <p>다음 판 준비 <strong>{ready}/{room.memberCount}</strong></p>
            {me && <div className="room-lobby-actions">
              <button type="button" className={me.ready ? "mafia-soft-button" : "clay-primary"} disabled={busy} onClick={() => onAction("ready", { ready: !me.ready })}>{me.ready ? "준비 취소" : "다음 판 준비"}</button>
              {room.testMode && <button type="button" className="mafia-soft-button" disabled={botBusy} onClick={onBotReady}>봇 준비</button>}
              {me.isHost && <button type="button" className="clay-primary" disabled={busy || !allReady} onClick={() => onAction("start")}>다음 판 시작</button>}
            </div>}
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  </>;
}
