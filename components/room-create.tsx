"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Eye, FlaskConical, Gamepad2, LockKeyhole } from "lucide-react";
import { GameIcon } from "@/components/game-icon";

export function RoomCreate({ initialGameType = "mafia" }: { initialGameType?: "mafia" | "relay" | null }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [gameType, setGameType] = useState<"mafia" | "relay" | null>(initialGameType);
  const [visibility, setVisibility] = useState<"public" | "friends">("public");
  const [testMode, setTestMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      if (!gameType) throw new Error("게임 종류를 먼저 선택해 주세요.");
      const res = await fetch("/api/rooms", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, gameType, visibility, testMode }) });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.id) throw new Error(data?.error || "방을 만들지 못했어요.");
      router.push(`/rooms/${data.id}`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "방을 만들지 못했어요."); setBusy(false); }
  }

  return <><section className="clay-surface mafia-intro"><span className="mafia-mark game-mark">{gameType ? <GameIcon name={gameType} size={60} /> : <Gamepad2 size={30} aria-hidden="true" />}</span><div><h1>방 만들기</h1><p>먼저 게임을 고르고, 함께할 친구가 볼 수 있게 방을 설정해요.</p></div></section><form className="clay-surface mafia-create room-create" onSubmit={submit}>
    <label htmlFor="room-title">방 이름</label>
    <input id="room-title" maxLength={30} minLength={2} required value={title} onChange={e => setTitle(e.target.value)} placeholder="예: 오늘 그림 센스 대결" />
    <fieldset><legend>게임 고르기</legend><div className="room-choice-grid">
      <label className={`room-choice ${gameType === "mafia" ? "selected" : ""}`}><input type="radio" name="gameType" value="mafia" checked={gameType === "mafia"} onChange={() => setGameType("mafia")} /><GameIcon name="mafia" size={36} /><strong>그림 마피아</strong><small>다른 단어를 받은 한 명을 찾아요</small></label>
      <label className={`room-choice ${gameType === "relay" ? "selected" : ""}`}><input type="radio" name="gameType" value="relay" checked={gameType === "relay"} onChange={() => setGameType("relay")} /><GameIcon name="relay" size={36} /><strong>그림 이어맞추기</strong><small>한 그림을 차례로 완성하고 마지막 친구가 맞혀요</small></label>
    </div></fieldset>
    <label className={`room-test-toggle ${testMode ? "selected" : ""}`}><input type="checkbox" checked={testMode} onChange={event => setTestMode(event.target.checked)} /><FlaskConical size={23} /><span><strong>혼자 실전 테스트하기</strong><small>실제 방에 봇을 추가해 준비·그림·투표·결과까지 확인해요. 만든 사람에게만 보여요.</small></span></label>
    {!testMode && <fieldset><legend>누가 볼 수 있나요?</legend><div className="room-choice-grid">
      <label className={`room-choice ${visibility === "public" ? "selected" : ""}`}><input type="radio" name="visibility" value="public" checked={visibility === "public"} onChange={() => setVisibility("public")} /><Eye size={20} /><strong>전체방</strong><small>모든 로그인 회원이 목록에서 찾아요</small></label>
      <label className={`room-choice ${visibility === "friends" ? "selected" : ""}`}><input type="radio" name="visibility" value="friends" checked={visibility === "friends"} onChange={() => setVisibility("friends")} /><LockKeyhole size={20} /><strong>친구방</strong><small>내 친구만 목록과 방을 볼 수 있어요</small></label>
    </div></fieldset>}
    <button className="clay-primary" disabled={busy || !gameType} type="submit">{busy ? "방 만드는 중…" : "방 만들기"}</button>
    {error && <p className="mafia-error" role="alert">{error}</p>}
  </form></>;
}
