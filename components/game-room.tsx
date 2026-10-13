"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Check, Clock3, LockKeyhole, Paintbrush, UsersRound } from "lucide-react";
import { DrawingBoard, StrokeArt } from "@/components/drawing-board";
import type { Stroke } from "@/lib/game";

type Member = { id: string; nickname: string; ready: boolean; submitted: boolean; voted: boolean; drawing: Stroke[] | null; drawingAspect: number | null; voteFor: string | null };
type Entry = { turnIndex: number; userId: string; kind: "drawing" | "guess"; word: string | null; drawing: Stroke[] | null; drawingAspect: number };
type RoomState = {
  id: string; title: string; gameType: "mafia" | "relay"; visibility: "public" | "friends";
  status: "waiting" | "drawing" | "voting" | "relay" | "finished";
  phaseEndsAt: number | null; turnIndex: number; turnName: string | null; memberCount: number;
  winner: "players" | "mafia" | null; oddUserId: string | null; commonWord: string | null; oddWord: string | null;
  me: { id: string; nickname: string; ready: boolean; isHost: boolean; submitted: boolean; voted: boolean; word: string | null } | null;
  canJoin: boolean; members: Member[];
  relay: { currentKind: "drawing" | "guess" | null; myTurn: boolean; promptWord: string | null;
    promptDrawing: Stroke[] | null; promptAspect: number | null; seedWord: string | null; entries: Entry[] | null } | null;
};

