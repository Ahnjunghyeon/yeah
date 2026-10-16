"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Ban, Check, Copy, Search, UserPlus, UserX } from "lucide-react";
import { readApiResponse } from "@/lib/read-api-response";
import { parseFriendSearch } from "@/lib/friend-identity";

type Friend = { id: string; name: string; image: string | null };
type Match = Friend & { tag: string };
type Data = { identity: { name: string; tag: string }; friends: Friend[]; incoming: Friend[]; outgoing: Friend[] };

export function FriendsPanel() {
  const [data, setData] = useState<Data | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Match[]>([]);
  const [searched, setSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const searchVersion = useRef(0);

  const load = useCallback(async () => {
    const response = await fetch("/api/friends", { cache: "no-store" });
    setData(await readApiResponse<Data>(response));
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load().catch(cause => setMessage(cause instanceof Error ? cause.message : "친구를 불러오지 못했어요.")); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function search(event: React.FormEvent) {
    event.preventDefault();
    const name = query.trim();
    if (!parseFriendSearch(name)) {
      setMessage("친구의 이름과 #숫자 4자리를 함께 입력해 주세요.");
      setSearched(false);
      return;
    }
    const requestId = ++searchVersion.current;
    setSearching(true); setSearched(true); setMessage(""); setResults([]);
    try {
      const response = await fetch(`/api/friends?search=${encodeURIComponent(name)}`, { cache: "no-store" });
      const value = await readApiResponse<{ results: Match[] }>(response);
      if (searchVersion.current === requestId) setResults(value.results);
    } catch (cause) { if (searchVersion.current === requestId) setMessage(cause instanceof Error ? cause.message : "친구를 찾지 못했어요."); }
    finally { if (searchVersion.current === requestId) setSearching(false); }
  }

  async function copyIdentity() {
    if (!data) return;
    try { await navigator.clipboard.writeText(`${data.identity.name} #${data.identity.tag}`); setMessage("내 친구 ID를 복사했어요."); }
    catch { setMessage("복사하지 못했어요. 친구 ID를 길게 눌러 복사해 주세요."); }
  }

  async function act(action: "request" | "accept" | "remove" | "block", userId: string) {
    if (action === "block" && !window.confirm("이 회원을 차단할까요? 친구 관계와 대기 중인 요청이 정리되고, 설정에서 다시 해제할 수 있어요.")) return;
    setBusy(true); setMessage("");
    try {
      const selected = results.find(friend => friend.id === userId);
      const response = await fetch(action === "remove" ? `/api/friends?userId=${encodeURIComponent(userId)}` : action === "block" ? "/api/blocks" : "/api/friends", {
        method: action === "remove" ? "DELETE" : "POST", headers: { "content-type": "application/json" },
        ...(action !== "remove" ? { body: JSON.stringify(action === "request"
          ? { action, userId, name: selected?.name, tag: selected?.tag }
          : action === "block" ? { userId } : { action, userId }) } : {}),
      });
      await readApiResponse<{ sent?: boolean; accepted?: boolean; removed?: boolean }>(response);
      await load();
      setMessage(action === "request" ? "친구 요청을 보냈어요." : action === "accept" ? "친구가 되었어요!" : action === "block" ? "회원을 차단했어요. 설정에서 관리할 수 있어요." : "목록에서 제거했어요.");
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
      <p className="social-help">이름과 친구 ID를 함께 입력하면 바로 요청할 수 있어요.</p>
      <div className="friend-self-tag"><div><small>내 친구 ID</small><strong>{data ? <>{data.identity.name}<span>#{data.identity.tag}</span></> : "불러오는 중이에요"}</strong></div><button type="button" onClick={() => void copyIdentity()} disabled={!data}><Copy size={16} /> 복사</button></div>
      <form className="friend-search-form" onSubmit={event => void search(event)}>
        <div className="friend-search-row"><label className="friend-search-label" htmlFor="friend-search">친구 이름</label><div className="friend-search-field"><input id="friend-search" className="clay-input" value={query} onChange={event => { ++searchVersion.current; setQuery(event.target.value); setResults([]); setSearching(false); setSearched(false); }} maxLength={30} autoComplete="off" placeholder="예: 안중현 #8402" /><button type="submit" disabled={searching} aria-label="친구 검색"><Search size={20} /></button></div></div>
        <p className="friend-search-hint">친구의 이름 #0000으로 검색해보세요.</p>
      </form>
      {searched && <div className="friend-search-results" aria-live="polite">
        {searching ? <p className="friend-search-state">친구를 찾는 중이에요…</p> : results.length ? <ul className="friend-list">{results.map(friend => <li key={friend.id}>
          <FriendFace friend={friend} /><span className="friend-search-identity"><strong>{friend.name}<span>#{friend.tag}</span></strong></span>
          {relation(friend.id) ? <span className="friend-relation">{relation(friend.id)}</span> : <button type="button" disabled={busy || !data} onClick={() => void act("request", friend.id)}><UserPlus size={16} /> 요청</button>}
        </li>)}</ul> : <p className="friend-search-state">일치하는 친구가 없어요. 이름과 친구 ID를 확인해 주세요.</p>}
      </div>}
      {message && <p className="social-message" role="status">{message}</p>}
    </section>
    {!!data?.incoming.length && <section className="clay-surface collection-panel"><div className="collection-title"><UserPlus size={20} /><h2>받은 친구 요청</h2><span>{data.incoming.length}개</span></div><ul className="friend-list">{data.incoming.map(friend => <li key={friend.id}><FriendFace friend={friend} /><strong>{friend.name}</strong><button type="button" disabled={busy} onClick={() => void act("accept", friend.id)}><Check size={16} /> 수락</button><button type="button" disabled={busy} onClick={() => void act("remove", friend.id)} aria-label={`${friend.name}님 요청 거절`}><UserX size={16} /></button></li>)}</ul></section>}
    <section className="clay-surface collection-panel"><div className="collection-title"><UserPlus size={20} /><h2>내 친구</h2><span>{data?.friends.length ?? 0}명</span></div>{data?.friends.length ? <ul className="friend-list">{data.friends.map(friend => <li key={friend.id}><FriendFace friend={friend} /><strong>{friend.name}</strong><button type="button" disabled={busy} onClick={() => void act("remove", friend.id)}>삭제</button><button type="button" className="friend-block-button" disabled={busy} onClick={() => void act("block", friend.id)}><Ban size={15} /> 차단</button></li>)}</ul> : <p className="collection-empty">아직 등록된 친구가 없어요. 위에서 이름으로 검색해 보세요.</p>}</section>
    {!!data?.outgoing.length && <section className="clay-surface collection-panel"><div className="collection-title"><h2>보낸 요청</h2></div><ul className="friend-list">{data.outgoing.map(friend => <li key={friend.id}><FriendFace friend={friend} /><strong>{friend.name}</strong><span>수락 기다리는 중</span><button type="button" disabled={busy} onClick={() => void act("remove", friend.id)}>취소</button></li>)}</ul></section>}
  </div>;
}

export function FriendFace({ friend }: { friend: Friend }) {
  const [broken, setBroken] = useState<string | null>(null);
  return <span className="friend-face">{friend.image && friend.image !== broken ? <img src={friend.image} alt="" referrerPolicy="no-referrer" onError={() => setBroken(friend.image)} /> : friend.name.slice(0, 1)}</span>;
}
