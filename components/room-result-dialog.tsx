"use client";
import { useState } from "react";
import { Dialog } from "radix-ui";
import { Check, Images, Info, Power, X } from "lucide-react";
import type { RoomState } from "@/components/game-room";
import { RoomArtGallery } from "@/components/room-art-gallery";

export type RoomReaction = { id: string; userId: string; emoji: string };

export function RoomResultDialog({ room, busy, botBusy, reactions, reactionError, onReaction, onAction, onBotReady, onCloseRoom }: {
  room: RoomState; busy: boolean; botBusy: boolean; reactions: RoomReaction[]; reactionError: string; onReaction: (emoji: string) => void;
  onAction: (action: string, values?: Record<string, unknown>) => void; onBotReady: () => void; onCloseRoom: () => void;
}) {
  const [revealOpen, setRevealOpen] = useState(room.gameType === "mafia");
  const [open, setOpen] = useState(room.gameType !== "mafia"), [showArt, setShowArt] = useState(false);
  const me = room.me;
  const readyMembers = room.members.filter(member => !member.isHost);
  const ready = readyMembers.filter(member => member.ready).length;
  const allReady = room.members.length >= 3 && readyMembers.every(member => member.ready);
  const mafia = room.members.find(member => member.id === room.oddUserId);
  const personalWin = room.gameType === "mafia" ? room.winner === (me?.id === room.oddUserId ? "mafia" : "players") : room.relay?.final?.correct === true;
  const title = room.gameType === "mafia" ? (room.winner === "players" ? "마피아를 찾아냈어요!" : "이번엔 마피아의 승리!") : (room.relay?.final?.correct ? "함께 그린 그림이 통했어요!" : "아쉽지만, 다음 판이 있죠!");
  const votes = room.members.reduce<Record<string, number>>((acc, member) => { if (member.voteFor) acc[member.voteFor] = (acc[member.voteFor] ?? 0) + 1; return acc; }, {});
  const arts = room.gameType === "mafia"
    ? room.members.map(member => ({ id: member.id, name: member.nickname, image: member.profileImage, strokes: member.drawing ?? [], aspect: member.drawingAspect ?? 500 / 340, label: `${votes[member.id] ?? 0}표${member.id === room.oddUserId ? " · 마피아" : ""}` }))
    : (room.relay?.entries ?? []).filter(entry => entry.kind === "drawing").map(entry => ({ id: String(entry.turnIndex), name: room.members.find(member => member.id === entry.userId)?.nickname ?? "친구", image: room.members.find(member => member.id === entry.userId)?.profileImage, strokes: entry.drawing ?? [], aspect: entry.drawingAspect, label: `${entry.turnIndex + 1}번째 그림` }));
  const progress = Math.min(100, room.seriesRound / room.seriesLength * 100);

  return <>
    {revealOpen && <Dialog.Root open={revealOpen} onOpenChange={() => {}}><Dialog.Portal><Dialog.Overlay className="room-dialog-overlay"/><Dialog.Content className="room-dialog room-mafia-reveal" onEscapeKeyDown={event => event.preventDefault()} onPointerDownOutside={event => event.preventDefault()}><span className="room-reveal-mark" aria-hidden="true">?</span><Dialog.Title>마피아는 {mafia?.nickname ?? "친구"}님이었습니다!</Dialog.Title><Dialog.Description>친구들의 선택을 확인해 볼까요?</Dialog.Description><button type="button" className="clay-primary room-reveal-confirm" onClick={() => { setRevealOpen(false); setOpen(true); }}>결과 확인</button></Dialog.Content></Dialog.Portal></Dialog.Root>}
    <section className="clay-surface mafia-panel room-result-summary"><div><h2>{revealOpen ? "이번 판 결과가 나왔어요" : title}</h2><p>{room.seriesComplete ? "5판을 모두 마쳤어요" : `${room.seriesRound}/${room.seriesLength}판 완료 · 다음 판 준비 ${ready}/${readyMembers.length}명`}</p></div><button type="button" className="clay-primary" onClick={() => { if (revealOpen) setRevealOpen(false); setOpen(true); }}>결과 · 다음 판</button></section>
    {!revealOpen && <Dialog.Root open={open} onOpenChange={setOpen}><Dialog.Portal><Dialog.Overlay className="room-dialog-overlay"/><Dialog.Content className={`room-dialog room-result-dialog ${personalWin ? "is-victory" : "is-missed"}`}>
      <div className="room-result-header-row"><div className="room-result-lead"><span className="room-result-check" aria-hidden="true">{personalWin ? <Check size={27}/> : "!"}</span><div><Dialog.Title>{room.seriesComplete ? "5판 모두 끝났어요" : personalWin ? "잘했어요!" : "아쉽지만, 다음 판이 있어요"}</Dialog.Title><Dialog.Description>{title}</Dialog.Description></div>{personalWin && <div className="room-confetti" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i}/>)}</div>}</div><div className="room-result-top-actions">{me?.isHost && <button type="button" className="room-close-action" disabled={busy} onClick={onCloseRoom} aria-label="방 닫기"><Power size={15}/><span>방 닫기</span></button>}<Dialog.Close className="room-dialog-close" aria-label="결과창 닫기"><X size={20}/></Dialog.Close></div></div>
      <div className="room-series-progress" aria-label={`전체 ${room.seriesLength}판 중 ${room.seriesRound}판 완료`}><span>전체 게임</span><strong>{room.seriesRound}/{room.seriesLength}판</strong><div><i style={{ width: `${progress}%` }}/></div></div>
      <div className="room-result-body"><div className="mafia-reveal"><span>{room.gameType === "mafia" ? "친구들의 단어" : "제시어"}<strong>{room.gameType === "mafia" ? room.commonWord : room.relay?.seedWord}</strong></span><span>{room.gameType === "mafia" ? `마피아 ${mafia?.nickname ?? "친구"}님의 단어` : "마지막 답"}<strong>{room.gameType === "mafia" ? room.oddWord : room.relay?.final?.guess || "시간 초과"}</strong></span></div>
        {room.gameType === "mafia" && <section className="room-result-votes" aria-label="참가자별 투표 결과"><h3>누가 누구에게 투표했을까요?</h3><div>{room.members.map(member => <p key={member.id}><span>{member.nickname}</span><span aria-hidden="true">→</span><strong>{room.members.find(target => target.id === member.voteFor)?.nickname ?? "미투표"}{member.voteFor === room.oddUserId ? " ✓" : ""}</strong></p>)}</div></section>}
        {room.gameType === "relay" && room.relay?.final && <div className="room-result-scores">{room.relay.final.scores.map(score => <span key={score.userId}>{room.members.find(member => member.id === score.userId)?.nickname} <strong>+{score.points}</strong></span>)}</div>}
        <button type="button" className="room-result-art-toggle" aria-expanded={showArt} onClick={() => setShowArt(!showArt)}><Images size={17}/>{showArt ? "그림 접기" : "그림을 확인해 볼까요?"}</button>{showArt && <RoomArtGallery items={arts}/>}
        {personalWin && <div className="room-result-reaction-tools" aria-label="결과 이모티콘"><span>리액션</span><div>{["👏","😂","🫶","😮","🔥"].map(emoji => <button key={emoji} type="button" aria-label={`${emoji} 보내기`} onClick={() => onReaction(emoji)}>{emoji}</button>)}</div></div>}
        <div className="room-ready-chips room-reaction-roster" aria-label="참가자와 다음 판 준비 상태">{room.members.map(member => <span className={`${member.ready ? "ready" : ""} room-reaction-person`} key={member.id}>{reactions.filter(reaction => reaction.userId === member.id).map(reaction => <i className="room-floating-reaction" key={reaction.id} aria-label={`${member.nickname}님의 ${reaction.emoji} 리액션`}>{reaction.emoji}</i>)}{member.ready && <Check size={12}/>} {member.nickname}</span>)}</div>{reactionError && <p className="room-reaction-error" role="status">{reactionError}</p>}
      </div>
      {room.seriesComplete && <section className="room-series-final"><h3>5판 종합 점수</h3>{room.scores.map((score, index) => <p key={score.userId}><span>{index + 1}. {score.nickname}</span><strong>{score.points}점</strong></p>)}</section>}
      <div className="room-result-footer">{room.seriesComplete ? <><p>한 게임이 끝났어요. 새 5판 게임을 열 수 있어요.</p>{me?.isHost && <button type="button" className="clay-primary" disabled={busy} onClick={() => onAction("replay")}>새 게임 시작</button>}</> : <><div className="room-result-footer-meta"><p>{ready}/{readyMembers.length}명 준비 · 참가자가 모두 준비하면 방장이 시작해요.</p><details className="room-result-info"><summary aria-label="결과 보관 안내"><Info size={13}/></summary><small>다음 그림을 시작하면 이전 라운드 그림과 결과가 정리돼요. 종합 점수는 다섯 판 동안 누적됩니다.</small></details></div>{me && <div className="room-lobby-actions">{me.isHost ? <button type="button" className="clay-primary" disabled={busy || !allReady} onClick={() => onAction("start")}>다음 그림 시작</button> : <button type="button" className={me.ready ? "mafia-soft-button" : "clay-primary"} disabled={busy} onClick={() => onAction("ready", { ready: !me.ready })}>{me.ready ? "준비 취소" : "다음 그림 준비"}</button>}{room.testMode && me.isHost && <button type="button" className="mafia-soft-button" disabled={botBusy} onClick={onBotReady}>봇 모두 준비</button>}</div>}</>}</div>
    </Dialog.Content></Dialog.Portal></Dialog.Root>}
  </>;
}
