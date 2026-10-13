"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Check, RotateCcw } from "lucide-react";
import { DrawingBoard, StrokeArt } from "@/components/drawing-board";
import { GameIcon } from "@/components/game-icon";
import type { Point, Stroke } from "@/lib/game";

type Role = "drawer" | "guesser";
type Snapshot = { name: string; drawing: Stroke[]; contributed: boolean };
const ANSWER = "고양이";
const ASPECT = 500 / 340;
const EMPTY_STROKES: Stroke[] = [];
const stroke = (points: Point[], color = "#6246ea", width = 6): Stroke => ({ points, color, width, style: "pen" });
const ellipse = (x: number, y: number, rx: number, ry: number): Point[] => Array.from({ length: 21 }, (_, i) => {
  const angle = 2 * Math.PI * i / 20;
  return [x + Math.cos(angle) * rx, y + Math.sin(angle) * ry] as Point;
});
const FIRST: Stroke[] = [
  stroke(ellipse(.5, .53, .22, .25)),
  stroke([[.32, .4], [.27, .17], [.45, .29]]),
  stroke([[.55, .29], [.73, .17], [.68, .4]]),
];
const SECOND: Stroke[] = [
  stroke([[.4, .49], [.43, .5]], "#d885a5", 10),
  stroke([[.57, .5], [.6, .49]], "#d885a5", 10),
  stroke([[.47, .61], [.5, .64], [.53, .61]], "#9465bd", 5),
  stroke([[.43, .64], [.28, .62]], "#9465bd", 4),
  stroke([[.43, .68], [.28, .72]], "#9465bd", 4),
  stroke([[.57, .64], [.72, .62]], "#9465bd", 4),
  stroke([[.57, .68], [.72, .72]], "#9465bd", 4),
];

function revealed(strokes: Stroke[], points: number): Stroke[] {
  let remaining = points;
  const result: Stroke[] = [];
  for (const item of strokes) {
    if (remaining <= 0) break;
    const count = Math.min(remaining, item.points.length);
    result.push({ ...item, points: item.points.slice(0, count) });
    remaining -= count;
  }
  return result;
}

const normalized = (value: string) => value.normalize("NFKC").trim().toLocaleLowerCase("ko-KR").replace(/[\s\p{P}\p{S}]/gu, "");

