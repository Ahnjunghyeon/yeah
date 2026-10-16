"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Ban, Bot, Check, Clock3, FlaskConical, LockKeyhole, Power, Send, UserPlus, UsersRound, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { GameIcon } from "@/components/game-icon";
import { DrawingBoard, StrokeArt } from "@/components/drawing-board";
import { RoomArtGallery, type RoomArt } from "@/components/room-art-gallery";
import { DrawingStreamPlaceholder } from "@/components/drawing-stream-placeholder";
import { RoomResultDialog, type RoomReaction } from "@/components/room-result-dialog";
import { RoomInvites } from "@/components/room-invites";
import type { Stroke } from "@/lib/game";
import { createClient } from "@/lib/supabase/browser";
import { artTopic, frameMatches, isOlderRoom, roomChatTopic, roomReactionTopic, type RoomChatKind } from "@/lib/room-protocol";
import type { LiveFrame } from "@/lib/room-live";
import type { RealtimeChannel } from "@supabase/supabase-js";

type Member = { id: string; nickname: string; profileImage: string | null; isHost: boolean; isBot: boolean; ready: boolean; submitted: boolean; voted: boolean; drawing: Stroke[] | null; drawingAspect: number | null; voteFor: string | null };
type LiveDrawing = { version?: number; strokes: Stroke[]; active: Stroke | null; aspect: number };
type ArtPayload = { roundId?: unknown; turnIndex?: unknown; version?: unknown; active?: unknown; userId?: unknown; strokes?: unknown; stroke?: unknown; index?: unknown; aspect?: unknown };
type ChatMessage = { id: string; userId: string; text: string; roundId: string; turnIndex: number; kind: RoomChatKind; createdAt?: number; status?: "sending" | "failed" };
const ROOM_REACTIONS = ["👏", "😂", "😪", "😮", "🔥"] as const;
const MemoDrawingBoard = memo(DrawingBoard);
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
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = text.trim();
    if (!value || disabled) return;
    setText("");
    onSend(value);
  }
  return <form onSubmit={submit}>
    <label className="sr-only" htmlFor="room-chat-input">채팅 입력</label>
    <input id="room-chat-input" value={text} maxLength={140} onChange={event => {
      setText(event.target.value);
      if (event.target.value.trim()) onTyping();
    }} placeholder="친구에게 한마디" />
    <button type="submit" disabled={disabled || !text.trim()} aria-label="채팅 보내기"><Send size={17} /></button>
  </form>;
});
function validStroke(value: unknown): value is Stroke {
  if (!value || typeof value !== "object") return false;
  const s = value as Stroke;
  return /^#[\da-f]{6}$/i.test(s.color) && Number.isFinite(s.width) && s.width >= 1 && s.width <= 32
    && (!s.style || ["pen", "marker", "highlighter", "dashed", "eraser"].includes(s.style))
    && Array.isArray(s.points) && s.points.length > 0 && s.points.length <= 400
    && s.points.every(p => Array.isArray(p) && p.length === 2 && p.every(n => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1))
    && (!s.pressures || (Array.isArray(s.pressures) && s.pressures.length === s.points.length && s.pressures.every(n => Number.isFinite(n) && n >= 0 && n <= 1)));
}
function liveStrokes(drawing?: LiveDrawing) {
  return drawing ? [...drawing.strokes, ...(drawing.active ? [drawing.active] : [])] : [];
}
function realtimeErrorDetails(error: unknown) {
  if (!error || typeof error !== "object") return error == null ? null : { message: String(error).slice(0, 180) };
  const value = error as { name?: unknown; message?: unknown; code?: unknown; status?: unknown; cause?: unknown };
  const cause = value.cause && typeof value.cause === "object" ? value.cause as { name?: unknown; message?: unknown; code?: unknown; status?: unknown } : null;
  return {
    ...(typeof value.name === "string" ? { name: value.name } : {}),
    ...(typeof value.code === "string" ? { code: value.code } : {}),
    ...(typeof value.status === "number" || typeof value.status === "string" ? { status: value.status } : {}),
    ...(typeof value.message === "string" ? { message: value.message.slice(0, 240) } : {}),
    ...(cause ? { cause: {
      ...(typeof cause.name === "string" ? { name: cause.name } : {}),
      ...(typeof cause.code === "string" ? { code: cause.code } : {}),
      ...(typeof cause.status === "number" || typeof cause.status === "string" ? { status: cause.status } : {}),
      ...(typeof cause.message === "string" ? { message: cause.message.slice(0, 240) } : {}),
    } } : {}),
  };
}
type Entry = { turnIndex: number; userId: string; kind: "drawing" | "guess"; word: string | null; drawing: Stroke[] | null; drawingAspect: number };
export type RoomState = {
  id: string; roundId: string; stateVersion: number; title: string; gameType: "mafia" | "relay"; visibility: "public" | "friends"; testMode: boolean;
  status: "waiting" | "drawing" | "voting" | "relay" | "finished";
  phaseEndsAt: number | null; turnIndex: number; turnName: string | null; memberCount: number;
  winner: "players" | "mafia" | null; oddUserId: string | null; commonWord: string | null; oddWord: string | null;
  seriesRound: number; seriesLength: number; seriesComplete: boolean;
  scores: { userId: string; nickname: string; points: number }[];
  roundScores: { userId: string; role: string; points: number }[];
  me: { id: string; nickname: string; ready: boolean; isHost: boolean; isMafia: boolean; submitted: boolean; voted: boolean; word: string | null; myDrawing: Stroke[] | null; myDrawingAspect: number | null } | null;
  canJoin: boolean; members: Member[];
  relay: { currentKind: "drawing" | "guess" | null; myTurn: boolean; isGuesser: boolean; guesserId: string | null;
    drawerCount: number; strokeLimit: number; currentDrawerId: string | null; promptWord: string | null; sharedDrawing: Stroke[] | null;
    promptDrawing: Stroke[] | null; promptAspect: number | null; seedWord: string | null;
    final: { guess: string; correct: boolean; scores: { userId: string; points: number }[] } | null; entries: Entry[] | null } | null;
};

