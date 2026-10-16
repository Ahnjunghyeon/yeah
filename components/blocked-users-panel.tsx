"use client";

import { useCallback, useEffect, useState } from "react";
import { UserRoundX, Undo2 } from "lucide-react";
import { readApiResponse } from "@/lib/read-api-response";
import { FriendFace } from "@/components/friends-panel";

type BlockedUser = { id: string; name: string; image: string | null; createdAt: number };
export function BlockedUsersPanel() {
  const [blocked, setBlocked] = useState<BlockedUser[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const load = useCallback(async () => {
    const response = await fetch("/api/blocks", { cache: "no-store" });
    setBlocked((await readApiResponse<{ blocked: BlockedUser[] }>(response)).blocked);
  }, []);
  useEffect(() => { const timer = window.setTimeout(() => { void load().catch(() => setMessage("차단 목록을 불러오지 못했어요.")); }, 0); return () => window.clearTimeout(timer); }, [load]);
  async function unblock(userId: string) {
    setBusy(userId); setMessage("");
    try {
      await readApiResponse(await fetch(`/api/blocks?userId=${encodeURIComponent(userId)}`, { method: "DELETE" }));
      setBlocked(current => current.filter(item => item.id !== userId));
      setMessage("차단을 해제했어요.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "차단을 해제하지 못했어요."); }
    finally { setBusy(null); }
  }
  return <section className="clay-surface collection-panel blocked-users-panel">
    <div className="collection-title"><UserRoundX size={20} /><h2>차단한 친구</h2><span>{blocked.length}명</span></div>
    <p className="settings-help">차단을 해제하면 다시 친구 검색과 초대가 가능해져요.</p>
    {blocked.length ? <ul className="friend-list">{blocked.map(friend => <li key={friend.id}><FriendFace friend={friend} /><strong>{friend.name}</strong><button type="button" disabled={busy !== null} onClick={() => void unblock(friend.id)}><Undo2 size={16} /> 차단 해제</button></li>)}</ul> : <p className="collection-empty">차단한 회원이 없어요.</p>}
    {message && <p className="social-message" role="status">{message}</p>}
  </section>;
}
