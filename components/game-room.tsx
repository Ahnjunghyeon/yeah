"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Bot, Check, Clock3, FlaskConical, LockKeyhole, Power, Send, UsersRound } from "lucide-react";
import { GameIcon } from "@/components/game-icon";
import { DrawingBoard, StrokeArt } from "@/components/drawing-board";
import { RoomInvites } from "@/components/room-invites";
import type { Stroke } from "@/lib/game";
import { createClient } from "@/lib/supabase/browser";
import type { RealtimeChannel } from "@supabase/supabase-js";

type Member = { id: string; nickname: string; profileImage: string | null; isHost: boolean; isBot: boolean; ready: boolean; submitted: boolean; voted: boolean; drawing: Stroke[] | null; drawingAspect: number | null; voteFor: string | null };
type LiveDrawing = { strokes: Stroke[]; active: Stroke | null; aspect: number };
type ArtPayload = { userId?: unknown; strokes?: unknown; stroke?: unknown; index?: unknown; aspect?: unknown };
type ChatMessage = { id: string; userId: string; text: string };
function validStroke(value: unknown): value is Stroke {
  if (!value || typeof value !== "object") return false;
  const s = value as Stroke;
  return /^#[\da-f]{6}$/i.test(s.color) && Number.isFinite(s.width) && s.width >= 1 && s.width <= 32
    && (!s.style || ["pen", "marker", "highlighter", "dashed", "eraser"].includes(s.style))
    && Array.isArray(s.points) && s.points.length > 0 && s.points.length <= 400
    && s.points.every(p => Array.isArray(p) && p.length === 2 && p.every(n => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1))
    && (!s.pressures || (Array.isArray(s.pressures) && s.pressures.length === s.points.length && s.pressures.every(n => Number.isFinite(n) && n >= 0 && n <= 1)));
}
type Entry = { turnIndex: number; userId: string; kind: "drawing" | "guess"; word: string | null; drawing: Stroke[] | null; drawingAspect: number };
export type RoomState = {
  id: string; title: string; gameType: "mafia" | "relay"; visibility: "public" | "friends"; testMode: boolean;
  status: "waiting" | "drawing" | "voting" | "relay" | "finished";
  phaseEndsAt: number | null; turnIndex: number; turnName: string | null; memberCount: number;
  winner: "players" | "mafia" | null; oddUserId: string | null; commonWord: string | null; oddWord: string | null;
  me: { id: string; nickname: string; ready: boolean; isHost: boolean; submitted: boolean; voted: boolean; word: string | null; myDrawing: Stroke[] | null; myDrawingAspect: number | null } | null;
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
  const [chatText, setChatText] = useState("");
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const statusRef = useRef(initialRoom?.status ?? "");
  const lastFinishedPoll = useRef(0);
  const lastConnectedPoll = useRef(0);
  const stateConnected = useRef(false);
  const phaseRef = useRef(initialRoom ? `${initialRoom.status}:${initialRoom.turnIndex}` : "");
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
  useEffect(() => { roomRef.current = room; }, [room]);
  useEffect(() => { strokesRef.current = strokes; }, [strokes]);
  useEffect(() => { aspectRef.current = aspect; }, [aspect]);

  const applyRoom = useCallback((payload: RoomState) => {
      const phase = `${payload.status}:${payload.turnIndex}`;
      if (phase !== phaseRef.current) {
        phaseRef.current = phase;
        const base: Stroke[] = payload.gameType === "relay" && payload.status === "relay" && payload.relay?.currentKind === "drawing" ? payload.relay.sharedDrawing ?? [] : [];
        strokesRef.current = base; setStrokes(base); setLockedStrokes(base.length);
        if (payload.relay?.promptAspect) { aspectRef.current = payload.relay.promptAspect; setAspect(payload.relay.promptAspect); }
        setLiveDrawings(payload.relay?.currentDrawerId && base.length ? { [payload.relay.currentDrawerId]: { strokes: base, active: null, aspect: payload.relay.promptAspect ?? 500 / 340 } } : {});
        setGuess(""); setTarget("");
        setChatMessages([]); setChatText("");
        if (payload.gameType === "relay" && payload.relay?.currentKind === "drawing" && !payload.relay.myTurn && !payload.relay.isGuesser)
          void stateChannel.current?.send({ type: "broadcast", event: "snapshot-request", payload: {} }).catch(() => {});
      }
      statusRef.current = payload.status;
      roomRef.current = payload;
      setRoom(payload); setError("");
  }, []);

  const refresh = useCallback(async (quiet = false) => {
    const sequence = ++requestSeq.current;
    try {
      const response = await fetch(`/api/rooms/${id}`, { cache: "no-store" });
      const payload = await response.json().catch(() => null);
      if (sequence !== requestSeq.current) return;
      if (response.status === 404) { setRoom(null); setError(payload?.error || "방이 닫혔어요."); return; }
      if (!response.ok || !payload?.status) throw new Error(payload?.error || "방 정보를 불러오지 못했어요.");
      let next = payload as RoomState;
      if (readyPendingRef.current !== null && next.status === "waiting" && next.me) {
        const ready = readyPendingRef.current;
        next = { ...next, me: { ...next.me, ready }, members: next.members.map(member => member.id === next.me!.id ? { ...member, ready } : member) };
      }
      applyRoom(next);
    } catch (cause) { if (sequence === requestSeq.current && !quiet) setError(cause instanceof Error ? cause.message : "네트워크 연결을 확인해 주세요."); }
    finally { setLoading(false); }
  }, [id, applyRoom]);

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
        if (Date.now() - lastFinishedPoll.current < (stateConnected.current ? 15_000 : 5_000)) return;
        lastFinishedPoll.current = Date.now();
      } else if (stateConnected.current) {
        // Broadcast updates arrive immediately; retain a slower DB fallback.
        if (Date.now() - lastConnectedPoll.current < 15_000) return;
        lastConnectedPoll.current = Date.now();
      }
      void refresh(true);
    }, 5000);
    const visible = () => { if (document.visibilityState === "visible") void refresh(true); };
    document.addEventListener("visibilitychange", visible);
    return () => { if (initial !== null) window.clearTimeout(initial); window.clearInterval(timer); document.removeEventListener("visibilitychange", visible); };
  }, [refresh, initialRoom, initialError]);

  const memberId = room?.me?.id;
  const isDrawing = (room?.gameType === "mafia" && room.status === "drawing")
    || (room?.gameType === "relay" && room.status === "relay" && room.relay?.currentKind === "drawing");
  const submitted = room?.gameType === "mafia" ? room.me?.submitted : !room?.relay?.myTurn;
  const canChat = !!memberId && room?.gameType === "relay" && room.status === "relay" && room.relay?.currentKind === "guess" && !room.relay.isGuesser;

  useEffect(() => {
    if (!memberId) return;
    const supabase = createClient();
    let active = true;
    let channel: RealtimeChannel | null = null;
    const { data: authWatch } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.access_token) void supabase.realtime.setAuth(session.access_token);
    });
    void supabase.auth.getSession().then(async ({ data }) => {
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
          if (drawing.length) void artChannel.current.send({ type: "broadcast", event: "snapshot", payload: { userId: memberId, strokes: drawing, aspect: mine.me.myDrawingAspect ?? aspectRef.current } }).catch(() => {});
        }).subscribe(status => {
          if (!active) return;
          stateConnected.current = status === "SUBSCRIBED";
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") setStateError("방 상태 실시간 연결이 끊겼어요. 연결을 확인해 주세요.");
          if (status === "SUBSCRIBED") setStateError("");
          if (status !== "SUBSCRIBED") return;
          refreshSoon();
          if (roomRef.current?.status === "drawing" && roomRef.current.me?.submitted
            || roomRef.current?.status === "relay" && roomRef.current.relay?.currentKind === "drawing" && !roomRef.current.relay.myTurn) {
            void channel?.send({ type: "broadcast", event: "snapshot-request", payload: {} }).catch(() => {});
          }
        });
      stateChannel.current = channel;
    }).catch(() => { if (active) setStateError("방 상태를 실시간으로 연결하지 못했어요."); });
    return () => { active = false; stateConnected.current = false; authWatch.subscription.unsubscribe(); if (channel) void supabase.removeChannel(channel); if (stateChannel.current === channel) stateChannel.current = null; };
  }, [id, memberId, refreshSoon, stateRetry]);

  useEffect(() => {
    if (!memberId || !isDrawing) return;
    const supabase = createClient();
    let active = true;
    let channel: RealtimeChannel | null = null;
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      if (!data.session) { setArtError("그림 실시간 연결을 위해 다시 로그인해 주세요."); return; }
      await supabase.realtime.setAuth(data.session.access_token);
      if (!active) return;
      const update = (payload: ArtPayload, kind: "snapshot" | "stroke" | "live") => {
        const r = roomRef.current;
        const uid = payload.userId;
        if (!r || typeof uid !== "string" || uid === memberId || !r.members.some(m => m.id === uid)) return;
        if (r.gameType === "mafia" && !r.me?.submitted) return;
        const matchingArtist = r.status === "drawing" && r.gameType === "mafia"
          || r.status === "relay" && r.relay?.currentKind === "drawing" && r.relay.currentDrawerId === uid;
        if (!matchingArtist) return;
        if (r.testMode && r.members.some(m => m.id === uid && m.isBot)) setBotFrames(n => n + 1);
        const ratio = Number(payload.aspect);
        if (!Number.isFinite(ratio) || ratio < .3 || ratio > 6) return;
        if (kind === "snapshot") {
          if (!Array.isArray(payload.strokes) || payload.strokes.length > 100 || !payload.strokes.every(validStroke)
            || payload.strokes.reduce((n: number, s: Stroke) => n + s.points.length, 0) > 3000) return;
          setLiveDrawings(prev => ({ ...prev, [uid]: { strokes: payload.strokes as Stroke[], active: null, aspect: ratio } }));
          return;
        }
        const index = payload.index;
        if (!Number.isInteger(index) || typeof index !== "number" || index < 0 || index >= 100) return;
        if (kind === "stroke" && !validStroke(payload.stroke)) return;
        if (kind === "live" && payload.stroke !== null && !validStroke(payload.stroke)) return;
        setLiveDrawings(prev => {
          const drawing = prev[uid] ?? { strokes: [], active: null, aspect: ratio };
          if (index > drawing.strokes.length) return prev;
          const strokes = kind === "stroke" ? [...drawing.strokes] : drawing.strokes;
          if (kind === "stroke") strokes[index] = payload.stroke as Stroke;
          return { ...prev, [uid]: { strokes, active: kind === "live" && index === strokes.length ? payload.stroke as Stroke | null : null, aspect: ratio } };
        });
      };
      channel = supabase.channel(`ye-room-art:${id}`, { config: { private: true } })
        .on("broadcast", { event: "snapshot" }, ({ payload }) => update(payload, "snapshot"))
        .on("broadcast", { event: "stroke" }, ({ payload }) => update(payload, "stroke"))
        .on("broadcast", { event: "live" }, ({ payload }) => update(payload, "live"))
        .subscribe(status => {
          if (!active) return;
          setArtConnected(status === "SUBSCRIBED");
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") setArtError("그림 실시간 연결을 확인해 주세요. 다시 접속해도 계속되면 실시간 정책을 확인해 주세요.");
          if (status === "SUBSCRIBED") {
            setArtError("");
            const mine = roomRef.current;
            if (mine?.gameType === "mafia" && mine.me?.submitted || mine?.gameType === "relay" && !mine.relay?.myTurn)
              void stateChannel.current?.send({ type: "broadcast", event: "snapshot-request", payload: {} }).catch(() => {});
            if (mine?.gameType === "mafia" && !mine.me?.submitted || mine?.gameType === "relay" && mine.relay?.myTurn) {
              if (strokesRef.current.length) void channel?.send({ type: "broadcast", event: "snapshot", payload: { userId: memberId, strokes: strokesRef.current, aspect: aspectRef.current } }).catch(() => {});
            }
          }
        });
      artChannel.current = channel;
    }).catch(() => { if (active) setArtError("그림 연결에 실패했어요. 로그인 상태를 확인해 주세요."); });
    return () => { active = false; setArtConnected(false); if (channel) void supabase.removeChannel(channel); if (artChannel.current === channel) artChannel.current = null; };
  }, [id, memberId, isDrawing, submitted, artRetry]);

  useEffect(() => {
    if (!canChat) return;
    const supabase = createClient();
    let active = true;
    let channel: RealtimeChannel | null = null;
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!active || !data.session) return;
      await supabase.realtime.setAuth(data.session.access_token);
      if (!active) return;
      channel = supabase.channel(`ye-room-drawers-chat:${id}`, { config: { private: true } })
        .on("broadcast", { event: "message" }, ({ payload }) => {
          const current = roomRef.current;
          if (!current || current.status !== "relay" || current.relay?.currentKind !== "guess") return;
          if (typeof payload?.userId !== "string" || payload.userId === current.relay.guesserId || !current.members.some(m => m.id === payload.userId)) return;
          if (typeof payload?.id !== "string" || typeof payload?.text !== "string" || !payload.text.trim() || payload.text.length > 140) return;
          setChatMessages(previous => previous.some(item => item.id === payload.id) ? previous : [...previous.slice(-39), payload as ChatMessage]);
        }).subscribe(status => { if (active) setChatConnected(status === "SUBSCRIBED"); });
      chatChannel.current = channel;
    }).catch(() => {});
    return () => { active = false; if (channel) void supabase.removeChannel(channel); if (chatChannel.current === channel) chatChannel.current = null; };
  }, [id, canChat]);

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
    // Drawing only starts after subscribing, so this test can expose a broken art channel.
    if ((room.status === "drawing" || room.status === "relay" && room.relay?.currentKind === "drawing") && !artConnected) return;
    const timer = window.setTimeout(() => void botAction("step"), 550);
    return () => window.clearTimeout(timer);
  }, [botStepKey, room?.testMode, room?.me?.isHost, room?.status, room?.relay?.currentKind, artConnected, botAction]);

  function sendChat(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = chatText.trim();
    if (!canChat || !chatChannel.current || !chatConnected || !text || text.length > 140 || !memberId) return;
    const message = { id: crypto.randomUUID(), userId: memberId, text };
    setChatMessages(previous => [...previous.slice(-39), message]);
    setChatText("");
    void chatChannel.current.send({ type: "broadcast", event: "message", payload: message }).then(result => {
      if (result !== "ok") { setChatMessages(previous => previous.filter(item => item.id !== message.id)); setError("채팅을 보내지 못했어요. 다시 시도해 주세요."); }
    }).catch(() => { setChatMessages(previous => previous.filter(item => item.id !== message.id)); setError("채팅 연결을 확인해 주세요."); });
  }

  useEffect(() => {
    if (room?.gameType !== "relay" || room.status !== "relay" || room.relay?.currentKind !== "drawing" || room.relay.myTurn) return;
    const timers = [350, 1500, 3500].map(delay => window.setTimeout(() => {
      void stateChannel.current?.send({ type: "broadcast", event: "snapshot-request", payload: {} }).catch(() => {});
    }, delay));
    return () => timers.forEach(window.clearTimeout);
  }, [room?.gameType, room?.status, room?.turnIndex, room?.relay?.currentKind, room?.relay?.myTurn]);

  const broadcastArt = useCallback((event: string, payload: Record<string, unknown>) => {
    const r = roomRef.current;
    if (!artChannel.current || !r?.me || !(r.status === "drawing" && r.gameType === "mafia" && !r.me.submitted
      || r.status === "relay" && r.relay?.myTurn && r.relay.currentKind === "drawing")) return;
    void artChannel.current.send({ type: "broadcast", event, payload: { userId: r.me.id, ...payload } }).then(result => {
      if (result !== "ok") setArtError("그림 실시간 전송이 지연되고 있어요. 연결을 확인해 주세요.");
    }).catch(() => setArtError("그림 실시간 연결이 끊겼어요. 다시 접속해 주세요."));
  }, []);
  const changeDrawing = useCallback((next: Stroke[]) => {
    const old = strokesRef.current;
    strokesRef.current = next;
    setStrokes(next);
    if (next.length === old.length + 1) broadcastArt("stroke", { stroke: next.at(-1), index: old.length, aspect: aspectRef.current });
    else broadcastArt("snapshot", { strokes: next, aspect: aspectRef.current });
  }, [broadcastArt]);
  const streamStroke = useCallback((stroke: Stroke | null, index: number, ratio: number) => {
    broadcastArt("live", { stroke, index, aspect: ratio });
  }, [broadcastArt]);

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
      if (!response.ok || !payload) throw new Error(payload?.error || "요청을 처리하지 못했어요.");
      void stateChannel.current?.send({ type: "broadcast", event: "changed", payload: {} }).catch(() => {});
      if (payload.left) { router.push("/"); return; }
      if (action === "ready" && typeof payload.ready === "boolean") {
        // A refresh may have raced the write. Apply the server acknowledgement once more.
        ++requestSeq.current;
        const latest = roomRef.current;
        if (latest?.me) {
          const ready = payload.ready;
          const next = { ...latest, me: { ...latest.me, ready }, members: latest.members.map(m => m.id === latest.me!.id ? { ...m, ready } : m) };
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
    finally { setBusy(false); }
  }

  function submitGuess(event: FormEvent<HTMLFormElement>) { event.preventDefault(); void act("relay_guess", { guess }); }
  if (loading) return <section className="clay-surface mafia-panel"><p role="status">방을 불러오는 중…</p></section>;
  if (!room) return <section className="clay-surface mafia-panel"><h1>이 방을 열 수 없어요</h1><p className="mafia-error" role="alert">{error}</p><Link className="mafia-small-link" href="/">열린 방으로 돌아가기</Link></section>;

  const me = room.me;
  const everyoneReady = room.members.length >= 3 && room.members.every(m => m.ready);
  const votes = room.members.reduce<Record<string, number>>((result, member) => {
    if (member.voteFor) result[member.voteFor] = (result[member.voteFor] || 0) + 1;
    return result;
  }, {});
  const relayArt = room.relay?.currentDrawerId ? liveDrawings[room.relay.currentDrawerId] : null;
  const liveRelayPreview = relayArt && (relayArt.strokes.length || relayArt.active)
    ? <StrokeArt strokes={[...relayArt.strokes, ...(relayArt.active ? [relayArt.active] : [])]} aspect={relayArt.aspect} />
    : room.relay?.sharedDrawing?.length ? <StrokeArt strokes={room.relay.sharedDrawing} aspect={room.relay.promptAspect ?? 500 / 340} />
      : <div className="mafia-no-drawing">{artConnected ? "첫 선을 기다리는 중…" : "그림 연결 중…"}</div>;

  return <div className="mafia-room">
    <section className="clay-surface mafia-panel mafia-room-head"><div className="mafia-title-line"><span className="mafia-mark game-mark"><GameIcon name={room.gameType} size={60} /></span><div><h1>{room.title}</h1><p>{room.gameType === "relay" ? "그림 이어맞추기" : "그림 마피아"} · {room.testMode ? "혼자 실전 TEST" : room.visibility === "friends" ? <><LockKeyhole size={13} /> 친구방</> : "전체방"}</p></div></div>{room.phaseEndsAt && <span className="mafia-timer" role="timer" aria-label={`남은 시간 ${seconds}초`}><Clock3 size={15} /> {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span>}</section>

    {room.testMode && <aside className="room-test-banner" role="status"><FlaskConical size={18} /><span>실제 테스트방 · 비공개 그림 채널 {artConnected ? "연결됨" : isDrawing ? "연결 중" : "게임 중 연결"} · 받은 봇 그림 이벤트 {botFrames}개</span></aside>}

    {room.status === "waiting" && <section className="clay-surface mafia-panel room-lobby"><div className="room-lobby-header"><div><h2>게임 대기실</h2><p>3~8명이 모여 모두 준비하면 방장이 시작해요.</p></div><strong>{room.members.filter(m => m.ready).length}/{room.memberCount} 준비</strong></div>
      <div className="room-seat-grid" aria-label="참가자와 준비 상태">{room.members.map(m => <article key={m.id} className={`room-seat ${m.ready ? "is-ready" : ""}`}><div className="room-seat-avatar">{m.isBot ? <Bot size={24} /> : m.profileImage ? <Image src={m.profileImage} alt="" width={49} height={49} unoptimized referrerPolicy="no-referrer" /> : <span aria-hidden="true">{m.nickname.slice(0, 1)}</span>}</div><div className="room-seat-detail"><strong>{m.nickname}{m.id === me?.id && <em>나</em>}</strong><small>{m.isHost ? "방장" : m.isBot ? "테스트 봇" : "참가자"}</small></div><span className={`room-seat-state ${m.ready ? "ready" : ""}`}>{m.ready ? <><Check size={13} /> 준비 완료</> : "준비 전"}</span>{room.testMode && m.isBot && <button className="room-bot-remove" type="button" disabled={botBusy} onClick={() => void botAction("remove", { botId: m.id })} aria-label={`${m.nickname} 빼기`}>빼기</button>}</article>)}{Array.from({ length: Math.max(0, 3 - room.memberCount) }, (_, i) => <div key={`empty-${i}`} className="room-seat empty"><span className="room-empty-avatar"><UsersRound size={19} /></span><span>친구를 기다리는 중</span></div>)}</div>
      {room.testMode && me?.isHost && <div className="room-bot-tools"><p>나와 봇 두 명이면 바로 세 명이 됩니다. 봇은 준비 후 게임에서 자동으로 그림을 그리고 투표해요.</p><div><button type="button" className="mafia-soft-button" disabled={botBusy || room.memberCount >= 8} onClick={() => void botAction("add")}><Bot size={17} /> 봇 추가</button><button type="button" className="mafia-soft-button" disabled={botBusy || !room.members.some(m => m.isBot)} onClick={() => void botAction("ready", { ready: !room.members.filter(m => m.isBot).every(m => m.ready) })}>{room.members.filter(m => m.isBot).every(m => m.ready) ? "봇 준비 취소" : "봇 모두 준비"}</button></div></div>}
      {!me && room.canJoin && <button className="clay-primary mafia-wide" disabled={busy} onClick={() => void act("join")}>이 방에 참여하기</button>}
      {!me && !room.canJoin && <p className="mafia-notice">방이 가득 찼어요. 다른 방을 둘러보세요.</p>}
      {me && <div className="room-lobby-actions"><button className={me.ready ? "mafia-soft-button" : "clay-primary"} disabled={busy} onClick={() => void act("ready", { ready: !me.ready })}>{me.ready ? "준비 취소" : "준비 완료"}</button>{me.isHost && <button className="clay-primary" disabled={busy || !everyoneReady} onClick={() => void act("start")}>{busy ? "확인 중…" : "모두 준비했어요 · 시작"}</button>}</div>}
      {me?.isHost && !everyoneReady && <p className="mafia-hint">{room.memberCount < 3 ? `친구 ${3 - room.memberCount}명만 더 모이면 시작할 수 있어요.` : "모든 친구가 준비 버튼을 누르기를 기다려요."}</p>}
      {me?.isHost && !room.testMode && <RoomInvites roomId={id} memberIds={room.members.map(member => member.id)} />}
      {me && <button type="button" className="room-leave" disabled={busy} onClick={() => { if (window.confirm(me.isHost ? "방을 닫으면 모든 참가자가 이 방에서 나가게 됩니다. 닫을까요?" : "방에서 나갈까요?")) void act("leave"); }}><Power size={17} />{me.isHost ? "방 닫기" : "방 나가기"}</button>}
    </section>}

    {room.gameType === "mafia" && room.status === "drawing" && <section className="clay-surface mafia-panel">{!me?.submitted && <><p className="mafia-word-label">나에게 온 단어</p><div className="mafia-word">{me?.word}</div><p>다른 친구에게는 다른 단어가 갔을 수 있어요. 단어를 말하거나 글자로 적지 말고 그림으로 그려 주세요.</p></>}
      {!me?.submitted ? <><DrawingBoard strokes={strokes} onChange={changeDrawing} aspect={aspect} onAspectChange={setAspect} onLiveStroke={streamStroke} /><button className="clay-primary mafia-wide" type="button" disabled={busy || seconds === 0 || !strokes.length} onClick={() => void act("draw", { drawing: strokes, drawingAspect: aspect })}>그림 제출하기</button></> : <div className="mafia-live-gallery"><h2>친구들은 지금 그리고 있어요</h2><p>내 그림을 제출했으니 다른 친구들의 그림이 실시간으로 보여요. 제시어는 공개되지 않아요.</p><div className="mafia-gallery">{room.members.filter(m => m.id !== me.id).map(m => { const art = liveDrawings[m.id]; return <article className="mafia-drawing" key={m.id}><h3>{m.nickname} <small>{m.submitted ? "· 제출 완료" : "· 그리는 중"}</small></h3>{art && (art.strokes.length || art.active) ? <StrokeArt strokes={[...art.strokes, ...(art.active ? [art.active] : [])]} aspect={art.aspect} /> : <span className="mafia-no-drawing">{artConnected ? "첫 선을 기다리는 중…" : "그림 연결 중…"}</span>}</article>; })}</div><p className="mafia-live-note">잠시 끊겨도 그림이 완성되면 투표 화면에서 다시 볼 수 있어요.</p></div>}
      <p className="mafia-progress">그림 제출 {room.members.filter(m => m.submitted).length}/{room.memberCount}</p>
    </section>}

    {room.gameType === "mafia" && (room.status === "voting" || room.status === "finished") && <section className="clay-surface mafia-panel"><h2>{room.status === "voting" ? "누가 다른 단어를 받았을까요?" : "그림 다시 보기"}</h2><p>그림을 비교해 보고 한 명을 골라 주세요.</p><div className="mafia-gallery">{room.members.map(m => <article className="mafia-drawing" key={m.id}><h3>{m.nickname}{m.id === me?.id && <small> · 나</small>}</h3>{m.drawing?.length ? <StrokeArt strokes={m.drawing} aspect={m.drawingAspect ?? 500 / 340} /> : <span className="mafia-no-drawing">그림을 내지 않았어요</span>}{room.status === "finished" && <p>{votes[m.id] || 0}표 {m.id === room.oddUserId && <strong> · 마피아</strong>}</p>}</article>)}</div></section>}

    {room.gameType === "mafia" && room.status === "voting" && <section className="clay-surface mafia-panel"><h2>마피아 한 명에게 투표</h2>{me?.voted ? <p className="mafia-notice">투표했어요. 친구들의 투표를 기다려요. ({room.members.filter(m => m.voted).length}/{room.memberCount})</p> : <><div className="mafia-vote-options">{room.members.filter(m => m.id !== me?.id).map(m => <button type="button" key={m.id} className={target === m.id ? "chosen" : ""} aria-pressed={target === m.id} onClick={() => setTarget(m.id)}>{m.nickname}</button>)}</div><button className="clay-primary mafia-wide" disabled={!target || busy || seconds === 0} onClick={() => void act("vote", { targetId: target })}>이 친구에게 투표하기</button></>}</section>}

    {room.gameType === "mafia" && room.status === "finished" && <section className="clay-surface mafia-panel mafia-result"><span className="mafia-result-symbol">{room.winner === "players" ? <Check size={35} /> : "?"}</span><h2>{room.winner === "players" ? "마피아를 찾아냈어요!" : "이번엔 마피아의 승리!"}</h2><p>마피아는 <strong>{room.members.find(m => m.id === room.oddUserId)?.nickname}</strong>님이었어요.</p><div className="mafia-reveal"><span>대부분 받은 단어 <strong>{room.commonWord}</strong></span><span>마피아의 단어 <strong>{room.oddWord}</strong></span></div><p>마피아가 단독 최다 득표면 친구들 승리, 동점이나 무투표는 마피아 승리예요.</p></section>}

    {room.gameType === "relay" && room.status === "relay" && <section className="clay-surface mafia-panel"><div className="relay-turn-head"><div><h2>{room.relay?.myTurn ? room.relay.isGuesser ? "이제 정답을 맞혀 주세요!" : "지금은 내 그림 차례!" : `${room.turnName}님이 진행 중이에요`}</h2><p>{room.turnIndex + 1}/{room.memberCount}번째 차례 · {room.relay?.currentKind === "drawing" ? "그림 20초" : "정답 60초"}</p></div><span className="relay-turn-badge">{room.relay?.currentKind === "drawing" ? "이어 그리기" : "마지막 정답"}</span></div>
      <div className="relay-role-banner"><strong>{room.relay?.isGuesser ? "나는 마지막에 정답 맞히기" : `나는 그림 이어 그리기 · 그림 담당 ${room.relay?.drawerCount}명 중 한 명`}</strong><span>정답자 {room.members.find(m => m.id === room.relay?.guesserId)?.nickname} · 정답을 맞히면 정답자 100점, 그림 팀 총 100점을 나눠 받아요.</span></div>
      {room.relay?.myTurn ? room.relay.currentKind === "drawing" ? <><p>앞사람 그림 위에 내 선을 더해 주세요. 제시어를 글씨로 적지는 말아 주세요.</p><div className="mafia-word">{room.relay.promptWord}</div><DrawingBoard strokes={strokes} onChange={changeDrawing} aspect={aspect} onAspectChange={setAspect} onLiveStroke={streamStroke} lockedStrokes={lockedStrokes} maxNewStrokes={room.relay.strokeLimit} maxNewPoints={350} /><p className="relay-limit">내 차례에서 최대 {room.relay.strokeLimit}획 · 앞사람의 선은 지워지지 않아요.</p><button className="clay-primary mafia-wide" disabled={busy || seconds === 0 || strokes.length <= lockedStrokes} onClick={() => void act("relay_draw", { drawing: strokes, drawingAspect: aspect })}>다음 친구에게 그림 넘기기</button></> : <><p>친구들이 완성한 그림을 보고 원래 제시어를 맞혀 주세요. 정답은 한 번만 제출해요.</p>{room.relay.promptDrawing?.length ? <div className="relay-prompt-art"><StrokeArt strokes={room.relay.promptDrawing} aspect={room.relay.promptAspect ?? 500 / 340} /></div> : <p className="mafia-notice">그림이 아직 없어요. 떠오르는 단어를 적어 주세요.</p>}<form onSubmit={submitGuess} className="relay-guess-form"><label htmlFor="relay-guess">내 정답</label><input id="relay-guess" maxLength={30} required value={guess} onChange={e => setGuess(e.target.value)} placeholder="그림의 정답은?" /><button className="clay-primary" disabled={busy || seconds === 0 || !guess.trim()} type="submit">정답 제출하기</button></form></> : room.relay?.currentKind === "drawing" && room.relay.currentDrawerId ? <div className="relay-live-wait"><h3>{room.turnName}님이 그림을 이어 그리는 중</h3><p>{room.relay.isGuesser ? "완성될 그림을 미리 보세요. 제시어는 마지막 차례까지 비밀이에요." : <>제시어는 <strong>{room.relay.promptWord}</strong> · 내 차례가 오면 이 그림 위에 이어 그려요.</>}</p>{liveRelayPreview}</div> : <p className="mafia-notice">{room.turnName}님이 그림의 정답을 맞히는 중이에요. 결과를 기다려 주세요.</p>}
      {canChat && <div className="relay-chat"><h3>그림 팀 채팅 <small>{chatConnected ? "연결됨" : "연결 중…"}</small></h3><p>정답자가 맞히는 동안 그림 담당끼리만 이야기할 수 있어요. 대화는 게임 결과에 남지 않아요.</p><div className="relay-chat-list" aria-live="polite">{chatMessages.length ? chatMessages.map(message => <p key={message.id} className={message.userId === me?.id ? "mine" : ""}><strong>{room.members.find(member => member.id === message.userId)?.nickname ?? "친구"}</strong><span>{message.text}</span></p>) : <span>아직 대화가 없어요.</span>}</div><form onSubmit={sendChat}><label className="sr-only" htmlFor="relay-chat-input">그림 팀에게 보낼 말</label><input id="relay-chat-input" value={chatText} maxLength={140} onChange={event => setChatText(event.target.value)} placeholder="그림 팀에게 한마디" /><button type="submit" disabled={!chatConnected || !chatText.trim()} aria-label="채팅 보내기"><Send size={17} /></button></form></div>}
    </section>}

    {room.gameType === "relay" && room.status === "finished" && <section className="clay-surface mafia-panel relay-result"><h2>{!room.relay?.final ? "이전 방식으로 이어진 그림이에요" : room.relay.final.correct ? "정답! 함께 그린 그림이 통했어요" : "이번 그림은 아쉽게 못 맞혔어요"}</h2><p>제시어 <strong>{room.relay?.seedWord}</strong>{room.relay?.final && <> · 마지막 답 <strong>{room.relay.final.guess || "시간 초과"}</strong></>}</p>{room.relay?.final && <><div className="relay-scoreboard">{room.relay.final.scores.map(score => <span key={score.userId}>{room.members.find(m => m.id === score.userId)?.nickname} <strong>+{score.points}점</strong></span>)}</div><p>정답이면 맞힌 친구 100점, 그림 친구들은 100점을 나눠 받아요. 그림을 추가하지 못한 차례는 0점이에요.</p></>}<ol className="relay-timeline">{room.relay?.entries?.map(entry => <li key={entry.turnIndex}><span className="relay-step-number">{entry.turnIndex + 1}</span><div><h3>{room.members.find(m => m.id === entry.userId)?.nickname} · {entry.kind === "drawing" ? "이어 그리기" : "정답"}</h3>{entry.kind === "drawing" ? entry.drawing?.length ? <StrokeArt strokes={entry.drawing} aspect={entry.drawingAspect} /> : <p>시간 안에 그림을 더하지 못했어요.</p> : <p>{entry.word || "시간 안에 제출하지 못했어요"}</p>}</div></li>)}</ol></section>}

    {room.status === "finished" && <div className="room-end-actions">
      {me && <div className="room-next-round"><h2>같은 멤버로 한 판 더?</h2><p>{room.members.filter(member => member.ready).length}/{room.memberCount}명 준비 완료 · 세 명 이상 준비하면 방장이 바로 시작할 수 있어요.</p><div className="room-lobby-actions"><button type="button" className={me.ready ? "mafia-soft-button" : "clay-primary"} disabled={busy} onClick={() => void act("ready", { ready: !me.ready })}>{me.ready ? "준비 취소" : "다음 판 준비 완료"}</button>{room.testMode && room.members.some(m => m.isBot) && <button type="button" className="mafia-soft-button" disabled={botBusy} onClick={() => void botAction("ready", { ready: !room.members.filter(m => m.isBot).every(m => m.ready) })}>{room.members.filter(m => m.isBot).every(m => m.ready) ? "봇 준비 취소" : "봇 다시 준비"}</button>}{me.isHost && <button type="button" className="clay-primary" disabled={busy || !everyoneReady} onClick={() => void act("start")}>{busy ? "시작 중…" : "다음 판 바로 시작"}</button>}</div></div>}
      <Link className="mafia-soft-button" href="/rooms">새 방 만들기 <ArrowRight size={17} /></Link><Link className="mafia-soft-button" href="/">다른 방 둘러보기</Link>
      {me?.isHost && <button type="button" className="room-leave" disabled={busy} onClick={() => { if (window.confirm("이 방과 결과를 삭제할까요?")) void act("close"); }}>결과와 방 삭제</button>}
      <small className="room-result-expiry">결과는 게임 종료 후 약 30분 동안 볼 수 있어요. 다음 판을 시작하면 이전 판의 그림과 결과가 정리됩니다.</small>
    </div>}
    {artError && (room.status === "drawing" || room.status === "relay" && room.relay?.currentKind === "drawing") && <div className="mafia-error" role="status">{artError} <button type="button" onClick={() => { setArtError(""); setArtRetry(value => value + 1); }}>다시 연결</button></div>}
    {stateError && <div className="mafia-error" role="status">{stateError} <button type="button" onClick={() => { setStateError(""); setStateRetry(value => value + 1); }}>다시 연결</button></div>}
    {error && <p className="mafia-error" role="alert">{error}</p>}
  </div>;
}