export function GameRoom({ id }: { id: string }) {
  const router = useRouter();
  const [room, setRoom] = useState<RoomState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [aspect, setAspect] = useState(500 / 340);
  const [guess, setGuess] = useState("");
  const [target, setTarget] = useState("");
  const [seconds, setSeconds] = useState(0);
  const statusRef = useRef("");
  const phaseRef = useRef("");

  const refresh = useCallback(async (quiet = false) => {
    try {
      const response = await fetch(`/api/rooms/${id}`, { cache: "no-store" });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.status) throw new Error(payload?.error || "방 정보를 불러오지 못했어요.");
      const phase = `${payload.status}:${payload.turnIndex}`;
      if (phase !== phaseRef.current) { phaseRef.current = phase; setStrokes([]); setGuess(""); setTarget(""); }
      statusRef.current = payload.status;
      setRoom(payload as RoomState); setError("");
    } catch (cause) { if (!quiet) setError(cause instanceof Error ? cause.message : "네트워크 연결을 확인해 주세요."); }
    finally { setLoading(false); }
  }, [id]);

  useEffect(() => {
    const initial = window.setTimeout(() => void refresh(), 0);
    const timer = window.setInterval(() => { if (document.visibilityState === "visible" && statusRef.current !== "finished") void refresh(true); }, 3000);
    const visible = () => { if (document.visibilityState === "visible") void refresh(true); };
    document.addEventListener("visibilitychange", visible);
    return () => { window.clearTimeout(initial); window.clearInterval(timer); document.removeEventListener("visibilitychange", visible); };
  }, [refresh]);

  useEffect(() => {
    const ends = room?.phaseEndsAt;
    if (!ends) return;
    const tick = () => setSeconds(Math.max(0, Math.ceil((ends - Date.now()) / 1000)));
    const initial = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 1000);
    return () => { window.clearTimeout(initial); window.clearInterval(timer); };
  }, [room?.phaseEndsAt]);

  async function act(action: string, values: Record<string, unknown> = {}) {
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/rooms/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...values }) });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload) throw new Error(payload?.error || "요청을 처리하지 못했어요.");
      if (payload.left) { router.push("/"); return; }
      await refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "다시 시도해 주세요."); }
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

  return <div className="mafia-room">
    <section className="clay-surface mafia-panel mafia-room-head"><div className="mafia-title-line"><span className="mafia-mark">{room.gameType === "relay" ? <Paintbrush size={24} /> : <UsersRound size={24} />}</span><div><h1>{room.title}</h1><p>{room.gameType === "relay" ? "그림 이어맞추기" : "그림 마피아"} · {room.visibility === "friends" ? <><LockKeyhole size={13} /> 친구방</> : "전체방"}</p></div></div>{room.phaseEndsAt && <span className="mafia-timer" role="timer" aria-label={`남은 시간 ${seconds}초`}><Clock3 size={15} /> {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span>}</section>

    {room.status === "waiting" && <section className="clay-surface mafia-panel"><h2>준비되면 시작해요</h2><p>3~8명이 참여할 수 있어요. 모두 준비를 누르면 방장이 시작합니다.</p>
      <div className="mafia-players">{room.members.map(m => <span key={m.id} className={`mafia-person ${m.ready ? "is-ready" : ""}`}>{m.nickname}{m.id === me?.id && " · 나"}<small>{m.ready ? " ✓ 준비" : " · 대기"}</small></span>)}</div>
      {!me && room.canJoin && <button className="clay-primary mafia-wide" disabled={busy} onClick={() => void act("join")}>이 방에 참여하기</button>}
      {!me && !room.canJoin && <p className="mafia-notice">방이 가득 찼어요. 다른 방을 둘러보세요.</p>}
      {me && <div className="room-lobby-actions"><button className={me.ready ? "mafia-soft-button" : "clay-primary"} disabled={busy} onClick={() => void act("ready", { ready: !me.ready })}>{me.ready ? "준비 취소" : "준비 완료"}</button>{me.isHost && <button className="clay-primary" disabled={busy || !everyoneReady} onClick={() => void act("start")}>모두 준비했어요 · 시작</button>}</div>}
      {me?.isHost && !everyoneReady && <p className="mafia-hint">{room.memberCount < 3 ? `친구 ${3 - room.memberCount}명만 더 모이면 시작할 수 있어요.` : "모든 친구가 준비 버튼을 누르기를 기다려요."}</p>}
      {me && <button type="button" className="room-leave" disabled={busy} onClick={() => { if (window.confirm(me.isHost ? "방을 닫으면 모든 참가자가 이 방에서 나가게 됩니다. 닫을까요?" : "방에서 나갈까요?")) void act("leave"); }}>{me.isHost ? "방 닫기" : "방 나가기"}</button>}
    </section>}

    {room.gameType === "mafia" && room.status === "drawing" && <section className="clay-surface mafia-panel"><p className="mafia-word-label">나에게 온 단어</p><div className="mafia-word">{me?.word}</div><p>다른 친구에게는 다른 단어가 갔을 수 있어요. 단어를 말하거나 글자로 적지 말고 그림으로 그려 주세요.</p>
      {!me?.submitted ? <><DrawingBoard strokes={strokes} onChange={setStrokes} aspect={aspect} onAspectChange={setAspect} /><button className="clay-primary mafia-wide" type="button" disabled={busy || seconds === 0 || !strokes.length} onClick={() => void act("draw", { drawing: strokes, drawingAspect: aspect })}>그림 제출하기</button></> : <p className="mafia-notice">그림을 냈어요. 모두 끝날 때까지 잠깐 기다려요.</p>}
      <p className="mafia-progress">그림 제출 {room.members.filter(m => m.submitted).length}/{room.memberCount}</p>
    </section>}

    {room.gameType === "mafia" && (room.status === "voting" || room.status === "finished") && <section className="clay-surface mafia-panel"><h2>{room.status === "voting" ? "누가 다른 단어를 받았을까요?" : "그림 다시 보기"}</h2><p>그림을 비교해 보고 한 명을 골라 주세요.</p><div className="mafia-gallery">{room.members.map(m => <article className="mafia-drawing" key={m.id}><h3>{m.nickname}{m.id === me?.id && <small> · 나</small>}</h3>{m.drawing?.length ? <StrokeArt strokes={m.drawing} aspect={m.drawingAspect ?? 500 / 340} /> : <span className="mafia-no-drawing">그림을 내지 않았어요</span>}{room.status === "finished" && <p>{votes[m.id] || 0}표 {m.id === room.oddUserId && <strong> · 마피아</strong>}</p>}</article>)}</div></section>}

    {room.gameType === "mafia" && room.status === "voting" && <section className="clay-surface mafia-panel"><h2>마피아 한 명에게 투표</h2>{me?.voted ? <p className="mafia-notice">투표했어요. 친구들의 투표를 기다려요. ({room.members.filter(m => m.voted).length}/{room.memberCount})</p> : <><div className="mafia-vote-options">{room.members.filter(m => m.id !== me?.id).map(m => <button type="button" key={m.id} className={target === m.id ? "chosen" : ""} aria-pressed={target === m.id} onClick={() => setTarget(m.id)}>{m.nickname}</button>)}</div><button className="clay-primary mafia-wide" disabled={!target || busy || seconds === 0} onClick={() => void act("vote", { targetId: target })}>이 친구에게 투표하기</button></>}</section>}

    {room.gameType === "mafia" && room.status === "finished" && <section className="clay-surface mafia-panel mafia-result"><span className="mafia-result-symbol">{room.winner === "players" ? <Check size={35} /> : "?"}</span><h2>{room.winner === "players" ? "마피아를 찾아냈어요!" : "이번엔 마피아의 승리!"}</h2><p>마피아는 <strong>{room.members.find(m => m.id === room.oddUserId)?.nickname}</strong>님이었어요.</p><div className="mafia-reveal"><span>대부분 받은 단어 <strong>{room.commonWord}</strong></span><span>마피아의 단어 <strong>{room.oddWord}</strong></span></div><p>마피아가 단독 최다 득표면 친구들 승리, 동점이나 무투표는 마피아 승리예요.</p></section>}

    {room.gameType === "relay" && room.status === "relay" && <section className="clay-surface mafia-panel"><div className="relay-turn-head"><div><h2>{room.relay?.myTurn ? "지금은 내 차례!" : `${room.turnName}님이 진행 중이에요`}</h2><p>{room.turnIndex + 1}/{room.memberCount}번째 차례 · 90초</p></div><span className="relay-turn-badge">{room.relay?.currentKind === "drawing" ? "그림" : "맞히기"}</span></div>
      {room.relay?.myTurn ? room.relay.currentKind === "drawing" ? <><p>받은 단어를 그림으로 표현해 주세요. 화면의 단어를 그림에 글씨로 쓰지 말아 주세요.</p><div className="mafia-word">{room.relay.promptWord}</div><DrawingBoard strokes={strokes} onChange={setStrokes} aspect={aspect} onAspectChange={setAspect} /><button className="clay-primary mafia-wide" disabled={busy || seconds === 0 || !strokes.length} onClick={() => void act("relay_draw", { drawing: strokes, drawingAspect: aspect })}>그림 넘기기</button></> : <><p>앞사람의 그림을 보고 무엇인지 추측해 주세요. 정답을 몰라도 떠오르는 단어를 적어 보세요.</p>{room.relay.promptDrawing?.length ? <div className="relay-prompt-art"><StrokeArt strokes={room.relay.promptDrawing} aspect={room.relay.promptAspect ?? 500 / 340} /></div> : <p className="mafia-notice">앞 차례에 그림이 제출되지 않았어요. 떠오르는 단어를 적거나 시간이 지나길 기다려 주세요.</p>}<form onSubmit={submitGuess} className="relay-guess-form"><label htmlFor="relay-guess">내가 본 건?</label><input id="relay-guess" maxLength={30} required value={guess} onChange={e => setGuess(e.target.value)} placeholder="떠오르는 단어" /><button className="clay-primary" disabled={busy || seconds === 0 || !guess.trim()} type="submit">단어 넘기기</button></form></> : <p className="mafia-notice">다음 차례가 올 때까지 기다려 주세요. 지금 나온 단어와 그림은 결과에서 함께 볼 수 있어요.</p>}
    </section>}

    {room.gameType === "relay" && room.status === "finished" && <section className="clay-surface mafia-panel relay-result"><h2>우리의 그림이 이렇게 이어졌어요</h2><p>처음 단어는 <strong>{room.relay?.seedWord}</strong>였어요. 차례마다 어떻게 달라졌는지 확인해 보세요.</p><ol className="relay-timeline">{room.relay?.entries?.map(entry => <li key={entry.turnIndex}><span className="relay-step-number">{entry.turnIndex + 1}</span><div><h3>{room.members.find(m => m.id === entry.userId)?.nickname} · {entry.kind === "drawing" ? "그림" : "맞히기"}</h3>{entry.drawing?.length ? <StrokeArt strokes={entry.drawing} aspect={entry.drawingAspect} /> : <p>{entry.word || "시간 안에 제출하지 못했어요"}</p>}</div></li>)}</ol></section>}

    {room.status === "finished" && <div className="room-end-actions"><Link className="clay-primary mafia-new-room" href="/rooms">새 방 만들기 <ArrowRight size={17} /></Link><Link className="mafia-soft-button" href="/">다른 방 둘러보기</Link>{me?.isHost && <button type="button" className="room-leave" disabled={busy} onClick={() => { if (window.confirm("이 방과 결과를 삭제할까요?")) void act("close"); }}>결과와 방 삭제</button>}</div>}
    {error && <p className="mafia-error" role="alert">{error}</p>}
  </div>;
}
