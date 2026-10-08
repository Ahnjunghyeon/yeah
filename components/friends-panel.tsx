"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, UserPlus, UserX } from "lucide-react";

type Friend = { id: string; name: string; image: string | null };
type Data = { friendCode: string; friends: Friend[]; incoming: Friend[]; outgoing: Friend[] };

export function FriendsPanel() {
  const [data, setData] = useState<Data | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const load = useCallback(async () => {
    const response = await fetch("/api/friends", { cache: "no-store" });
    const value = await response.json() as Data & { error?: string };
    if (!response.ok) throw new Error(value.error || "친구를 불러오지 못했어요.");
    setData(value);
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => { void load().catch(cause => setMessage(cause instanceof Error ? cause.message : "친구를 불러오지 못했어요.")); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function act(action: "request" | "accept" | "remove", value: string) {
    setBusy(true); setMessage("");
    try {
      const response = await fetch(action === "remove" ? `/api/friends?userId=${encodeURIComponent(value)}` : "/api/friends", {
        method: action === "remove" ? "DELETE" : "POST", headers: { "content-type": "application/json" },
        ...(action !== "remove" ? { body: JSON.stringify(action === "request" ? { action, code: value } : { action, userId: value }) } : {}),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "처리하지 못했어요.");
      if (action === "request") setCode("");
      await load(); setMessage(action === "request" ? "친구 요청을 보냈어요." : action === "accept" ? "친구가 되었어요!" : "목록에서 제거했어요.");
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : "다시 시도해 주세요."); }
    finally { setBusy(false); }
  }
  async function copyCode() {
    if (!data) return;
    try { await navigator.clipboard.writeText(data.friendCode); setMessage("내 코드를 복사했어요."); }
    catch { setMessage("코드를 길게 눌러 복사해 주세요."); }
  }
  return <div className="friend-panels">
    <section className="clay-surface collection-panel"><div className="collection-title"><UserPlus size={20} /><h2>친구 추가</h2></div><p className="social-help">내 코드를 친구에게 알려주거나 친구의 코드를 입력해 주세요.</p>
      <div className="friend-code"><span>내 코드 <strong>{data?.friendCode ?? "불러오는 중"}</strong></span><button type="button" onClick={copyCode} disabled={!data}><Copy size={16} /> 복사</button></div>
      <form className="friend-add-form" onSubmit={event => { event.preventDefault(); void act("request", code.trim()); }}><label htmlFor="friend-code">친구 코드 입력</label><div><input id="friend-code" className="clay-input" value={code} onChange={event => setCode(event.target.value)} maxLength={16} autoComplete="off" placeholder="친구에게 받은 코드" required /><button type="submit" disabled={busy}>요청 보내기</button></div></form>
      {message && <p className="social-message" role="status">{message}</p>}
    </section>
    {!!data?.incoming.length && <section className="clay-surface collection-panel"><div className="collection-title"><UserPlus size={20} /><h2>받은 친구 요청</h2><span>{data.incoming.length}개</span></div><ul className="friend-list">{data.incoming.map(friend => <li key={friend.id}><FriendFace friend={friend} /><strong>{friend.name}</strong><button type="button" disabled={busy} onClick={() => void act("accept", friend.id)}><Check size={16} /> 수락</button><button type="button" disabled={busy} onClick={() => void act("remove", friend.id)} aria-label={`${friend.name}님 요청 거절`}><UserX size={16} /></button></li>)}</ul></section>}
    <section className="clay-surface collection-panel"><div className="collection-title"><UserPlus size={20} /><h2>내 친구</h2><span>{data?.friends.length ?? 0}명</span></div>{data?.friends.length ? <ul className="friend-list">{data.friends.map(friend => <li key={friend.id}><FriendFace friend={friend} /><strong>{friend.name}</strong><button type="button" disabled={busy} onClick={() => void act("remove", friend.id)}>삭제</button></li>)}</ul> : <p className="collection-empty">아직 등록된 친구가 없어요. 친구 코드를 주고받아 보세요.</p>}</section>
    {!!data?.outgoing.length && <section className="clay-surface collection-panel"><div className="collection-title"><h2>보낸 요청</h2></div><ul className="friend-list">{data.outgoing.map(friend => <li key={friend.id}><FriendFace friend={friend} /><strong>{friend.name}</strong><span>수락 기다리는 중</span><button type="button" disabled={busy} onClick={() => void act("remove", friend.id)}>취소</button></li>)}</ul></section>}
  </div>;
}

export function FriendFace({ friend }: { friend: Friend }) {
  const [broken, setBroken] = useState<string | null>(null);
  return <span className="friend-face">{friend.image && friend.image !== broken ? <img src={friend.image} alt="" referrerPolicy="no-referrer" onError={() => setBroken(friend.image)} /> : friend.name.slice(0, 1)}</span>;
}
