"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, FlaskConical, RotateCw } from "lucide-react";
import { GameIcon } from "@/components/game-icon";
import { createClient } from "@/lib/supabase/browser";

type RoomListItem = { id: string; title: string; game_type: "mafia" | "relay"; visibility: "public" | "friends"; test_mode?: boolean; status: string; host_name: string; member_count: number };
type Scope = "public" | "friends" | "mine";
type GameFilter = "all" | "mafia" | "relay";

export function RoomBrowser({ variant = "full" }: { variant?: "preview" | "full" }) {
  const preview = variant === "preview";
  const [scope, setScope] = useState<Scope>("public");
  const [gameFilter, setGameFilter] = useState<GameFilter>("all");
  const [rooms, setRooms] = useState<RoomListItem[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const requestSeq = useRef(0);
  const requestController = useRef<AbortController | null>(null);
  const pendingRefresh = useRef<number | null>(null);

  const load = useCallback(async (quiet = false) => {
    const sequence = ++requestSeq.current;
    requestController.current?.abort();
    const controller = new AbortController();
    requestController.current = controller;
    try {
      const response = await fetch(`/api/rooms?scope=${scope}`, { cache: "no-store", signal: controller.signal });
      const payload = await response.json().catch(() => null);
      if (sequence !== requestSeq.current || controller.signal.aborted) return;
      if (response.status === 401) { setSignedIn(false); setRooms([]); setError(""); return; }
      if (!response.ok || !payload?.rooms) throw new Error(payload?.error || "방 목록을 불러오지 못했어요.");
      setRooms(payload.rooms); setSignedIn(Boolean(payload.signedIn)); setError("");
    } catch (cause) { if (sequence === requestSeq.current && !controller.signal.aborted && !quiet) setError(cause instanceof Error ? cause.message : "연결을 확인해 주세요."); }
    finally { if (sequence === requestSeq.current && !controller.signal.aborted) setLoading(false); }
  }, [scope]);

  useEffect(() => {
    const initial = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void load(true); }, preview ? 30000 : 20000);
    const visible = () => { if (document.visibilityState === "visible") void load(true); };
    document.addEventListener("visibilitychange", visible);
    return () => { window.clearTimeout(initial); window.clearInterval(timer); document.removeEventListener("visibilitychange", visible); requestController.current?.abort(); if (pendingRefresh.current !== null) window.clearTimeout(pendingRefresh.current); };
  }, [load, preview]);

  useEffect(() => {
    if (preview) return;
    const syncFilterFromHash = () => {
      if (window.location.hash === "#rooms-mafia") { setGameFilter("mafia"); setScope("public"); }
      else if (window.location.hash === "#rooms-relay") { setGameFilter("relay"); setScope("public"); }
      else if (window.location.hash === "#rooms-mine") { setGameFilter("all"); setScope("mine"); }
      else if (!window.location.hash.startsWith("#rooms-")) setGameFilter("all");
    };
    syncFilterFromHash();
    window.addEventListener("hashchange", syncFilterFromHash);
    return () => window.removeEventListener("hashchange", syncFilterFromHash);
  }, [preview]);

  useEffect(() => {
    if (!signedIn) return;
    const supabase = createClient();
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!active || !data.session) return;
      await supabase.realtime.setAuth(data.session.access_token);
      if (!active) return;
      channel = supabase.channel("ye-rooms", { config: { private: true } })
        .on("broadcast", { event: "changed" }, () => {
          if (pendingRefresh.current !== null) return;
          pendingRefresh.current = window.setTimeout(() => {
            pendingRefresh.current = null;
            if (document.visibilityState === "visible") void load(true);
          }, 180);
        })
        .subscribe();
    }).catch(() => {});
    return () => { active = false; if (channel) void supabase.removeChannel(channel); };
  }, [signedIn, load]);

  const visibleRooms = rooms.filter(room => gameFilter === "all" || room.game_type === gameFilter).slice(0, preview ? 3 : undefined);
  const createHref = `/rooms?game=${gameFilter === "all" ? "mafia" : gameFilter}`;
  return <section id={preview ? "open-rooms" : "game-rooms"} className={`room-browser ${preview ? "room-browser-preview" : "room-browser-full"}`} aria-labelledby="room-board-heading">
    {!preview && <><span id="rooms-mafia" className="room-filter-anchor" /><span id="rooms-relay" className="room-filter-anchor" /><span id="rooms-mine" className="room-filter-anchor" /></>}
    <div className="room-board-head"><div><h2 id="room-board-heading">{preview ? "지금 같이할 방" : "참여할 방 찾기"}</h2><p>{preview ? "열린 방을 미리 둘러보세요." : "공개 범위와 게임을 골라 방을 찾아보세요."}</p></div><div className="room-board-actions">{!preview && <button type="button" className="room-refresh" onClick={() => void load()} aria-label="방 목록 새로고침"><RotateCw size={19} /></button>}{preview ? <Link href="/games" className="room-create-link room-all-games-link">게임 더 보기 <ArrowRight size={17} /></Link> : <Link href={createHref} className="clay-primary room-create-link">방 만들기 <ArrowRight size={17} /></Link>}</div></div>
    {!preview && <><div className="room-tabs room-game-tabs" role="group" aria-label="게임 종류">{([ ["all", "전체 게임"], ["mafia", "그림 마피아"], ["relay", "이어맞추기"] ] as const).map(([value, label]) => <button type="button" key={value} className={gameFilter === value ? "active" : ""} aria-pressed={gameFilter === value} onClick={() => setGameFilter(value)}>{label}</button>)}</div><div className="room-tabs" role="group" aria-label="방 공개 범위">{([ ["public", "전체방"], ["friends", "친구방"], ["mine", "내 방"] ] as const).map(([value, label]) => <button type="button" key={value} className={scope === value ? "active" : ""} aria-pressed={scope === value} onClick={() => { setScope(value); setLoading(true); setError(""); }}>{label}</button>)}</div></>}
    {loading ? <div className="room-list room-list-loading" role="status" aria-label="방 목록을 불러오는 중"><div className="room-list-skeleton" aria-hidden="true"><i /><span><b /><b /></span></div><div className="room-list-skeleton" aria-hidden="true"><i /><span><b /><b /></span></div></div> : error ? <p className="mafia-error" role="alert">{error}</p> : scope !== "public" && !signedIn ? <div className="room-empty">친구방과 내 방은 로그인하면 볼 수 있어요. <Link href="/login?next=/games">로그인하기</Link></div> : visibleRooms.length ? <div className="room-list">{visibleRooms.map(room => <Link href={`/rooms/${room.id}`} className="clay-surface room-list-item" key={room.id}>
      <span className="room-list-icon game-room-list-icon"><GameIcon name={room.game_type} size={47} /></span><span className="room-list-copy"><strong>{room.title}</strong><small>{room.game_type === "relay" ? "그림 이어맞추기" : "그림 마피아"} · {room.test_mode ? "혼자 실전 TEST" : `${room.host_name}님의 방 · ${room.visibility === "friends" ? "친구방" : "전체방"}`}{room.status !== "waiting" && " · 진행 중"}</small></span><span className="room-list-count">{room.member_count}/8</span><ArrowRight size={18} aria-hidden="true" />
    </Link>)}</div> : <div className="room-empty">{scope === "friends" ? "친구가 만든 방이 아직 없어요." : scope === "mine" ? "참여 중인 방이 아직 없어요." : rooms.length ? "선택한 게임의 열린 방이 아직 없어요." : "열린 방이 아직 없어요. 먼저 방을 만들어 친구를 초대해 보세요."}{!signedIn && scope === "public" && !preview && <small className="room-login-hint">방 참여와 만들기는 로그인 후 이용할 수 있어요.</small>}</div>}
    {!preview && !loading && !error && visibleRooms.length > 0 && !signedIn && scope === "public" && <p className="room-guest-note">방에 참여하거나 만들려면 <Link href="/login?next=/games">로그인</Link>해 주세요.</p>}
    {!preview && <details className="room-test-disclosure"><summary><FlaskConical size={17} aria-hidden="true" /> 혼자 테스트해보기</summary><div className="room-test-list" aria-label="혼자 체험할 수 있는 게임">
      <Link href="/rooms" className="room-test-entry"><FlaskConical size={18} /><span><strong>실제 방 + 봇으로 테스트</strong><small>방을 만들고 테스트 옵션을 켜면 실시간 그림까지 확인해요.</small></span><ArrowRight size={17} aria-hidden="true" /></Link>
      <Link href="/rooms/test" className="room-test-entry"><FlaskConical size={18} /><span><strong>마피아 TEST</strong><small>대기실부터 그림과 투표까지 체험해 보세요.</small></span><ArrowRight size={17} aria-hidden="true" /></Link>
      <Link href="/rooms/relay-test" className="room-test-entry"><FlaskConical size={18} /><span><strong>이어맞추기 TEST</strong><small>차례로 이어 그리거나 마지막 정답을 맞혀 보세요.</small></span><ArrowRight size={17} aria-hidden="true" /></Link>
    </div></details>}
  </section>;
}