export function TestRelayRoom() {
  const [role, setRole] = useState<Role>("drawer");
  const [ready, setReady] = useState(false);
  const [started, setStarted] = useState(false);
  const [turn, setTurn] = useState(0);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [drawing, setDrawing] = useState<Stroke[]>([]);
  const [aspect, setAspect] = useState(ASPECT);
  const [progress, setProgress] = useState(0);
  const [guess, setGuess] = useState("");
  const [finalGuess, setFinalGuess] = useState<string | null>(null);

  const myDrawingTurn = role === "drawer" && turn === 0;
  const myGuessTurn = role === "guesser" && turn === 2;
  const botTurn = started && turn < 2 && !myDrawingTurn;
  const botAddition = turn === 0 ? FIRST : SECOND;
  const botPoints = botAddition.reduce((sum, item) => sum + item.points.length, 0);
  const prior = snapshots.at(-1)?.drawing ?? EMPTY_STROKES;
  const watching = botTurn ? [...prior, ...revealed(botAddition, progress)] : prior;
  const finished = finalGuess !== null;
  const correct = finished && normalized(finalGuess) === normalized(ANSWER);
  const drawers = role === "drawer" ? ["나", "보라"] : ["보라", "민트"];
  const guesser = role === "drawer" ? "민트" : "나";

  useEffect(() => {
    if (!botTurn || progress >= botPoints) return;
    const timer = window.setInterval(() => setProgress(value => Math.min(botPoints, value + 1)), 110);
    return () => window.clearInterval(timer);
  }, [botTurn, progress, botPoints]);

  useEffect(() => {
    if (!botTurn || progress < botPoints) return;
    const timer = window.setTimeout(() => {
      const name = turn === 0 ? "보라" : role === "drawer" ? "보라" : "민트";
      const completed = [...prior, ...botAddition];
      setSnapshots(previous => [...previous, { name, drawing: completed, contributed: true }]);
      setDrawing(completed);
      setProgress(0);
      setTurn(value => value + 1);
    }, 750);
    return () => window.clearTimeout(timer);
  }, [botTurn, progress, botPoints, botAddition, prior, turn, role]);

  useEffect(() => {
    if (!started || turn !== 2 || myGuessTurn || finished) return;
    const timer = window.setTimeout(() => setFinalGuess(ANSWER), 1300);
    return () => window.clearTimeout(timer);
  }, [started, turn, myGuessTurn, finished]);

  const reset = () => {
    setReady(false); setStarted(false); setTurn(0); setSnapshots([]); setDrawing([]);
    setAspect(ASPECT); setProgress(0); setGuess(""); setFinalGuess(null);
  };
  const submitDrawing = (next: Stroke[]) => {
    setSnapshots([{ name: "나", drawing: next, contributed: next.length > 0 }]);
    setDrawing(next); setProgress(0); setTurn(1);
  };
  function submitGuess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (guess.trim()) setFinalGuess(guess.trim());
  }

  return <div className="mafia-room test-relay-room">
    <section className="clay-surface mafia-panel mafia-room-head"><div className="mafia-title-line"><span className="mafia-mark game-mark"><GameIcon name="relay" size={60} /></span><div><h1>그림 이어맞추기 TEST</h1><p>3명 체험 · 하나의 그림을 차례로 완성해요</p></div></div><span className="test-room-badge">TEST</span></section>
    <p className="test-room-explain">나와 가상 참가자 2명으로 게임 흐름을 체험합니다. 로그인·실시간 연결·DB 저장 없이 브라우저에서만 진행돼요. 실제 방에서는 첫 정답자를 무작위로 고른 다음, 같은 참가자끼리 다시 하면 정답자 역할이 차례로 돌아갑니다.</p>

    {!started && <section className="clay-surface mafia-panel room-lobby"><div className="room-lobby-header"><div><h2>게임 대기실</h2><p>이번 TEST에서 체험할 역할을 골라 주세요.</p></div><strong>{ready ? 3 : 2}/3 준비</strong></div>
      <div className="test-relay-roles" role="group" aria-label="TEST에서 체험할 역할"><button type="button" className={role === "drawer" ? "chosen" : ""} aria-pressed={role === "drawer"} onClick={() => setRole("drawer")}><strong>그림 담당</strong><small>내가 먼저 그리고 친구가 이어 그려요</small></button><button type="button" className={role === "guesser" ? "chosen" : ""} aria-pressed={role === "guesser"} onClick={() => setRole("guesser")}><strong>마지막 정답자</strong><small>친구들이 완성한 그림을 맞혀요</small></button></div>
      <div className="room-seat-grid" aria-label="참가자와 준비 상태">{[{ name: "나", isMe: true }, { name: "보라", isMe: false }, { name: "민트", isMe: false }].map((player, index) => <article className={`room-seat ${!player.isMe || ready ? "is-ready" : ""}`} key={player.name}><div className={`room-seat-avatar test-avatar test-avatar-${index}`}>{player.name.slice(0, 1)}</div><div className="room-seat-detail"><strong>{player.name}</strong><small>{player.isMe ? "방장" : "가상 참가자"} · {player.name === guesser ? "마지막 정답" : "그림 담당"}</small></div><span className={`room-seat-state ${!player.isMe || ready ? "ready" : ""}`}>{!player.isMe || ready ? <><Check size={13} /> 준비 완료</> : "준비 전"}</span></article>)}</div>
      <div className="room-lobby-actions"><button type="button" className={ready ? "mafia-soft-button" : "clay-primary"} onClick={() => setReady(value => !value)}>{ready ? "준비 취소" : "준비 완료"}</button><button type="button" className="clay-primary" disabled={!ready} onClick={() => setStarted(true)}>모두 준비했어요 · 시작</button></div>
    </section>}

    {started && !finished && <section className="clay-surface mafia-panel"><div className="relay-turn-head"><div><h2>{myDrawingTurn ? "지금은 내 그림 차례!" : myGuessTurn ? "이제 정답을 맞혀 주세요!" : `${turn === 0 ? "보라" : role === "drawer" ? "보라" : "민트"}님이 그리는 중`}</h2><p>{turn + 1}/3번째 차례 · {turn < 2 ? "그림 20초" : "정답 60초"} (TEST에서는 시간 제한 없음)</p></div><span className="relay-turn-badge">{turn < 2 ? "이어 그리기" : "마지막 정답"}</span></div>
      <div className="relay-role-banner"><strong>{role === "drawer" ? "나는 그림 담당 · 두 사람이 하나의 그림을 이어요" : "나는 마지막 정답자 · 완성된 그림을 맞혀요"}</strong><span>정답자 {guesser} · 그림 담당 {drawers.join(" · ")} · 맞히면 정답자 100점, 그림 담당 각 50점</span></div>
      {myDrawingTurn && <><p>제시어를 그림으로 표현해 주세요. 다음 친구가 내 그림 위에 이어 그립니다.</p><div className="mafia-word">{ANSWER}</div><DrawingBoard strokes={drawing} onChange={setDrawing} aspect={aspect} onAspectChange={setAspect} lockedStrokes={0} maxNewStrokes={12} maxNewPoints={350} /><button type="button" className="clay-primary mafia-wide" disabled={!drawing.length} onClick={() => submitDrawing(drawing)}>다음 친구에게 그림 넘기기</button><button type="button" className="mafia-soft-button test-example-button" onClick={() => submitDrawing(FIRST)}>예시 그림으로 바로 진행</button></>}
      {botTurn && <>{role === "guesser" ? <p className="mafia-notice">친구들이 그림을 이어 그리고 있어요. 완성되면 그림이 공개됩니다.</p> : <div className="relay-live-wait"><h3>보라님이 내 그림을 이어 그리는 중</h3><p>제시어 <strong>{ANSWER}</strong> · 새 선이 실시간으로 추가되는 모습을 살펴보세요.</p><StrokeArt strokes={watching} aspect={aspect} /></div>}</>}
      {myGuessTurn && <><p>두 친구가 완성한 그림을 보고 원래 제시어를 한 번 맞혀 보세요.</p><div className="relay-prompt-art"><StrokeArt strokes={prior} aspect={aspect} /></div><form className="relay-guess-form" onSubmit={submitGuess}><label htmlFor="test-relay-guess">내 정답</label><input id="test-relay-guess" value={guess} onChange={event => setGuess(event.target.value)} placeholder="그림의 정답은?" maxLength={30} required /><button type="submit" className="clay-primary" disabled={!guess.trim()}>정답 제출하기</button></form></>}
      {turn === 2 && !myGuessTurn && <><p className="mafia-notice">민트님이 완성된 그림을 보고 정답을 고르는 중이에요.</p><div className="relay-prompt-art"><StrokeArt strokes={prior} aspect={aspect} /></div></>}
    </section>}

    {finished && <section className="clay-surface mafia-panel relay-result"><h2>{correct ? "정답! 함께 그린 그림이 통했어요" : "이번 그림은 아쉽게 못 맞혔어요"}</h2><p>제시어 <strong>{ANSWER}</strong> · 마지막 답 <strong>{finalGuess}</strong></p><div className="relay-scoreboard"><span>{guesser} <strong>+{correct ? 100 : 0}점</strong></span>{drawers.map((name, index) => <span key={name}>{name} <strong>+{correct && snapshots[index]?.contributed ? 50 : 0}점</strong></span>)}</div><ol className="relay-timeline">{snapshots.map((step, index) => <li key={index}><span className="relay-step-number">{index + 1}</span><div><h3>{step.name} · 이어 그리기</h3><StrokeArt strokes={step.drawing} aspect={aspect} /></div></li>)}<li><span className="relay-step-number">3</span><div><h3>{guesser} · 최종 정답</h3><p>{finalGuess}</p></div></li></ol><button type="button" className="mafia-soft-button test-relay-retry" onClick={reset}><RotateCcw size={17} /> 다른 역할로 다시 TEST</button></section>}
    <Link href="/" className="mafia-small-link test-room-exit">메인으로 <ArrowRight size={15} /></Link>
  </div>;
}
