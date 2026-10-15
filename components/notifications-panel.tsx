"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCheck, Trash2 } from "lucide-react";
import { FriendFace } from "@/components/friends-panel";
import { readApiResponse } from "@/lib/read-api-response";

type Item = { id: string; kind: "friend_request" | "friend_accept" | "question_invite" | "question_solved" | "question_finished" | "room_invite"; questionId: string | null; roomId: string | null; name: string; image: string | null; read: boolean; createdAt: number };
type Inbox = { unread: number; items: Item[] };
const description = (item: Item) => item.kind === "friend_request" ? `${item.name}님께서 친구 요청을 보냈어요.` : item.kind === "friend_accept" ? `${item.name}님과 친구가 되었어요!` : item.kind === "room_invite" ? `${item.name}님이 게임 방으로 초대했어요!` : item.kind === "question_invite" ? `${item.name}님께서 문제를 보내셨어요.` : item.kind === "question_solved" ? `${item.name}님께서 보낸 문제를 맞혔어요!` : `${item.name}님께서 보낸 문제에 도전했어요.`;
const destination = (item: Item) => item.kind === "room_invite" ? item.roomId ? `/rooms/${item.roomId}` : "/rooms" : item.kind === "question_invite" && item.questionId ? `/p/${item.questionId}` : (item.kind === "question_solved" || item.kind === "question_finished") && item.questionId ? `/manage/${item.questionId}` : "/friends";

export function NotificationsPanel() {
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; offset: number } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const gesture = useRef({ id: "", pointerId: -1, x: 0, y: 0, startOffset: 0, dragging: false, blockedId: "" });
  const load = useCallback(async () => {
    const response = await fetch("/api/notifications", { cache: "no-store" });
    const value = await readApiResponse<Inbox>(response);
    setInbox(value);
    setError("");
  }, []);
  useEffect(() => {
    const start = window.setTimeout(() => { void load().catch(cause => setError(cause instanceof Error ? cause.message : "알림을 불러오지 못했어요.")); }, 0);
    const timer = window.setInterval(() => { if (!document.hidden) void load().catch(() => {}); }, 20_000);
    return () => { window.clearTimeout(start); window.clearInterval(timer); };
  }, [load]);
  async function markRead(id?: string) {
    try { const response = await fetch("/api/notifications", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(id ? { id } : { all: true }), keepalive: true });
      await readApiResponse<{ read: boolean }>(response);
      setInbox(value => value ? { unread: id ? Math.max(0, value.unread - (value.items.find(item => item.id === id)?.read ? 0 : 1)) : 0, items: value.items.map(item => !id || item.id === id ? { ...item, read: true } : item) } : value);
      window.dispatchEvent(new Event("yoiyoi:notifications"));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "알림을 확인하지 못했어요."); }
  }
  async function remove(id?: string) {
    if (!id && !window.confirm("알림을 모두 삭제할까요? 삭제한 알림은 복구할 수 없어요.")) return;
    setDeleting(true); setError("");
    try {
      const response = await fetch("/api/notifications", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify(id ? { id } : { all: true }) });
      await readApiResponse<{ deleted: number }>(response);
      setInbox(value => value ? { unread: id ? Math.max(0, value.unread - (value.items.find(item => item.id === id)?.read ? 0 : 1)) : 0,
        items: id ? value.items.filter(item => item.id !== id) : [] } : value);
      setOpenId(null);
      window.dispatchEvent(new Event("yoiyoi:notifications"));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "알림을 삭제하지 못했어요."); }
    finally { setDeleting(false); }
  }
  const visibleItems = (inbox?.items ?? []).filter(item => filter === "all" || !item.read);
  return <section className="clay-surface collection-panel notification-panel"><div className="collection-title"><h2>알림</h2><span>{inbox?.unread ?? 0}개 안 읽음</span></div>
    {!!inbox?.items.length && <div className="notification-filters" role="group" aria-label="알림 보기"><button type="button" aria-pressed={filter === "all"} className={filter === "all" ? "active" : ""} onClick={() => setFilter("all")}>전체 {inbox.items.length}</button><button type="button" aria-pressed={filter === "unread"} className={filter === "unread" ? "active" : ""} onClick={() => setFilter("unread")}>읽지 않음 {inbox.unread}</button></div>}
    {!!inbox?.items.length && <div className="notification-toolbar">{!!inbox.unread && <button type="button" className="notification-read-all" onClick={() => void markRead()}><CheckCheck size={16} /> 모두 읽음</button>}<button type="button" className="notification-delete-all" disabled={deleting} onClick={() => void remove()}><Trash2 size={16} /> 전체 삭제</button></div>}
    {inbox?.items.length ? visibleItems.length ? <ul className="notification-list">{visibleItems.map(item => <li key={item.id} className={`${item.read ? "" : "unread"} ${openId === item.id ? "is-open" : ""}`} onPointerDown={event => {
      if ((event.target as HTMLElement).closest("button")) return;
      gesture.current = { id: item.id, pointerId: event.pointerId, x: event.clientX, y: event.clientY, startOffset: openId === item.id ? 82 : 0, dragging: false, blockedId: "" };
    }} onPointerMove={event => {
      const current = gesture.current;
      if (current.id !== item.id || current.pointerId !== event.pointerId) return;
      const dx = event.clientX - current.x;
      const dy = event.clientY - current.y;
      if (!current.dragging) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { current.id = ""; return; }
        if (Math.abs(dx) < 8 || Math.abs(dx) <= Math.abs(dy) * 1.25) return;
        current.dragging = true;
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      event.preventDefault();
      setDrag({ id: item.id, offset: Math.min(82, Math.max(0, current.startOffset - dx)) });
    }} onPointerUp={event => {
      const current = gesture.current;
      if (current.id !== item.id || current.pointerId !== event.pointerId) return;
      if (current.dragging) {
        const offset = Math.min(82, Math.max(0, current.startOffset - (event.clientX - current.x)));
        setOpenId(offset >= 42 ? item.id : null);
        setDrag(null);
        current.blockedId = item.id;
        event.preventDefault();
      }
      current.id = "";
    }} onPointerCancel={event => {
      if (gesture.current.id === item.id && gesture.current.pointerId === event.pointerId) { gesture.current.id = ""; setDrag(null); }
    }}><button className="notification-delete-item" type="button" aria-label={`${item.name}님의 알림 삭제`} disabled={deleting} onClick={() => void remove(item.id)}><Trash2 size={18} /><span>삭제</span></button><Link href={destination(item)} className="notification-entry" style={drag?.id === item.id ? { transform: `translateX(-${drag.offset}px)`, transition: "none" } : undefined} onClick={event => {
      if (gesture.current.blockedId === item.id) { event.preventDefault(); gesture.current.blockedId = ""; return; }
      if (openId === item.id) { event.preventDefault(); setOpenId(null); return; }
      void markRead(item.id);
    }}><FriendFace friend={{ id: item.id, name: item.name, image: item.image }} /><span><strong>{description(item)}</strong><small>{new Date(item.createdAt).toLocaleString("ko-KR")}</small></span></Link></li>)}</ul> : <p className="collection-empty">읽지 않은 알림이 없어요.</p> : <p className="collection-empty">{error ? "소식을 불러오지 못했어요." : inbox ? "아직 새로운 소식이 없어요." : "소식을 불러오는 중이에요."}</p>}
    {error && <p className="social-message" role="alert">{error}</p>}
  </section>;
}
