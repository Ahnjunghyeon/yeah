"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, RotateCw, UsersRound } from "lucide-react";

type RoomListItem = { id: string; title: string; game_type: "mafia" | "relay"; visibility: "public" | "friends"; status: string; host_name: string; member_count: number };
type Scope = "public" | "friends" | "mine";

export function RoomBrowser({ compact = false }: { compact?: boolean }) {
  const [scope, setScope] = useState<Scope>("public");
  const [rooms, setRooms] = useState<RoomListItem[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (quiet = false) => {
    try {
      const response = await fetch(`/api/rooms?scope=${scope}`, { cache: "no-store" });
      const payload = await response.json().catch(() => null);
      if (response.status === 401) { setSignedIn(false); setRooms([]); setError(""); return; }
      if (!response.ok || !payload?.rooms) throw new Error(payload?.error || "방 목록을 불러오지 못했어요.");
      setRooms(payload.rooms); setSignedIn(Boolean(payload.signedIn)); setError("");
    } catch (cause) { if (!quiet) setError(cause instanceof Error ? cause.message : "연결을 확인해 주세요."); }
    finally { setLoading(false); }
  }, [scope]);

  useEffect(() => {
    const initial = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void load(true); }, 12000);
    const visible = () => { if (document.visibilityState === "visible") void load(true); };
    document.addEventListener("visibilitychange", visible);
    return () => { window.clearTimeout(initial); window.clearInterval(timer); document.removeEventListener("visibilitychange", visible); };
  }, [load]);

  return <section className={`room-browser ${compact ? "compact" : ""}`} aria-labelledby="room-board-heading">
    <div className="room-board-head"><div><h2 id="room-board-heading">지금 열린 방</h2><p>마음에 드는 방을 골라 함께 시작해요.</p></div><div className="room-board-actions"><button type="button" className="room-refresh" onClick={() => void load()} aria-label="방 목록 새로고침"><RotateCw size={19} /></button><Link href="/rooms" className="clay-primary room-create-link">방 만들기 <ArrowRight size={17} /></Link></div></div>
    <div className="room-tabs" role="group" aria-label="방 공개 범위">{([["public", "전체방"], ["friends", "친구방"], ["mine", "내 방"]] as const).map(([value, label]) => <button type="button" key={value} className={scope === value ? "active" : ""} aria-pressed={scope === value} onClick={() => { setScope(value); setLoading(true); setError(""); }}>{label}</button>)}</div>
    {loading ? <p className="room-empty" role="status">방을 찾는 중…</p> : error ? <p className="mafia-error" role="alert">{error}</p> : scope !== "public" && !signedIn ? <div className="room-empty">친구방과 내 방은 로그인하면 볼 수 있어요. <Link href="/login?next=/">로그인하기</Link></div> : rooms.length ? <div className="room-list">{rooms.map(room => <Link href={`/rooms/${room.id}`} className="clay-surface room-list-item" key={room.id}>
      <span className="room-list-icon"><UsersRound size={20} /></span><span className="room-list-copy"><strong>{room.title}</strong><small>{room.game_type === "relay" ? "그림 이어맞추기" : "그림 마피아"} · {room.host_name}님의 방 · {room.visibility === "friends" ? "친구방" : "전체방"}{room.status !== "waiting" && " · 진행 중"}</small></span><span className="room-list-count">{room.member_count}/8</span><ArrowRight size={18} aria-hidden="true" />
    </Link>)}</div> : <div className="room-empty">{scope === "friends" ? "친구가 만든 방이 아직 없어요." : scope === "mine" ? "참여 중인 방이 아직 없어요." : "지금 열린 방이 없어요. 첫 방을 만들어볼까요?"}</div>}
  </section>;
}