export function GameRoom({ id, initialRoom = null, initialError = "" }: { id: string; initialRoom?: RoomState | null; initialError?: string }) {
  const router = useRouter();
  const [room, setRoom] = useState<RoomState | null>(initialRoom);
  const [loading, setLoading] = useState(!initialRoom && !initialError);
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);
  const [strokes, setStrokes] = useState<Stroke[]>(() => initialRoom?.gameType === "relay" && initialRoom.status === "relay" && initialRoom.relay?.currentKind === "drawing" ? initialRoom.relay.sharedDrawing ?? [] : []);
  const [lockedStrokes, setLockedStrokes] = useState(strokes.length);
  const [aspect, setAspect] = useState(initialRoom?.relay?.promptAspect ?? 500 / 340);
  const [guess, setGuess] = useState("");
  const [target, setTarget] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [liveDrawings, setLiveDrawings] = useState<Record<string, LiveDrawing>>({});
  const [artConnected, setArtConnected] = useState(false);
  const [botFrames, setBotFrames] = useState(0);
  const [artError, setArtError] = useState("");
  const [artRetry, setArtRetry] = useState(0);
  const [stateError, setStateError] = useState("");
  const [stateRetry, setStateRetry] = useState(0);
  const [chatConnected, setChatConnected] = useState(false);
  const [chatError, setChatError] = useState("");
  const [chatRetry, setChatRetry] = useState(0);
  const chatRetryTimer = useRef<number | null>(null);
  const chatRetryAttempts = useRef(0);
  const [chatSending, setChatSending] = useState(false);
  const chatInFlight = useRef(false);
  const chatLifecycle = useRef<Promise<unknown>>(Promise.resolve());
  const chatErrorTimer = useRef<number | null>(null);
  const [chatExpandedPhase, setChatExpandedPhase] = useState<string | null>(null);
  const [chatOpacity, setChatOpacity] = useState(40);
  const [chatPortalReady, setChatPortalReady] = useState(false);
  useEffect(() => { const timer = window.setTimeout(() => setChatPortalReady(true), 0); return () => window.clearTimeout(timer); }, []);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [voteChatBubbles, setVoteChatBubbles] = useState<Record<string, string>>({});
  const voteBubbleTimers = useRef<Record<string, number>>({});
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [memberActionBusy, setMemberActionBusy] = useState(false);
  const [memberActionMessage, setMemberActionMessage] = useState("");
  const [typingUsers, setTypingUsers] = useState<Record<string, number>>({});
  const [roomReactions, setRoomReactions] = useState<RoomReaction[]>([]);
  const [reactionError, setReactionError] = useState("");
  const lastReactionSent = useRef(0);
  const lastTypingSent = useRef(0);
  const statusRef = useRef(initialRoom?.status ?? "");
  const lastFinishedPoll = useRef(0);
  const lastConnectedPoll = useRef(0);
  const stateConnected = useRef(false);
  const phaseRef = useRef(initialRoom ? `${initialRoom.roundId}:${initialRoom.status}:${initialRoom.turnIndex}` : "");
  const refreshPending = useRef(false);
  const stateChannel = useRef<RealtimeChannel | null>(null);
  const artChannel = useRef<RealtimeChannel | null>(null);
  const chatChannel = useRef<RealtimeChannel | null>(null);
  const roomRef = useRef<RoomState | null>(initialRoom);
  const strokesRef = useRef(strokes);
  const aspectRef = useRef(aspect);
  const requestSeq = useRef(0);
  const readyPendingRef = useRef<boolean | null>(null);
  const botPendingRef = useRef(false);
  const [botBusy, setBotBusy] = useState(false);
  const artLifecycle = useRef<Promise<unknown>>(Promise.resolve());
  const pushFrameRef = useRef<() => void>(() => {});
  const activeStrokeRef = useRef<Stroke | null>(null);
  const frameVersionRef = useRef(0);
  const lastLiveHttpSend = useRef(0);
  const httpArtHealthy = useRef(false);
  const savedFrameRef = useRef(0);
  // Track freshness per artist. One active stream must not hide another
  // artist's stale or missing frame from the recovery poll.
  const lastArtAt = useRef<Record<string, number>>({});
  const refreshBusy = useRef(false);
  const refreshQueued = useRef(false);
  const refreshAgain = useRef<() => void>(() => {});
  const stateLifecycle = useRef<Promise<unknown>>(Promise.resolve());
  const [recoveryError,setRecoveryError]=useState("");
  const artErrorTimer = useRef<number | null>(null);
  const stateErrorTimer = useRef<number | null>(null);
  const recoveryErrorTimer = useRef<number | null>(null);
  const artAutoRetryTimer = useRef<number | null>(null);
  const artAutoRetryCount = useRef(0);
  const actionPendingRef = useRef(false);
  const deferArtError = useCallback((message: string) => {
    if (artErrorTimer.current) return;
    artErrorTimer.current = window.setTimeout(() => { setArtError(message); artErrorTimer.current = null; }, 1800);
  }, []);
  const clearArtError = useCallback(() => {
    if (artErrorTimer.current) window.clearTimeout(artErrorTimer.current);
    artErrorTimer.current = null;
    setArtError("");
  }, []);
  const deferStateError = useCallback((message: string) => {
    if (stateErrorTimer.current) return;
    stateErrorTimer.current = window.setTimeout(() => { setStateError(message); stateErrorTimer.current = null; }, 1800);
  }, []);
  const clearStateError = useCallback(() => {
    if (stateErrorTimer.current) window.clearTimeout(stateErrorTimer.current);
    stateErrorTimer.current = null;
    setStateError("");
  }, []);
  const deferRecoveryError = useCallback((message: string) => {
    if (recoveryErrorTimer.current) window.clearTimeout(recoveryErrorTimer.current);
    recoveryErrorTimer.current = window.setTimeout(() => { setRecoveryError(message); recoveryErrorTimer.current = null; }, 1500);
  }, []);
  const clearRecoveryError = useCallback(() => {
    if (recoveryErrorTimer.current) window.clearTimeout(recoveryErrorTimer.current);
    recoveryErrorTimer.current = null;
    setRecoveryError("");
  }, []);
  useEffect(() => () => {
    if (artErrorTimer.current) window.clearTimeout(artErrorTimer.current);
    if (stateErrorTimer.current) window.clearTimeout(stateErrorTimer.current);
    if (recoveryErrorTimer.current) window.clearTimeout(recoveryErrorTimer.current);
    Object.values(voteBubbleTimers.current).forEach(window.clearTimeout);
  }, []);
  const showVotingBubble = useCallback((userId: string, text: string) => {
    const current = roomRef.current;
    if (!current || current.status !== "voting" || !current.members.some(member => member.id === userId)) return;
    const bubble = ROOM_REACTIONS.includes(text as typeof ROOM_REACTIONS[number]) ? text : "+1";
    setVoteChatBubbles(previous => ({ ...previous, [userId]: bubble }));
    const oldTimer = voteBubbleTimers.current[userId];
    if (oldTimer) window.clearTimeout(oldTimer);
    voteBubbleTimers.current[userId] = window.setTimeout(() => {
      setVoteChatBubbles(previous => { const next = { ...previous }; delete next[userId]; return next; });
      delete voteBubbleTimers.current[userId];
    }, 2400);
  }, []);
  useEffect(() => { roomRef.current = room; }, [room]);
  useEffect(() => { strokesRef.current = strokes; }, [strokes]);
  useEffect(() => { aspectRef.current = aspect; }, [aspect]);

  const applyRoom = useCallback((payload: RoomState) => {
      if (isOlderRoom(roomRef.current,payload)) return;
      const phase = `${payload.roundId}:${payload.status}:${payload.turnIndex}`;
      if (phase === phaseRef.current && roomRef.current?.stateVersion === payload.stateVersion
        && roomRef.current?.me?.ready === payload.me?.ready) return;
      if (phase !== phaseRef.current) {
        const previousRoom = roomRef.current;
        const keepSubmittedMafiaFrames = previousRoom?.roundId === payload.roundId
          && previousRoom.gameType === "mafia"
          && previousRoom.status === "drawing"
          && (payload.status === "voting" || payload.status === "finished");
        phaseRef.current = phase; lastArtAt.current={}; activeStrokeRef.current=null; frameVersionRef.current=0; savedFrameRef.current=0; httpArtHealthy.current=false;
        const base: Stroke[] = payload.gameType === "relay" && payload.status === "relay" && payload.relay?.currentKind === "drawing" ? payload.relay.sharedDrawing ?? [] : [];
        strokesRef.current = base; setStrokes(base); setLockedStrokes(base.length);
        if (payload.relay?.promptAspect) { aspectRef.current = payload.relay.promptAspect; setAspect(payload.relay.promptAspect); }
        setLiveDrawings(previous => keepSubmittedMafiaFrames ? previous : payload.relay?.currentDrawerId && base.length ? { [payload.relay.currentDrawerId]: { strokes: base, active: null, aspect: payload.relay.promptAspect ?? 500 / 340 } } : {});
        setGuess(""); setTarget("");
        // Drawing and voting share a chat topic. Keep this round's messages.
        if (previousRoom?.roundId !== payload.roundId || previousRoom?.gameType !== "mafia"
          || previousRoom.status !== "drawing" || payload.status !== "voting") setChatMessages([]);
        setChatError(""); setTypingUsers({}); setRoomReactions([]); setReactionError(""); setVoteChatBubbles({});
        if (payload.gameType === "relay" && payload.relay?.currentKind === "drawing" && !payload.relay.myTurn && !payload.relay.isGuesser)
          void stateChannel.current?.httpSend("snapshot-request", {}).catch(() => {});
      }
      statusRef.current = payload.status;
      roomRef.current = payload;
      setRoom(payload); setError("");
  }, []);

  const refresh = useCallback(async (quiet = false) => {
    if (refreshBusy.current) { refreshQueued.current=true; return; }
    refreshBusy.current=true;
    const sequence = ++requestSeq.current;
    try {
      const response = await fetch(`/api/rooms/${id}`, { cache: "no-store" });
      const payload = await response.json().catch(() => null);
      if (sequence !== requestSeq.current) return;
      if (response.status === 404) { setRoom(null); setError(payload?.error || "방이 닫혔어요."); return; }
      if (!response.ok || !payload?.status) throw new Error(payload?.error || "방 정보를 불러오지 못했어요.");
      let next = payload as RoomState;
      if (readyPendingRef.current !== null && (next.status === "waiting" || next.status === "finished") && next.me) {
        const ready = readyPendingRef.current;
        next = { ...next, me: { ...next.me, ready }, members: next.members.map(member => member.id === next.me!.id ? { ...member, ready } : member) };
      }
      applyRoom(next);
    } catch (cause) { if (sequence === requestSeq.current && !quiet) setError(cause instanceof Error ? cause.message : "네트워크 연결을 확인해 주세요."); }
    finally { refreshBusy.current=false; setLoading(false); if(refreshQueued.current){refreshQueued.current=false;queueMicrotask(()=>refreshAgain.current());} }
  }, [id, applyRoom]);

  useEffect(()=>{refreshAgain.current=()=>void refresh(true);return()=>{refreshAgain.current=()=>{};};},[refresh]);

  const refreshSoon = useCallback(() => {
    if (refreshPending.current) return;
    refreshPending.current = true;
    window.setTimeout(() => { refreshPending.current = false; void refresh(true); }, 110);
  }, [refresh]);

  useEffect(() => {
    // The server already loaded this room for the first render. Keep polling as a fallback.
    const initial = initialRoom || initialError ? null : window.setTimeout(() => void refresh(), 0);
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      // Check finished rooms more often if Realtime is disconnected so the next round appears.
      if (statusRef.current === "finished") {
        if (Date.now() - lastFinishedPoll.current < (stateConnected.current ? 10_000 : 2_000)) return;
        lastFinishedPoll.current = Date.now();
      } else if (stateConnected.current) {
        // Broadcast updates arrive immediately; retain a slower DB fallback.
        if (Date.now() - lastConnectedPoll.current < 10_000) return;
        lastConnectedPoll.current = Date.now();
      }
      void refresh(true);
    }, 2000);
    const visible = () => { if (document.visibilityState === "visible") void refresh(true); };
    document.addEventListener("visibilitychange", visible);
    return () => { if (initial !== null) window.clearTimeout(initial); window.clearInterval(timer); document.removeEventListener("visibilitychange", visible); };
  }, [refresh, initialRoom, initialError]);

  const memberId = room?.me?.id;
  const isDrawing = (room?.gameType === "mafia" && room.status === "drawing")
    || (room?.gameType === "relay" && room.status === "relay" && room.relay?.currentKind === "drawing");
  const submitted = room?.gameType === "mafia" ? room.me?.submitted : !room?.relay?.myTurn;
  const chatKind: RoomChatKind | null = !memberId ? null
    : room?.status === "waiting" ? "lobby"
      : room?.gameType === "mafia" && (room.status === "voting" || room.status === "drawing" && room.me?.submitted) ? "mafia"
        : room?.gameType === "relay" && room.status === "relay" && room.relay?.currentKind === "guess" && !room.relay.isGuesser ? "relay"
          : null;
  const chatPhase = `${room?.roundId ?? ""}:${room?.status ?? ""}:${room?.turnIndex ?? ""}:${chatKind ?? ""}`;
  const chatExpanded = chatExpandedPhase === chatPhase;
  const chatTopic = chatKind && room ? roomChatTopic(id, room.roundId, chatKind) : null;
  const loadChatHistory = useCallback(async (roundId: string, kind: RoomChatKind) => {
    try {
      const response = await fetch(`/api/rooms/${id}/chat?kind=${encodeURIComponent(kind)}&roundId=${encodeURIComponent(roundId)}`, { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json();
      if (!Array.isArray(data?.messages) || roomRef.current?.roundId !== roundId) return;
      setChatMessages(previous => {
        const merged = new Map<string, ChatMessage>();
        for (const message of data.messages as ChatMessage[]) {
          if (typeof message.id === "string" && message.roundId === roundId && message.kind === kind) merged.set(message.id, message);
        }
        for (const message of previous) if (message.roundId === roundId && message.kind === kind)
          merged.set(message.id, message.status ? message : merged.get(message.id) ?? message);
        return [...merged.values()].sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0)).slice(-40);
      });
    } catch { /* Realtime and optimistic messages remain available. */ }
  }, [id]);
  useEffect(() => {
    if (!chatKind || !room?.roundId || !chatExpanded) return;
    const roundId = room.roundId;
    const initial = window.setTimeout(() => void loadChatHistory(roundId, chatKind), 0);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadChatHistory(roundId, chatKind);
    }, chatConnected ? 12_000 : 4_000);
    return () => { window.clearTimeout(initial); window.clearInterval(timer); };
  }, [chatKind, room?.roundId, room?.status, chatExpanded, chatConnected, loadChatHistory]);
  const galleryMembers = room?.members;
  const galleryMeId = room?.me?.id;
  const galleryGame = room?.gameType;
  const mafiaGalleryItems = useMemo<RoomArt[]>(() => galleryGame === "mafia" && galleryMembers && galleryMeId ? galleryMembers.filter(m => m.id !== galleryMeId).map(m => {
    const art = liveDrawings[m.id];
    return { id:m.id, name:m.nickname, image:m.profileImage,
      strokes:m.submitted && m.drawing?.length ? m.drawing : liveStrokes(art),
      aspect:art?.aspect??m.drawingAspect??500/340, label:m.submitted?"제출 완료":"그리는 중" };
  }) : [], [galleryGame,galleryMembers,galleryMeId,liveDrawings]);
  const votingGalleryItems = useMemo<RoomArt[]>(() => galleryGame === "mafia" && galleryMembers ? galleryMembers.map(m => ({
    id:m.id,name:m.nickname,image:m.profileImage,strokes:m.drawing?.length ? m.drawing : liveStrokes(liveDrawings[m.id]),aspect:m.drawingAspect??liveDrawings[m.id]?.aspect??500/340,
    label:m.id===galleryMeId?"내 그림":"완성한 그림",
  })) : [], [galleryGame,galleryMembers,galleryMeId,liveDrawings]);
  const votingDisabledIds = useMemo(() => galleryMeId ? [galleryMeId] : [], [galleryMeId]);
  const selectVoteTarget = useCallback((userId: string) => setTarget(userId), []);

  useEffect(() => {
    if (!memberId) return;
    const supabase = createClient();
    let active = true;
    let channel: RealtimeChannel | null = null;
    const { data: authWatch } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.access_token) void supabase.realtime.setAuth(session.access_token);
    });
    const stateSetup=stateLifecycle.current.catch(()=>{}).then(()=>supabase.auth.getSession()).then(async ({ data }) => {
      if (!active) return;
      if (!data.session) { setStateError("방 상태 실시간 연결을 위해 다시 로그인해 주세요."); return; }
      await supabase.realtime.setAuth(data.session.access_token);
      if (!active) return;
      channel = supabase.channel(`ye-room-state:${id}`, { config: { private: true } })
        .on("broadcast", { event: "changed" }, refreshSoon)
        .on("broadcast", { event: "snapshot-request" }, () => {
          const mine = roomRef.current;
          if (!artChannel.current || mine?.me?.id !== memberId) return;
          const drawing = mine.status === "drawing" ? mine.me.myDrawing ?? strokesRef.current
            : mine.status === "relay" && mine.relay?.myTurn && mine.relay.currentKind === "drawing" ? strokesRef.current : [];
          if (drawing.length) {
            const payload = { userId: memberId, roundId: mine.roundId, turnIndex: mine.turnIndex, version: Date.now()*1000, strokes: drawing, aspect: mine.me.myDrawingAspect ?? aspectRef.current };
            if (mine.gameType === "mafia" && !mine.me.submitted)
              void artChannel.current.httpSend("snapshot", payload).catch(() => {});
            else void artChannel.current.httpSend("snapshot", payload).catch(() => {});
          }
        }).subscribe((status, subscribeError) => {
          if (!active) return;
          stateConnected.current = status === "SUBSCRIBED";
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            console.warn("[예? Realtime] 방 상태 채널 구독 실패", { status, error: realtimeErrorDetails(subscribeError) });
            deferStateError("방 상태 실시간 연결이 지연되고 있어요. 자동으로 다시 연결합니다.");
          }
          if (status === "SUBSCRIBED") clearStateError();
          if (status !== "SUBSCRIBED") return;
          refreshSoon();
          if (roomRef.current?.status === "drawing" && roomRef.current.me?.submitted
            || roomRef.current?.status === "relay" && roomRef.current.relay?.currentKind === "drawing" && !roomRef.current.relay.myTurn) {
            void channel?.httpSend("snapshot-request", {}).catch(() => {});
          }
        });
      stateChannel.current = channel;
    }).catch(() => { if (active) deferStateError("방 상태 실시간 연결이 지연되고 있어요. 자동으로 다시 연결합니다."); });
    return () => { active = false; stateConnected.current = false; authWatch.subscription.unsubscribe(); stateLifecycle.current=stateSetup.then(async()=>{if(channel)await supabase.removeChannel(channel);if(stateChannel.current===channel)stateChannel.current=null;}).catch(()=>{}); };
  }, [id, memberId, refreshSoon, stateRetry, deferStateError, clearStateError]);

  useEffect(() => {
    if (!memberId || !isDrawing) return;
    const supabase = createClient();
    let active = true;
    let channel: RealtimeChannel | null = null;
    const setup=artLifecycle.current.catch(()=>{}).then(()=>supabase.auth.getSession()).then(async ({ data }) => {
      if (!active) return;
      if (!data.session) { setArtError("그림 실시간 연결을 위해 다시 로그인해 주세요."); return; }
      await supabase.realtime.setAuth(data.session.access_token);
      if (!active) return;
      const update = (payload: ArtPayload, kind: "snapshot" | "stroke" | "live") => {
        const r = roomRef.current;
        const uid = payload.userId;
        if (!r || !frameMatches(r,payload) || typeof uid !== "string" || uid === memberId || !r.members.some(m => m.id === uid)) return;
        if (r.gameType === "mafia" && !r.me?.submitted) return;
        const matchingArtist = r.status === "drawing" && r.gameType === "mafia"
          || r.status === "relay" && r.relay?.currentKind === "drawing" && r.relay.currentDrawerId === uid;
        if (!matchingArtist) return;
        const version=typeof payload.version === "number" ? payload.version : 0;
        if (r.testMode && r.members.some(m => m.id === uid && m.isBot)) setBotFrames(n => n + 1);
        const ratio = Number(payload.aspect);
        if (!Number.isFinite(ratio) || ratio < .3 || ratio > 6) return;
        if (kind === "snapshot") {
          if (!Array.isArray(payload.strokes) || payload.strokes.length > 100 || !payload.strokes.every(validStroke)
            || payload.strokes.reduce((n: number, s: Stroke) => n + s.points.length, 0) > 3000) return;
          lastArtAt.current={...lastArtAt.current,[uid]:Date.now()};
          setLiveDrawings(prev => (prev[uid]?.version??0)>version ? prev : ({ ...prev, [uid]: { version, strokes: payload.strokes as Stroke[], active: validStroke(payload.active)?payload.active:null, aspect: ratio } }));
          return;
        }
        const index = payload.index;
        if (!Number.isInteger(index) || typeof index !== "number" || index < 0 || index >= 100) return;
        if (kind === "stroke" && !validStroke(payload.stroke)) return;
        if (kind === "live" && payload.stroke !== null && !validStroke(payload.stroke)) return;
        setLiveDrawings(prev => {
          const drawing = prev[uid] ?? { strokes: [], active: null, aspect: ratio };
          if (version<(drawing.version??0)) return prev;
          if (index > drawing.strokes.length) {
            lastArtAt.current[uid] = 0;
            void stateChannel.current?.httpSend("snapshot-request", {}).catch(()=>{});
            return prev;
          }
          lastArtAt.current[uid] = Date.now();
          const strokes = kind === "stroke" ? [...drawing.strokes] : drawing.strokes;
          if (kind === "stroke") strokes[index] = payload.stroke as Stroke;
          return { ...prev, [uid]: { version, strokes, active: kind === "live" && index === strokes.length ? payload.stroke as Stroke | null : null, aspect: ratio } };
        });
      };
      channel = supabase.channel(artTopic(id, roomRef.current!.roundId, roomRef.current!.turnIndex), { config: { private: true } })
        .on("broadcast", { event: "snapshot" }, ({ payload }) => update(payload, "snapshot"))
        .on("broadcast", { event: "stroke" }, ({ payload }) => update(payload, "stroke"))
        .on("broadcast", { event: "live" }, ({ payload }) => update(payload, "live"));
      artChannel.current = channel;
      // The mafia artist has INSERT but intentionally no SELECT on this private
      // topic until submission. REST Broadcast publishes without subscribing.
      if (roomRef.current?.gameType === "mafia" && !roomRef.current.me?.submitted) return;
      channel.subscribe((status, subscribeError) => {
          if (!active) return;
          setArtConnected(status === "SUBSCRIBED");
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            console.warn("[예? Realtime] 그림 채널 구독 실패", {
              status, error: realtimeErrorDetails(subscribeError),
              phase: { gameType: roomRef.current?.gameType, status: roomRef.current?.status,
                submitted: roomRef.current?.me?.submitted, turnIndex: roomRef.current?.turnIndex },
            });
            deferArtError("실시간 연결이 지연되어 복구 경로를 사용하고 있어요.");
            if (artAutoRetryTimer.current === null) {
              artAutoRetryCount.current += 1;
              const delay = Math.min(8000,900*2**Math.min(artAutoRetryCount.current-1,4));
              artAutoRetryTimer.current = window.setTimeout(() => {
                artAutoRetryTimer.current = null;
                if (active) setArtRetry(value => value + 1);
              }, delay);
            }
          }
          if (status === "SUBSCRIBED") {
            artAutoRetryCount.current = 0;
            if (artAutoRetryTimer.current !== null) window.clearTimeout(artAutoRetryTimer.current);
            artAutoRetryTimer.current = null;
            clearArtError();
            const mine = roomRef.current;
            if (mine?.gameType === "mafia" && mine.me?.submitted || mine?.gameType === "relay" && !mine.relay?.myTurn)
              void stateChannel.current?.httpSend("snapshot-request", {}).catch(() => {});
            if (mine?.gameType === "mafia" && !mine.me?.submitted || mine?.gameType === "relay" && mine.relay?.myTurn) {
              if (strokesRef.current.length) void channel?.httpSend("snapshot", { userId: memberId, roundId: mine.roundId, turnIndex: mine.turnIndex, version: Date.now()*1000, strokes: strokesRef.current, aspect: aspectRef.current }).catch(() => {});
            }
          }
        });
    }).catch(() => { if (active) deferArtError("그림 연결이 지연되고 있어요. 로그인 상태를 확인해 주세요."); });
    return () => { active = false; if (artAutoRetryTimer.current !== null) window.clearTimeout(artAutoRetryTimer.current); artAutoRetryTimer.current = null; setArtConnected(false); artLifecycle.current=setup.then(async()=>{ if(channel) await supabase.removeChannel(channel); if(artChannel.current===channel) artChannel.current=null; }).catch(()=>{}); };
  }, [id, memberId, isDrawing, submitted, artRetry, room?.roundId, room?.turnIndex, deferArtError, clearArtError]);

  useEffect(() => {
    if (!chatTopic || !chatKind || !room?.roundId) return;
    const supabase = createClient();
    let active = true;
    let channel: RealtimeChannel | null = null;
    const expectedRound = room.roundId;
    const setup = chatLifecycle.current.catch(() => {}).then(() => supabase.auth.getSession()).then(async ({ data }) => {
      if (!active) return;
      if (!data.session) { setChatError("채팅하려면 다시 로그인해 주세요."); return; }
      await supabase.realtime.setAuth(data.session.access_token);
      if (!active) return;
      channel = supabase.channel(chatTopic, { config: { private: true } })
        .on("broadcast", { event: "typing" }, ({ payload }) => {
          const current = roomRef.current;
          if (!current || current.roundId !== expectedRound || payload?.roundId !== expectedRound || payload?.kind !== chatKind
            || payload?.turnIndex !== current.turnIndex || typeof payload?.userId !== "string"
            || payload.userId === current.me?.id || !current.members.some(m => m.id === payload.userId)) return;
          const userId = payload.userId as string;
          const expiresAt = Date.now() + 1800;
          setTypingUsers(previous => ({ ...previous, [userId]: expiresAt }));
          window.setTimeout(() => setTypingUsers(previous => previous[userId] === expiresAt
            ? Object.fromEntries(Object.entries(previous).filter(([key]) => key !== userId)) : previous), 1850);
        })
        .on("broadcast", { event: "message" }, ({ payload }) => {
          const current = roomRef.current;
          if (!current || current.roundId !== expectedRound || payload?.roundId !== expectedRound || payload?.kind !== chatKind
            || payload?.turnIndex !== current.turnIndex) return;
          if (chatKind === "lobby" && current.status !== "waiting"
            || chatKind === "mafia" && !(current.status === "voting" || current.status === "drawing" && current.me?.submitted)
            || chatKind === "relay" && (current.status !== "relay" || current.relay?.currentKind !== "guess")) return;
          if (payload?.kind === "typing") {
            if (typeof payload?.userId !== "string" || payload.userId === current.me?.id
              || !current.members.some(m => m.id === payload.userId)) return;
            setTypingUsers(previous => ({ ...previous, [payload.userId as string]: Date.now() + 1800 }));
            return;
          }
          if (typeof payload?.userId !== "string" || chatKind === "relay" && payload.userId === current.relay?.guesserId
            || !current.members.some(m => m.id === payload.userId)) return;
          if (typeof payload?.id !== "string" || typeof payload?.text !== "string" || !payload.text.trim() || payload.text.length > 140) return;
          if (current.status === "voting" && chatKind === "mafia") showVotingBubble(payload.userId, payload.text);
          setChatMessages(previous => previous.some(item => item.id === payload.id) ? previous.map(item => item.id === payload.id ? { ...item, status: undefined } : item) : [...previous.slice(-39), payload as ChatMessage]);
        }).subscribe((status, subscribeError) => {
          if (!active) return;
          setChatConnected(status === "SUBSCRIBED");
          if (status === "SUBSCRIBED") {
            if(chatErrorTimer.current!==null)window.clearTimeout(chatErrorTimer.current);
            chatErrorTimer.current=null;setChatError("");chatRetryAttempts.current=0;
          }
          else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            console.warn("[예? Realtime] 채팅 채널 구독 실패", { status, error: realtimeErrorDetails(subscribeError), kind: chatKind });
            if(chatErrorTimer.current===null)chatErrorTimer.current=window.setTimeout(()=>{
              if(active)setChatError("실시간 채팅을 다시 연결하고 있어요. 메시지는 계속 보낼 수 있어요.");
              chatErrorTimer.current=null;
            },3000);
            if (chatRetryTimer.current === null) {
              const delay = Math.min(8000,650*2**Math.min(chatRetryAttempts.current,4));
              chatRetryAttempts.current += 1;
              chatRetryTimer.current = window.setTimeout(() => {
                chatRetryTimer.current = null;
                if (active) setChatRetry(value => value + 1);
              }, delay);
            }
          }
        });
      chatChannel.current = channel;
    }).catch(() => { if (active) setChatError("채팅 연결을 확인해 주세요."); });
    return () => { active=false;setChatConnected(false);
      if(chatRetryTimer.current!==null)window.clearTimeout(chatRetryTimer.current);chatRetryTimer.current=null;
      if(chatErrorTimer.current!==null)window.clearTimeout(chatErrorTimer.current);chatErrorTimer.current=null;
      chatLifecycle.current=setup.then(async()=>{if(channel)await supabase.removeChannel(channel);if(chatChannel.current===channel)chatChannel.current=null;}).catch(()=>{});
    };
  }, [chatTopic, chatKind, room?.roundId, chatRetry, showVotingBubble]);

  useEffect(() => {
    if (!memberId || room?.status !== "finished") return;
    const supabase = createClient();
    let active = true;
    let channel: RealtimeChannel | null = null;
    const roundId = room.roundId;
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!active || !data.session) return;
      await supabase.realtime.setAuth(data.session.access_token);
      if (!active) return;
      channel = supabase.channel(roomReactionTopic(id, roundId), { config: { private: true } })
        .on("broadcast", { event: "reaction" }, ({ payload }) => {
          const current = roomRef.current;
          if (!current || current.status !== "finished" || current.roundId !== roundId || payload?.roundId !== roundId
            || typeof payload?.id !== "string" || typeof payload?.userId !== "string"
            || !current.members.some(member => member.id === payload.userId)
            || !ROOM_REACTIONS.includes(payload?.emoji)) return;
          const reaction: RoomReaction = { id: payload.id, userId: payload.userId, emoji: payload.emoji };
          setRoomReactions(previous => previous.some(item => item.id === reaction.id)
            ? previous : [...previous.filter(item => item.userId !== reaction.userId), reaction]);
          window.setTimeout(() => setRoomReactions(previous => previous.filter(item => item.id !== reaction.id)), 2600);
        }).subscribe((status, subscribeError) => {
          if (!active) return;
          if (status === "SUBSCRIBED") setReactionError("");
          else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            console.warn("[예? Realtime] 결과 리액션 구독 실패", { status, error: realtimeErrorDetails(subscribeError) });
            setReactionError("친구들의 리액션 연결이 지연되고 있어요.");
          }
        });
    }).catch(() => { if (active) setReactionError("친구들의 리액션 연결이 지연되고 있어요."); });
    return () => { active = false; if (channel) void supabase.removeChannel(channel); };
  }, [id, memberId, room?.status, room?.roundId]);

  const botAction = useCallback(async (action: "add" | "remove" | "ready" | "step", values: Record<string, unknown> = {}) => {
    if (botPendingRef.current) return;
    botPendingRef.current = true; setBotBusy(true);
    try {
      const response = await fetch(`/api/rooms/${id}/bots`, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...values }) });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload) throw new Error(payload?.error || "봇 요청을 처리하지 못했어요.");
      if (payload.room?.status) { ++requestSeq.current; applyRoom(payload.room as RoomState); }
      else if (!payload.idle) await refresh(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "봇 연결을 확인해 주세요."); }
    finally { botPendingRef.current = false; setBotBusy(false); }
  }, [id, applyRoom, refresh]);

  const botStepKey = room?.testMode && room.me?.isHost ? room.status === "drawing" && room.me.submitted
    ? `${room.status}:${room.members.filter(m => m.isBot && m.submitted).length}`
    : room.status === "voting" && room.me.voted
      ? `${room.status}:${room.members.filter(m => m.isBot && m.voted).length}`
      : room.status === "relay" && room.relay?.currentDrawerId && room.members.some(m => m.id === room.relay?.currentDrawerId && m.isBot)
        ? `relay:${room.turnIndex}`
        : room.status === "relay" && room.relay?.currentKind === "guess" && room.members.some(m => m.id === room.relay?.guesserId && m.isBot)
          ? `guess:${room.turnIndex}` : null : null;
  useEffect(() => {
    if (!botStepKey || !room?.testMode || !room.me?.isHost) return;
    const timer = window.setTimeout(() => void botAction("step"), 800);
    const retry=window.setInterval(()=>void botAction("step"),5000);
    return () => { window.clearTimeout(timer); window.clearInterval(retry); };
  }, [botStepKey, room?.testMode, room?.me?.isHost, room?.status, room?.relay?.currentKind, artConnected, botAction]);

  const sendChatText = useCallback((rawText: string, retryId?: string) => {
    const text=rawText.trim(),current=roomRef.current;
    if(!chatKind||chatInFlight.current||!text||text.length>140||!current?.me)return;
    const roundId=current.roundId,turnIndex=current.turnIndex,clientId=retryId ?? crypto.randomUUID();
    const pending:ChatMessage={id:clientId,userId:current.me.id,text,roundId,turnIndex,kind:chatKind,createdAt:Date.now(),status:"sending"};
    chatInFlight.current=true;setChatSending(true);setChatError("");
    setChatMessages(previous=>previous.some(item=>item.id===clientId)
      ? previous.map(item=>item.id===clientId?pending:item)
      : [...previous.slice(-39),pending]);
    if (current.status === "voting" && chatKind === "mafia") showVotingBubble(current.me.id, text);
    void (async()=>{
      try {
        let sent = false;
        for (let attempt = 0; attempt < 2 && !sent; attempt++) {
          try {
            const response = await fetch(`/api/rooms/${id}/chat`,{method:"POST",headers:{"Content-Type":"application/json"},
              body:JSON.stringify({text,roundId,kind:chatKind,clientId})});
            const data=await response.json().catch(()=>null);
            if(!response.ok||!data?.message) {
              const failure = new Error(data?.error||"채팅을 보내지 못했어요.") as Error & { status?: number };
              failure.status = response.status;
              throw failure;
            }
            if(roomRef.current?.roundId!==roundId||roomRef.current?.turnIndex!==turnIndex)return;
            setChatMessages(previous=>previous.map(item=>item.id===clientId?{...data.message,status:undefined}:item));
            sent = true;
          } catch (cause) {
            const status = cause && typeof cause === "object" && "status" in cause ? Number((cause as {status?:unknown}).status) : 0;
            const retryable = status === 0 || status === 429 || status >= 500;
            if (attempt === 0 && retryable && roomRef.current?.roundId === roundId && roomRef.current?.turnIndex === turnIndex) {
              await new Promise(resolve => window.setTimeout(resolve, status === 429 ? 850 : 350));
              continue;
            }
            throw cause;
          }
        }
      } catch(cause) {
        if(roomRef.current?.roundId!==roundId||roomRef.current?.turnIndex!==turnIndex)return;
        setChatMessages(previous=>previous.map(item=>item.id===clientId?{...item,status:"failed"}:item));
        setChatError(cause instanceof Error?cause.message:"메시지를 보내지 못했어요.");
      } finally {chatInFlight.current=false;setChatSending(false);}
    })();
  }, [chatKind, id, showVotingBubble]);
  async function memberAction(action: "friend" | "block") {
    const current = roomRef.current, target = selectedMember;
    if (!current?.me || !target || target.isBot || target.id === current.me.id || memberActionBusy) return;
    if (action === "block" && !window.confirm(`${target.nickname}님을 차단할까요? 친구 관계와 요청이 정리되고, 설정에서 차단을 해제할 수 있어요.`)) return;
    setMemberActionBusy(true); setMemberActionMessage("");
    try {
      const response = await fetch(action === "friend" ? `/api/rooms/${id}/friend` : "/api/blocks", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId: target.id }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || (action === "friend" ? "친구 요청을 보내지 못했어요." : "차단하지 못했어요."));
      setMemberActionMessage(action === "friend" ? (data?.status === "accepted" ? "이미 친구예요." : data?.status === "pending-incoming" ? "상대가 보낸 친구 요청이 있어요. 친구 메뉴에서 확인해 주세요." : data?.status === "pending-outgoing" ? "이미 친구 요청을 보냈어요." : "친구 요청을 보냈어요.") : "차단했어요. 설정에서 관리할 수 있어요.");
    } catch (cause) { setMemberActionMessage(cause instanceof Error ? cause.message : "잠시 후 다시 시도해 주세요."); }
    finally { setMemberActionBusy(false); }
  }
  const notifyTyping = useCallback(() => {
    const current=roomRef.current;
    if(!chatKind||!chatConnected||!current||Date.now()-lastTypingSent.current<1400)return;
    lastTypingSent.current=Date.now();
    // Only the authenticated server may write to private chat topics.
    void fetch(`/api/rooms/${id}/chat`,{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({typing:true,roundId:current.roundId,kind:chatKind})}).catch(()=>{});
  }, [chatConnected, chatKind, id]);

  const sendRoomReaction = useCallback((emoji: string) => {
    const current = roomRef.current;
    const userId = current?.me?.id;
    if (!current || current.status !== "finished" || !userId
      || !ROOM_REACTIONS.includes(emoji as typeof ROOM_REACTIONS[number])
      || Date.now() - lastReactionSent.current < 450) return;
    lastReactionSent.current = Date.now();
    const reaction: RoomReaction = { id: crypto.randomUUID(), userId, emoji };
    setReactionError("");
    setRoomReactions(previous => [...previous.filter(item => item.userId !== userId), reaction]);
    window.setTimeout(() => setRoomReactions(previous => previous.filter(item => item.id !== reaction.id)), 2600);
    const roundId = current.roundId;
    void fetch(`/api/rooms/${id}/reaction`, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emoji, roundId }) }).then(async response => {
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.reaction?.id) throw Error(data?.error || "리액션을 보내지 못했어요.");
    }).catch(cause => {
      setRoomReactions(previous => previous.filter(item => item.id !== reaction.id));
      if (roomRef.current?.roundId === roundId) setReactionError(cause instanceof Error ? cause.message : "리액션 연결을 확인해 주세요.");
    });
  }, [id]);

  useEffect(() => {
    if (room?.gameType !== "relay" || room.status !== "relay" || room.relay?.currentKind !== "drawing" || room.relay.myTurn) return;
    const timers = [350, 1500, 3500].map(delay => window.setTimeout(() => {
      void stateChannel.current?.httpSend("snapshot-request", {}).catch(() => {});
    }, delay));
    return () => timers.forEach(window.clearTimeout);
  }, [room?.gameType, room?.status, room?.turnIndex, room?.relay?.currentKind, room?.relay?.myTurn]);

  const broadcastArt = useCallback((event: string, payload: Record<string, unknown>) => {
    const r = roomRef.current;
    if (!artChannel.current || !r?.me || !(r.status === "drawing" && r.gameType === "mafia" && !r.me.submitted
      || r.status === "relay" && r.relay?.myTurn && r.relay.currentKind === "drawing")) return;
    const frame = { userId: r.me.id, roundId:r.roundId, turnIndex:r.turnIndex, version:frameVersionRef.current, ...payload };
    if (r.gameType === "mafia") {
      // Limit REST traffic during pen movement; start/end and completed strokes
      // are always sent. The DB checkpoint remains a separate recovery path.
      if (event === "live" && payload.stroke !== null) {
        if (Date.now() - lastLiveHttpSend.current < 220) return;
        lastLiveHttpSend.current = Date.now();
      }
      void artChannel.current.httpSend(event, frame).then(result => {
        httpArtHealthy.current=result.success;
        if (!result.success) deferArtError("그림 전송이 지연되고 있어요. 복구 연결을 시도하고 있어요.");
      }).catch(() => { httpArtHealthy.current=false; deferArtError("그림 전송이 지연되고 있어요. 복구 연결을 시도하고 있어요."); });
      return;
    }
    const send = artConnected ? artChannel.current.send({ type: "broadcast", event, payload: frame })
      : artChannel.current.httpSend(event, frame).then(result => result.success ? "ok" : "error");
    void send.then(result => {
      if (result !== "ok") deferArtError("그림 실시간 전송이 지연되고 있어요. 복구 연결을 시도하고 있어요.");
    }).catch(() => deferArtError("그림 실시간 연결이 지연되고 있어요. 복구 연결을 시도하고 있어요."));
  }, [deferArtError, artConnected]);
  const changeDrawing = useCallback((next: Stroke[]) => {
    const old = strokesRef.current;
    strokesRef.current = next; activeStrokeRef.current=null; frameVersionRef.current=Math.max(Date.now()*1000,frameVersionRef.current+1);
    setStrokes(next);
    if (next.length === old.length + 1) broadcastArt("stroke", { stroke: next.at(-1), index: old.length, aspect: aspectRef.current });
    else broadcastArt("snapshot", { strokes: next, aspect: aspectRef.current });
    pushFrameRef.current();
  }, [broadcastArt]);
  const streamStroke = useCallback((stroke: Stroke | null, index: number, ratio: number) => {
    activeStrokeRef.current=stroke; frameVersionRef.current=Math.max(Date.now()*1000,frameVersionRef.current+1);
    broadcastArt("live", { stroke, index, aspect: ratio });
    pushFrameRef.current();
  }, [broadcastArt]);


  // Checkpoints are overwritten, not appended. WebSocket handles the fast path;
  // this path also recovers lost packets and works when channel policies/network fail.
  useEffect(()=>{
    if(!memberId || !isDrawing)return;
    let stopped=false, writing=false, reading=false, lastWrite=0;
    const controller=new AbortController();
    const tick=async()=>{
      const r=roomRef.current;
      if(stopped || !r?.me || document.visibilityState!=="visible")return;
      const canWrite=r.gameType==="mafia"?!r.me.submitted:!!r.relay?.myTurn;
      // Save the first mark immediately; subsequent frames remain rate limited.
      if(canWrite && !writing && frameVersionRef.current>savedFrameRef.current && Date.now()-lastWrite>(artConnected || httpArtHealthy.current ? 3000 : 850)){
        writing=true;lastWrite=Date.now();
        const version=frameVersionRef.current;
        try{
          const res=await fetch(`/api/rooms/${id}/live`,{method:"POST",headers:{"Content-Type":"application/json"},signal:controller.signal,
            body:JSON.stringify({roundId:r.roundId,turnIndex:r.turnIndex,version,strokes:strokesRef.current,active:activeStrokeRef.current,aspect:aspectRef.current})});
          if(res.ok){savedFrameRef.current=version;clearRecoveryError();clearArtError();}
          else if(res.status!==409){
            const data=await res.json().catch(()=>null);
            deferRecoveryError(data?.error ? `그림 저장 연결 오류 (${res.status}): ${data.error}` : `그림 저장 연결 오류 (${res.status}). DB 설정과 로그인 상태를 확인해 주세요.`);
          }
        }catch(e){if(!stopped && !(e instanceof DOMException && e.name==="AbortError"))deferRecoveryError("그림 전송 연결이 끊겼어요.");}
        finally{writing=false;}
      }
      const canRead=r.gameType==="mafia"?r.me.submitted:!r.relay?.myTurn;
      const expectedArtists = r.gameType === "mafia"
        ? r.members.filter(member => member.id !== r.me!.id && (!member.submitted || !member.drawing?.length)).map(member => member.id)
        : r.relay?.currentDrawerId && r.relay.currentDrawerId !== r.me.id ? [r.relay.currentDrawerId] : [];
      const allExpectedArtistsFresh = expectedArtists.length > 0
        && expectedArtists.every(artistId => Date.now() - (lastArtAt.current[artistId] ?? 0) < 3500);
      // Completed drawings are already present in the room snapshot. Stop
      // polling the recovery endpoint when there is nobody left to follow.
      if(!canRead || reading || expectedArtists.length === 0 || artConnected && allExpectedArtistsFresh)return;
      reading=true;
      try{
        const res=await fetch(`/api/rooms/${id}/live`,{cache:"no-store",signal:controller.signal});
        const data=await res.json().catch(()=>null);
        if(!res.ok || !data)throw Error(data?.error||"그림을 복구하지 못했어요.");
        if(stopped)return;
        if(data.stateVersion>(roomRef.current?.stateVersion??0))refreshSoon();
        const current=roomRef.current;
        if(!current || !frameMatches(current,data))return;
        const recovered: Record<string,LiveDrawing> = {};
        for(const frame of data.drawings as LiveFrame[]){
          if(!frameMatches(current,frame)||!current.members.some(m=>m.id===frame.userId))continue;
          if(!Array.isArray(frame.strokes)||!frame.strokes.every(validStroke)||frame.active&&!validStroke(frame.active))continue;
          recovered[frame.userId]={version:frame.version,strokes:frame.strokes,active:frame.active,aspect:frame.aspect};
        }
        if(Object.keys(recovered).length)setLiveDrawings(prev=>{
          let changed=false;const next={...prev};
          for(const [artistId,frame] of Object.entries(recovered)){
            if((prev[artistId]?.version??0)>=(frame.version??0))continue;
            next[artistId]=frame;lastArtAt.current[artistId]=Date.now();changed=true;
          }
          return changed?next:prev;
        });
        clearRecoveryError();clearArtError();
      }catch(e){if(!stopped && !(e instanceof DOMException && e.name==="AbortError"))deferRecoveryError(e instanceof Error?e.message:"그림 복구에 실패했어요.");}
      finally{reading=false;}
    };
    pushFrameRef.current=()=>void tick();
    const timer=window.setInterval(()=>void tick(),1500);
    void tick();
    return()=>{stopped=true;pushFrameRef.current=()=>{};controller.abort();window.clearInterval(timer);};
  },[id,memberId,isDrawing,artConnected,room?.roundId,room?.turnIndex,refreshSoon,deferRecoveryError,clearRecoveryError,clearArtError]);
  useEffect(() => {
    const ends = room?.phaseEndsAt;
    if (!ends) return;
    const tick = () => setSeconds(Math.max(0, Math.ceil((ends - Date.now()) / 1000)));
    const initial = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 1000);
    const phaseTimeout = window.setTimeout(() => void refresh(true), Math.max(50, ends - Date.now() + 50));
    return () => { window.clearTimeout(initial); window.clearInterval(timer); window.clearTimeout(phaseTimeout); };
  }, [room?.phaseEndsAt, refresh]);

  async function act(action: string, values: Record<string, unknown> = {}) {
    if (actionPendingRef.current) return;
    actionPendingRef.current = true;
    setBusy(true); setError("");
    const previous = roomRef.current;
    if (action === "ready" && (previous?.status === "waiting" || previous?.status === "finished") && previous.me && typeof values.ready === "boolean") {
      const ready = values.ready;
      readyPendingRef.current = ready;
      ++requestSeq.current;
      const next = { ...previous, me: { ...previous.me, ready }, members: previous.members.map(m => m.id === previous.me!.id ? { ...m, ready } : m) };
      // Immediate visual feedback; the server still decides whether the change is valid.
      roomRef.current = next; setRoom(next);
    }
    try {
      const response = await fetch(`/api/rooms/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...values }) });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload) {
        if ((action === "close" || action === "leave") && response.status === 404) { setRoom(null); setError(""); router.replace("/"); return; }
        throw new Error(payload?.error || "요청을 처리하지 못했어요.");
      }
      void stateChannel.current?.httpSend("changed", {}).catch(() => {});
      if (payload.left) { setRoom(null); setError(""); router.replace("/"); return; }
      if (action === "ready" && typeof payload.ready === "boolean") {
        // A refresh may have raced the write. Apply the server acknowledgement once more.
        ++requestSeq.current;
        const latest = roomRef.current;
        if (latest?.me) {
          const ready = payload.ready;
          const next = { ...latest, stateVersion: Math.max(latest.stateVersion,payload.stateVersion??0), me: { ...latest.me, ready }, members: latest.members.map(m => m.id === latest.me!.id ? { ...m, ready } : m) };
          roomRef.current = next; setRoom(next);
        }
        readyPendingRef.current = null;
      } else if (payload.room?.status) {
        ++requestSeq.current; // Discard older polling responses from before this action.
        applyRoom(payload.room as RoomState);
      } else await refresh();
    } catch (cause) {
      readyPendingRef.current = null;
      if (action === "ready" && previous) { roomRef.current = previous; setRoom(previous); }
      setError(cause instanceof Error ? cause.message : "다시 시도해 주세요.");
    }
    finally { actionPendingRef.current = false; setBusy(false); }
  }

  function submitGuess(event: FormEvent<HTMLFormElement>) { event.preventDefault(); void act("relay_guess", { guess }); }
  if (loading) return <section className="clay-surface mafia-panel"><p role="status">방을 불러오는 중…</p></section>;
  if (!room) return <section className="clay-surface mafia-panel"><h1>이 방을 열 수 없어요</h1><p className="mafia-error" role="alert">{error}</p><Link className="mafia-small-link" href="/">열린 방으로 돌아가기</Link></section>;

  const me = room.me;
  const everyoneReady = room.members.length >= 3 && room.members.filter(m => !m.isHost).every(m => m.ready);
  const readyCount = room.members.filter(m => !m.isHost && m.ready).length;
  const relayArt = room.relay?.currentDrawerId ? liveDrawings[room.relay.currentDrawerId] : null;
  const liveRelayPreview = relayArt && (relayArt.strokes.length || relayArt.active)
    ? <StrokeArt strokes={[...relayArt.strokes, ...(relayArt.active ? [relayArt.active] : [])]} aspect={relayArt.aspect} />
    : room.relay?.sharedDrawing?.length ? <StrokeArt strokes={room.relay.sharedDrawing} aspect={room.relay.promptAspect ?? 500 / 340} />
      : <DrawingStreamPlaceholder title={artConnected ? "그림을 불러오는 중" : "그림 연결을 확인하고 있어요"} detail={artConnected ? "첫 선이 그려지면 여기에 바로 보여요." : "잠시 뒤 DB 복구 경로도 확인합니다."} />;
  const chatTitle = chatKind === "lobby" ? "대기실 채팅" : chatKind === "mafia" ? room.status === "voting" ? "투표 중 채팅" : "그림 제출 후 채팅" : "그림 팀 채팅";
  const chatPanel = chatKind && me ? <div className={`relay-chat room-phase-chat room-chat-dock ${chatExpanded ? "is-expanded" : ""}`} style={{ "--chat-surface-alpha": chatOpacity / 100 } as CSSProperties}>
    <button type="button" className="room-chat-dock-trigger" onClick={() => setChatExpandedPhase(value => value === chatPhase ? null : chatPhase)} aria-expanded={chatExpanded} aria-controls="room-chat-dock-content">
      <span className="room-chat-dock-grip" aria-hidden="true"/><span className="room-chat-dock-trigger-copy"><strong>{chatTitle}</strong><small>{chatConnected ? "눌러서 대화 보기 · 실시간 연결됨" : chatError ? "눌러서 대화 보기 · 연결 확인 중" : "눌러서 대화 보기 · 연결 중"}</small></span>
      {chatMessages.length > 0 && <span className="room-chat-message-count" aria-label={`${chatMessages.length}개 메시지`}>{chatMessages.length}</span>}<span className="room-chat-dock-chevron" aria-hidden="true">⌃</span>
    </button>
    {chatExpanded && <div className="room-chat-dock-content" id="room-chat-dock-content">
      <div className="relay-chat-list" aria-live="polite">{chatMessages.length ? chatMessages.map(message => <p key={message.id} className={`${message.userId === me.id ? "mine" : ""} ${message.status ? `chat-${message.status}` : ""}`}><strong>{room.members.find(member => member.id === message.userId)?.nickname ?? "친구"}</strong><span>{message.text}</span>{message.status === "sending" && <small className="room-chat-pending" role="status">보내는 중…</small>}{message.status === "failed" && <button type="button" className="room-chat-retry" onClick={() => sendChatText(message.text, message.id)}>전송 실패 · 다시 보내기</button>}</p>) : <span>아직 대화가 없어요.</span>}{Object.keys(typingUsers).filter(userId=>userId!==me.id).map(userId=><p className="room-typing" key={`typing-${userId}`}><strong>{room.members.find(member=>member.id===userId)?.nickname??"친구"}</strong><span aria-label="입력 중"><i/><i/><i/></span></p>)}</div>
      <RoomChatComposer key={`${id}:${room.roundId}:${room.turnIndex}:${chatKind}`} disabled={chatSending} onSend={sendChatText} onTyping={notifyTyping} />
      <div className="room-chat-quick-emojis" aria-label="빠른 이모티콘">{ROOM_REACTIONS.map(emoji=><button key={emoji} type="button" disabled={chatSending} aria-label={`${emoji} 채팅 보내기`} onClick={()=>sendChatText(emoji)}>{emoji}</button>)}<label className="room-chat-transparency"><span>불투명도</span><input type="range" min="5" max="100" step="1" value={chatOpacity} style={{ "--opacity-progress": `${((chatOpacity - 5) / 95) * 100}%` } as CSSProperties} onChange={event => setChatOpacity(Number(event.currentTarget.value))} aria-label="채팅창 배경 불투명도"/><output>{chatOpacity}%</output></label></div>
      {chatError && <p className="room-chat-error" role="status">{chatError} {!chatConnected && <button type="button" onClick={() => { setChatError(""); setChatRetry(value => value + 1); }}>다시 연결</button>}</p>}
    </div>}
  </div> : null;

  return <div className="mafia-room">
    <section className="clay-surface mafia-panel mafia-room-head"><div className="mafia-title-line"><span className="mafia-mark game-mark"><GameIcon name={room.gameType} size={60} /></span><div><h1>{room.title}</h1><p>{room.gameType === "relay" ? "그림 이어맞추기" : "그림 마피아"} · {room.testMode ? "혼자 실전 TEST" : room.visibility === "friends" ? <><LockKeyhole size={13} /> 친구방</> : "전체방"}</p></div></div><div className="mafia-room-head-actions">{room.phaseEndsAt && <span className="mafia-timer" role="timer" aria-label={`남은 시간 ${seconds}초`}><Clock3 size={15} /> {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span>}{me && (me.isHost || room.status === "waiting") && <button type="button" className="room-leave room-head-leave" disabled={busy} onClick={() => { if (window.confirm(me.isHost ? "방과 결과를 삭제하고 모든 참가자가 나갑니다. 닫을까요?" : "방에서 나갈까요?")) void act(me.isHost ? "close" : "leave"); }}><Power size={15}/><span>{me.isHost ? "방 닫기" : "나가기"}</span></button>}</div></section>

    {room.testMode && <aside className="room-test-banner" role="status"><FlaskConical size={18} /><span>실제 테스트방 · 그림 {room.gameType === "mafia" && isDrawing && !me?.submitted ? "비공개 전송" : artConnected ? "실시간 수신 연결됨" : isDrawing ? "연결 중" : "게임 중 연결"} · 받은 실시간 봇 이벤트 {botFrames}개{isDrawing && !artConnected && !(room.gameType === "mafia" && !me?.submitted) ? " · 최신 그림 복구 연결 사용" : ""}</span></aside>}
    {isDrawing && artError && <div className="mafia-connection-status" role="status"><span>{artError}</span><button type="button" onClick={() => { clearArtError(); artAutoRetryCount.current = 0; setArtRetry(value => value + 1); }}>다시 연결</button></div>}
    {isDrawing && recoveryError && <p className="mafia-error" role="alert">{recoveryError}</p>}

    {room.status === "waiting" && <section className="clay-surface mafia-panel room-lobby"><div className="room-lobby-header"><div><h2>게임 대기실</h2><p>3~8명이 모이면 시작할 수 있어요. 방장은 시작 버튼을 눌러 주세요.</p></div><div className="room-lobby-tools"><strong>{readyCount}/{Math.max(0, room.memberCount - (room.members.some(m => m.isHost) ? 1 : 0))} 준비</strong>{me?.isHost && !room.testMode && <RoomInvites roomId={id} memberIds={room.members.map(member => member.id)} onCloseRoom={()=>{if(window.confirm("방과 결과를 삭제하고 모든 참가자가 나갑니다. 방을 닫을까요?"))void act("close");}}/>}</div></div>
      <div className="room-series-progress" aria-label={`전체 ${room.seriesLength}판 중 ${room.seriesRound}판`}><span>게임 진행</span><strong>{room.seriesRound}/{room.seriesLength}판</strong><div><i style={{width:`${Math.min(100,room.seriesRound/room.seriesLength*100)}%`}}/></div></div>
      <div className="room-seat-grid" aria-label="참가자와 준비 상태">{room.members.map(m => <article key={m.id} className={`room-seat ${m.ready ? "is-ready" : ""} ${m.isHost ? "is-host" : ""} ${!m.isBot && m.id !== me?.id ? "is-profile-action" : ""}`} role={!m.isBot && m.id !== me?.id ? "button" : undefined} tabIndex={!m.isBot && m.id !== me?.id ? 0 : undefined} aria-haspopup={!m.isBot && m.id !== me?.id ? "dialog" : undefined} onClick={() => { if (!m.isBot && m.id !== me?.id) { setSelectedMember(m); setMemberActionMessage(""); } }} onKeyDown={event => { if (!m.isBot && m.id !== me?.id && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); setSelectedMember(m); setMemberActionMessage(""); } }}><div className="room-seat-avatar">{m.isBot ? <Bot size={24} /> : m.profileImage ? <Image src={m.profileImage} alt="" width={49} height={49} unoptimized referrerPolicy="no-referrer" /> : <span aria-hidden="true">{m.nickname.slice(0, 1)}</span>}</div><div className="room-seat-content"><div className="room-seat-name-line">{m.isHost && <span className="room-seat-host-badge">방장</span>}<strong>{m.nickname}</strong>{m.id === me?.id && <em>나</em>}{!m.isHost && m.isBot && <span className="room-seat-type">테스트 봇</span>}</div><span className={`room-seat-state ${m.isHost || m.ready ? "ready" : ""}`}>{m.isHost ? "게임 시작 담당" : m.ready ? <><Check size={13} /> 준비 완료</> : "준비 전"}</span></div>{room.testMode && m.isBot && <button className="room-bot-remove" type="button" disabled={botBusy} onClick={event => { event.stopPropagation(); void botAction("remove", { botId: m.id }); }} aria-label={`${m.nickname} 빼기`}><X size={13}/></button>}</article>)}{Array.from({ length: Math.max(0, 3 - room.memberCount) }, (_, i) => <div key={`empty-${i}`} className="room-seat empty"><span className="room-empty-avatar"><UsersRound size={19} /></span><span>친구를 기다리는 중</span></div>)}</div>
      {room.testMode && me?.isHost && <div className="room-bot-tools"><p>나와 봇 두 명이면 바로 세 명이 됩니다. 봇은 준비 후 게임에서 자동으로 그림을 그리고 투표해요.</p><div><button type="button" className="mafia-soft-button" disabled={botBusy || room.memberCount >= 8} onClick={() => void botAction("add")}><Bot size={17} /> 봇 추가</button><button type="button" className="mafia-soft-button" disabled={botBusy || !room.members.some(m => m.isBot)} onClick={() => void botAction("ready", { ready: !room.members.filter(m => m.isBot).every(m => m.ready) })}>{room.members.filter(m => m.isBot).every(m => m.ready) ? "봇 준비 취소" : "봇 모두 준비"}</button></div></div>}
      {!me && room.canJoin && <button className="clay-primary mafia-wide" disabled={busy} onClick={() => void act("join")}>이 방에 참여하기</button>}
      {!me && !room.canJoin && <p className="mafia-notice">방이 가득 찼어요. 다른 방을 둘러보세요.</p>}
      {me && <div className="room-lobby-actions">{me.isHost ? <button className="clay-primary" disabled={busy || !everyoneReady} onClick={() => void act("start")}>{busy ? "확인 중…" : "게임 시작"}</button> : <button className={me.ready ? "mafia-soft-button" : "clay-primary"} disabled={busy} onClick={() => void act("ready", { ready: !me.ready })}>{me.ready ? "준비 취소" : "준비 완료"}</button>}</div>}
      {me?.isHost && !everyoneReady && <p className="mafia-hint">{room.memberCount < 3 ? `친구 ${3 - room.memberCount}명만 더 모이면 시작할 수 있어요.` : "모든 친구가 준비 버튼을 누르기를 기다려요."}</p>}
    </section>}

    {room.gameType === "mafia" && room.status === "drawing" && <section className="clay-surface mafia-panel">{!me?.submitted && <><div className={`mafia-role-tag mafia-prompt-card ${me?.isMafia ? "is-mafia" : "is-citizen"}`}><div className="mafia-role-copy"><strong>{me?.isMafia ? "당신은 마피아입니다." : "당신은 시민입니다."}</strong><span>{me?.isMafia ? "다른 친구들과 단어가 달라요. 그림을 보고 정체를 들키지 않게 그려 보세요." : "마피아를 찾아보세요."}</span></div><div className="mafia-prompt-word"><p className="mafia-word-label">나에게 온 단어</p><div className="mafia-word">{me?.word}</div></div></div><p>단어를 말하거나 글자로 적지 말고 그림으로 그려 주세요.</p></>}
      {!me?.submitted ? <><MemoDrawingBoard strokes={strokes} onChange={changeDrawing} aspect={aspect} onAspectChange={setAspect} onLiveStroke={streamStroke} /><button className="clay-primary mafia-wide" type="button" disabled={busy || seconds === 0 || !strokes.length} onClick={() => void act("draw", { drawing: strokes, drawingAspect: aspect })}>그림 제출하기</button></> : <div className="mafia-live-gallery"><h2>친구들은 지금 그리고 있어요</h2><p>내 그림을 제출했으니 다른 친구들의 그림이 실시간으로 보여요. 제시어는 공개되지 않아요.</p><RoomArtGallery items={mafiaGalleryItems}/><p className="mafia-live-note">잠시 끊겨도 그림이 완성되면 투표 화면에서 다시 볼 수 있어요.</p></div>}
      <p className="mafia-progress">그림 제출 {room.members.filter(m => m.submitted).length}/{room.memberCount}</p>
    </section>}

    {room.gameType === "mafia" && room.status === "voting" && <section className="clay-surface mafia-panel mafia-voting-panel"><h2>마피아 한 명에게 투표</h2><p>{me?.voted ? `투표했어요. 친구들의 선택을 기다려요. (${room.members.filter(m => m.voted).length}/${room.memberCount})` : "그림 탭을 눌러 친구의 그림을 확인하고 투표 대상을 고르세요."}</p><RoomArtGallery items={votingGalleryItems} onItemSelect={me?.voted ? undefined : selectVoteTarget} actionSelectedId={target} actionDisabledIds={votingDisabledIds} chatBubbles={voteChatBubbles}/>{!me?.voted && <button className="clay-primary mafia-wide" disabled={!target || busy || seconds === 0} onClick={() => void act("vote", { targetId: target })}>{target ? `${room.members.find(member=>member.id===target)?.nickname ?? "이 친구"}에게 투표하기` : "친구를 골라 투표하기"}</button>}</section>}

    {room.gameType === "relay" && room.status === "relay" && <section className="clay-surface mafia-panel"><div className="relay-turn-head"><div><h2>{room.relay?.myTurn ? room.relay.isGuesser ? "이제 정답을 맞혀 주세요!" : "지금은 내 그림 차례!" : `${room.turnName}님이 진행 중이에요`}</h2><p>{room.turnIndex + 1}/{room.memberCount}번째 차례 · {room.relay?.currentKind === "drawing" ? "그림 20초" : "정답 60초"}</p></div><span className="relay-turn-badge">{room.relay?.currentKind === "drawing" ? "이어 그리기" : "마지막 정답"}</span></div>
      <div className="relay-role-banner"><strong>{room.relay?.isGuesser ? "나는 마지막에 정답 맞히기" : `나는 그림 이어 그리기 · 그림 담당 ${room.relay?.drawerCount}명 중 한 명`}</strong><span>정답자 {room.members.find(m => m.id === room.relay?.guesserId)?.nickname} · 정답을 맞히면 정답자 100점, 그림 팀 총 100점을 나눠 받아요.</span></div>
      {room.relay?.myTurn ? room.relay.currentKind === "drawing" ? <><p>앞사람 그림 위에 내 선을 더해 주세요. 제시어를 글씨로 적지는 말아 주세요.</p><div className="mafia-word">{room.relay.promptWord}</div><MemoDrawingBoard strokes={strokes} onChange={changeDrawing} aspect={aspect} onAspectChange={setAspect} onLiveStroke={streamStroke} lockedStrokes={lockedStrokes} maxNewStrokes={room.relay.strokeLimit} maxNewPoints={350} /><p className="relay-limit">내 차례에서 최대 {room.relay.strokeLimit}획 · 앞사람의 선은 지워지지 않아요.</p><button className="clay-primary mafia-wide" disabled={busy || seconds === 0 || strokes.length <= lockedStrokes} onClick={() => void act("relay_draw", { drawing: strokes, drawingAspect: aspect })}>다음 친구에게 그림 넘기기</button></> : <><p>친구들이 완성한 그림을 보고 원래 제시어를 맞혀 주세요. 정답은 한 번만 제출해요.</p>{room.relay.promptDrawing?.length ? <div className="relay-prompt-art"><StrokeArt strokes={room.relay.promptDrawing} aspect={room.relay.promptAspect ?? 500 / 340} /></div> : <p className="mafia-notice">그림이 아직 없어요. 떠오르는 단어를 적어 주세요.</p>}<form onSubmit={submitGuess} className="relay-guess-form"><label htmlFor="relay-guess">내 정답</label><input id="relay-guess" maxLength={30} required value={guess} onChange={e => setGuess(e.target.value)} placeholder="그림의 정답은?" /><button className="clay-primary" disabled={busy || seconds === 0 || !guess.trim()} type="submit">정답 제출하기</button></form></> : room.relay?.currentKind === "drawing" && room.relay.currentDrawerId ? <div className="relay-live-wait"><h3>{room.turnName}님이 그림을 이어 그리는 중</h3><p>{room.relay.isGuesser ? "완성될 그림을 미리 보세요. 제시어는 마지막 차례까지 비밀이에요." : <>제시어는 <strong>{room.relay.promptWord}</strong> · 내 차례가 오면 이 그림 위에 이어 그려요.</>}</p>{liveRelayPreview}</div> : <p className="mafia-notice">{room.turnName}님이 그림의 정답을 맞히는 중이에요. 결과를 기다려 주세요.</p>}
    </section>}

    {room.status === "finished" && <RoomResultDialog key={room.roundId} room={room} busy={busy} botBusy={botBusy} reactions={roomReactions} reactionError={reactionError} onReaction={sendRoomReaction} onCloseRoom={()=>{if(window.confirm("방과 결과를 삭제하고 모든 참가자가 나갑니다. 방을 닫을까요?"))void act("close");}} onAction={(action,values)=>void act(action,values)} onBotReady={()=>void botAction("ready",{ready:true})}/>}
    <Dialog.Root open={!!selectedMember} onOpenChange={open => { if (!open) setSelectedMember(null); }}><Dialog.Portal><Dialog.Overlay className="room-dialog-overlay"/><Dialog.Content className="room-member-dialog"><Dialog.Close className="room-dialog-close" aria-label="프로필 닫기"><X size={20}/></Dialog.Close>{selectedMember && <><div className="room-member-profile-avatar">{selectedMember.profileImage ? <Image src={selectedMember.profileImage} alt="" width={72} height={72} unoptimized referrerPolicy="no-referrer"/> : selectedMember.nickname.slice(0,1)}</div><Dialog.Title>{selectedMember.nickname}</Dialog.Title><Dialog.Description>같은 방에서 만난 친구</Dialog.Description><div className="room-member-profile-actions"><button type="button" disabled={memberActionBusy} onClick={() => void memberAction("friend")}><UserPlus size={16}/>{memberActionBusy ? "처리 중…" : "친구 추가"}</button><button type="button" className="is-block" disabled={memberActionBusy} onClick={() => void memberAction("block")}><Ban size={16}/>차단</button></div>{memberActionMessage && <p role="status">{memberActionMessage}</p>}</>}</Dialog.Content></Dialog.Portal></Dialog.Root>
    {room.status !== "finished" && chatPanel && chatPortalReady ? createPortal(<>{chatExpanded && <button type="button" className="room-chat-backdrop" aria-label="채팅 접기" onClick={() => setChatExpandedPhase(null)} />}{chatPanel}</>, document.body) : null}
    {stateError && <div className="mafia-error" role="status">{stateError} <button type="button" onClick={() => { clearStateError(); setStateRetry(value => value + 1); }}>다시 연결</button></div>}
    {error && <p className="mafia-error" role="alert">{error}</p>}
  </div>;
}
