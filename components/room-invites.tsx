"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Send } from "lucide-react";
import { readApiResponse } from "@/lib/read-api-response";

type Friend = { id: string; name: string; image: string | null };

export function RoomInvites({ roomId, memberIds }: { roomId: string; memberIds: string[] }) {
  const [friends, setFriends] = useState<Friend[] | null>(null);
  const [sent, setSent] = useState<string[]>([]);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void fetch("/api/friends", { cache: "no-store" })
      .then(response => readApiResponse<{ friends: Friend[] }>(response))
      .then(result => { if (active) setFriends(result.friends); })
      .catch(() => { if (active) setError("친구 목록을 불러오지 못했어요."); });
    return () => { active = false; };
  }, []);

  async function invite(friend: Friend) {
    setBusyId(friend.id); setError("");
    try {
      const response = await fetch(`/api/rooms/${roomId}/invite`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ friendId: friend.id }) });
      await readApiResponse<{ sent: true }>(response);
      setSent(previous => [...previous, friend.id]);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "초대하지 못했어요."); }
    finally { setBusyId(""); }
  }

  const available = friends?.filter(friend => !memberIds.includes(friend.id)) ?? [];
  return <div className="room-invites"><div className="room-invites-head"><h3>친구 초대하기</h3><p>친구에게 방 알림을 보내 함께 시작해요.</p></div>
    {friends === null && !error ? <p className="room-invites-empty">친구 목록을 불러오는 중…</p> : !available.length ? <p className="room-invites-empty">{friends?.length ? "친구가 모두 방에 들어왔어요." : <>친구가 없어요. <Link href="/friends">친구 추가하기</Link></>}</p> : <div className="room-invites-list">{available.map(friend => <div className="room-invite-friend" key={friend.id}><span className="room-invite-avatar">{friend.image?.startsWith("https://") ? <Image src={friend.image} alt="" width={35} height={35} unoptimized referrerPolicy="no-referrer" /> : friend.name.slice(0, 1)}</span><strong>{friend.name}</strong><button type="button" disabled={!!busyId || sent.includes(friend.id)} onClick={() => void invite(friend)}><Send size={15} /> {sent.includes(friend.id) ? "보냄" : "초대"}</button></div>)}</div>}
    {error && <p className="mafia-error" role="alert">{error}</p>}
  </div>;
}
