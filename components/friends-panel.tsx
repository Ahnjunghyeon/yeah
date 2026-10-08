"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Search, UserPlus, UserX } from "lucide-react";
import { readApiResponse } from "@/lib/read-api-response";

type Friend = { id: string; name: string; image: string | null };
type Match = Friend & { suffix: string };
type Data = { friends: Friend[]; incoming: Friend[]; outgoing: Friend[] };

export function FriendsPanel() {
  const [data, setData] = useState<Data | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Match[]>([]);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const response = await fetch("/api/friends", { cache: "no-store" });
    setData(await readApiResponse<Data>(response));
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load().catch(cause => setMessage(cause instanceof Error ? cause.message : "친구를 불러오지 못했어요.")); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    const name = query.trim();
    if (name.length < 2) {
      const timer = window.setTimeout(() => { setResults([]); setSearching(false); }, 0);
      return () => window.clearTimeout(timer);
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const response = await fetch(`/api/friends?search=${encodeURIComponent(name)}`, { signal: controller.signal });
        const value = await readApiResponse<{ results: Match[] }>(response);
        setResults(value.results);
        setMessage("");
      } catch (cause) {
        if (!controller.signal.aborted) setMessage(cause instanceof Error ? cause.message : "친구를 찾지 못했어요.");
      } finally { if (!controller.signal.aborted) setSearching(false); }
    }, 300);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query]);

  async function act(action: "request" | "accept" | "remove", userId: string) {
    setBusy(true); setMessage("");
    try {
      const response = await fetch(action === "remove" ? `/api/friends?userId=${encodeURIComponent(userId)}` : "/api/friends", {
        method: action === "remove" ? "DELETE" : "POST", headers: { "content-type": "application/json" },
        ...(action !== "remove" ? { body: JSON.stringify({ action, userId }) } : {}),
      });
      await readApiResponse<{ sent?: boolean; accepted?: boolean; removed?: boolean }>(response);
      await load();
      setMessage(action === "request" ? "친구 요청을 보냈어요." : action === "accept" ? "친구가 되었어요!" : "목록에서 제거했어요.");
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : "다시 시도해 주세요."); }
    finally { setBusy(false); }
  }

  function relation(id: string) {
    if (data?.friends.some(friend => friend.id === id)) return "친구";
    if (data?.outgoing.some(friend => friend.id === id)) return "요청 중";
    if (data?.incoming.some(friend => friend.id === id)) return "받은 요청";
    return null;
  }

  return <div className="friend-panels">
    <section className="clay-surface collection-panel friend-search-panel">
      <div className="collection-title"><UserPlus size={20} /><h2>친구 추가</h2></div>
      <p className="social-help">친구 이름을 검색해 프로필을 확인하고 요청해 보세요.</p>
      <label className="friend-search-label" htmlFor="friend-search">친구 이름</label>
      <div className="friend-search-field"><Search size={19} aria-hidden="true" /><input id="friend-search" className="clay-input" value={query} onChange={event => { const value = event.target.value; setQuery(value); setResults([]); setSearching(value.trim().length >= 2); }} maxLength={30} autoComplete="off" placeholder="이름을 두 글자 이상 입력" /></div>
      {query.trim().length >= 2 && <div className="friend-search-results" aria-live="polite">
        {searching ? <p className="friend-search-state">친구를 찾는 중이에요…</p> : results.length ? <ul className="friend-list">{results.map(friend => <li key={friend.id}>
          <FriendFace friend={friend} /><span className="friend-search-identity"><strong>{friend.name}</strong><small>#{friend.suffix}</small></span>
          {relation(friend.id) ? <span className="friend-relation">{relation(friend.id)}</span> : <button type="button" disabled={busy || !data} onClick={() => void act("request", friend.id)}><UserPlus size={16} /> 요청</button>}
        </li>)}</ul> : <p className="friend-search-state">일치하는 친구가 없어요. 상대방이 예?에 로그인했는지 확인해 주세요.</p>}
      </div>}
      {message && <p className="social-message" role="status">{message}</p>}
    </section>
    {!!data?.incoming.length && <section className="clay-surface collection-panel"><div className="collection-title"><UserPlus size={20} /><h2>받은 친구 요청</h2><span>{data.incoming.length}개</span></div><ul className="friend-list">{data.incoming.map(friend => <li key={friend.id}><FriendFace friend={friend} /><strong>{friend.name}</strong><button type="button" disabled={busy} onClick={() => void act("accept", friend.id)}><Check size={16} /> 수락</button><button type="button" disabled={busy} onClick={() => void act("remove", friend.id)} aria-label={`${friend.name}님 요청 거절`}><UserX size={16} /></button></li>)}</ul></section>}
    <section className="clay-surface collection-panel"><div className="collection-title"><UserPlus size={20} /><h2>내 친구</h2><span>{data?.friends.length ?? 0}명</span></div>{data?.friends.length ? <ul className="friend-list">{data.friends.map(friend => <li key={friend.id}><FriendFace friend={friend} /><strong>{friend.name}</strong><button type="button" disabled={busy} onClick={() => void act("remove", friend.id)}>삭제</button></li>)}</ul> : <p className="collection-empty">아직 등록된 친구가 없어요. 위에서 이름으로 검색해 보세요.</p>}</section>
    {!!data?.outgoing.length && <section className="clay-surface collection-panel"><div className="collection-title"><h2>보낸 요청</h2></div><ul className="friend-list">{data.outgoing.map(friend => <li key={friend.id}><FriendFace friend={friend} /><strong>{friend.name}</strong><span>수락 기다리는 중</span><button type="button" disabled={busy} onClick={() => void act("remove", friend.id)}>취소</button></li>)}</ul></section>}
  </div>;
}

export function FriendFace({ friend }: { friend: Friend }) {
  const [broken, setBroken] = useState<string | null>(null);
  return <span className="friend-face">{friend.image && friend.image !== broken ? <img src={friend.image} alt="" referrerPolicy="no-referrer" onError={() => setBroken(friend.image)} /> : friend.name.slice(0, 1)}</span>;
}
