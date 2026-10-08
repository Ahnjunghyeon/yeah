"use client";

import { useState } from "react";
import Link from "next/link";
import { Send } from "lucide-react";
import { FriendFace } from "@/components/friends-panel";
import { readApiResponse } from "@/lib/read-api-response";

type Friend = { id: string; name: string; image: string | null };

export function SendToFriend({ questionId }: { questionId: string }) {
  const [open, setOpen] = useState(false);
  const [friends, setFriends] = useState<Friend[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  async function toggle() {
    if (open) return setOpen(false);
    setOpen(true); setMessage("");
    try {
      const response = await fetch("/api/friends", { cache: "no-store" });
      const result = await readApiResponse<{ friends?: Friend[] }>(response);
      setFriends(result.friends ?? []);
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : "친구를 불러오지 못했어요."); }
  }
  async function send(friend: Friend) {
    setBusy(friend.id); setMessage("");
    try {
      const response = await fetch(`/api/questions/${questionId}/send`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ friendId: friend.id }) });
      await readApiResponse<{ sent: boolean }>(response);
      setMessage(`${friend.name}님께 문제를 보냈어요!`);
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : "잠시 후 다시 시도해 주세요."); }
    finally { setBusy(null); }
  }
  return <div className="friend-send"><button type="button" className="ready-friend-button" onClick={() => void toggle()} aria-expanded={open}><Send size={18} /> 친구에게 보내기</button>
    {open && <div className="friend-send-list">{friends === null ? <p>친구 목록을 불러오는 중이에요.</p> : friends.length ? friends.map(friend => <button type="button" key={friend.id} onClick={() => void send(friend)} disabled={!!busy}><FriendFace friend={friend} /><span>{friend.name}</span><Send size={15} /></button>) : <p>아직 친구가 없어요. <Link href="/friends">친구 추가하기</Link></p>}{message && <p role="status" className="social-message">{message}</p>}</div>}
  </div>;
}
