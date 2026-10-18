"use client";

import { memo, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { LoaderCircle, Send } from "lucide-react";
import type { RoomChatKind } from "@/lib/room-protocol";

export type ChatMessage = { id: string; userId: string; text: string; roundId: string; turnIndex: number; kind: RoomChatKind; createdAt?: number; status?: "sending" | "failed" };
const ROOM_REACTIONS = ["👏", "😂", "😪", "😮", "🔥"] as const;
const RoomChatComposer = memo(function RoomChatComposer({
  disabled,
  onSend,
  onTyping,
}: {
  disabled: boolean;
  onSend: (text: string) => void;
  onTyping: () => void;
}) {
  const [text, setText] = useState("");
  const inputId = useId();
  const composing = useRef(false);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = text.trim();
    if (!value || disabled || composing.current) return;
    setText("");
    onSend(value);
  }
  return <form onSubmit={submit}>
    <label className="sr-only" htmlFor={inputId}>채팅 입력</label>
    <input id={inputId} onCompositionStart={() => { composing.current = true; }} onCompositionEnd={() => { composing.current = false; }} onKeyDown={event => { if (event.key === "Enter" && (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229 || composing.current)) event.preventDefault(); }} value={text} maxLength={140} onChange={event => {
      setText(event.target.value);
      if (event.target.value.trim()) onTyping();
    }} placeholder="친구에게 한마디" />
    <button type="submit" disabled={disabled || !text.trim()} aria-label={disabled ? "메시지 전송 중" : "채팅 보내기"} aria-busy={disabled}>{disabled ? <LoaderCircle size={17} className="chat-send-spinner" /> : <Send size={17} />}</button>
  </form>;
});

type Props = {
  title: string;
  expanded: boolean;
  connected: boolean;
  sending: boolean;
  error: string;
  meId: string;
  phaseKey: string;
  members: { id: string; nickname: string }[];
  messages: ChatMessage[];
  typingUsers: Record<string, number>;
  onToggle: () => void;
  onReconnect: () => void;
  onSend: (text: string, retryId?: string) => void;
  onTyping: () => void;
};

export const RoomChatDock = memo(function RoomChatDock({ title, expanded, connected, sending, error, meId, phaseKey, members, messages, typingUsers, onToggle, onReconnect, onSend, onTyping }: Props) {
  const [chatOpacity, setChatOpacity] = useState(40);
  const contentId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  const names = useMemo(() => new Map(members.map(member => [member.id, member.nickname])), [members]);
  useEffect(() => {
    if (expanded) {
      followLatest.current = true;
      const list = listRef.current;
      if (list) list.scrollTop = list.scrollHeight;
    }
  }, [expanded, phaseKey]);
  useEffect(() => {
    const list = listRef.current;
    if (list && followLatest.current) list.scrollTop = list.scrollHeight;
  }, [messages, typingUsers]);
  return <div className={`relay-chat room-phase-chat room-chat-dock ${expanded ? "is-expanded" : ""}`} style={{ "--chat-surface-alpha": chatOpacity / 100 } as CSSProperties}>
    <button type="button" className="room-chat-dock-trigger" onClick={onToggle} aria-expanded={expanded} aria-controls={contentId}>
      <span className="room-chat-dock-grip" aria-hidden="true"/><span className="room-chat-dock-trigger-copy"><strong>{title}</strong><small>{connected ? "눌러서 대화 보기 · 실시간 연결됨" : error ? "눌러서 대화 보기 · 연결 확인 중" : "눌러서 대화 보기 · 연결 중"}</small></span>
      {messages.length > 0 && <span className="room-chat-message-count" aria-label={`${messages.length}개 메시지`}>{messages.length}</span>}<span className="room-chat-dock-chevron" aria-hidden="true">⌃</span>
    </button>
    {expanded && <div className="room-chat-dock-content" id={contentId}>
      <div ref={listRef} className="relay-chat-list" role="log" aria-label="게임 채팅 메시지" aria-live="polite" onScroll={event => { const el = event.currentTarget; followLatest.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }}>{messages.length ? messages.map(message => <p key={message.id} className={`${message.userId === meId ? "mine" : ""} ${message.status ? `chat-${message.status}` : ""}`}><strong>{names.get(message.userId) ?? "친구"}</strong><span>{message.text}</span>{message.status === "sending" && <small className="room-chat-pending" role="status">보내는 중…</small>}{message.status === "failed" && <button type="button" className="room-chat-retry" onClick={() => onSend(message.text, message.id)}>전송 실패 · 다시 보내기</button>}</p>) : <span>아직 대화가 없어요.</span>}{Object.keys(typingUsers).filter(userId=>userId!==meId).map(userId=><p className="room-typing" key={`typing-${userId}`}><strong>{names.get(userId)??"친구"}</strong><span aria-label="입력 중"><i/><i/><i/></span></p>)}</div>
      <RoomChatComposer key={phaseKey} disabled={sending} onSend={onSend} onTyping={onTyping} />
      <div className="room-chat-quick-emojis" aria-label="빠른 이모티콘">{ROOM_REACTIONS.map(emoji=><button key={emoji} type="button" disabled={sending} aria-label={`${emoji} 채팅 보내기`} onClick={()=>onSend(emoji)}>{emoji}</button>)}<label className="room-chat-transparency"><span>불투명도</span><input type="range" min="5" max="100" step="1" value={chatOpacity} style={{ "--opacity-progress": `${((chatOpacity - 5) / 95) * 100}%` } as CSSProperties} onChange={event => setChatOpacity(Number(event.currentTarget.value))} aria-label="채팅창 배경 불투명도"/><output>{chatOpacity}%</output></label></div>
      {error && <p className="room-chat-error" role="status">{error} {!connected && <button type="button" onClick={onReconnect}>다시 연결</button>}</p>}
    </div>}
  </div>;
});
