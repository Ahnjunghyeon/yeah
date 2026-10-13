"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Check, RotateCcw } from "lucide-react";
import { GameIcon } from "@/components/game-icon";
import { DrawingBoard, StrokeArt } from "@/components/drawing-board";
import type { Point, Stroke } from "@/lib/game";

type Stage = "waiting" | "drawing" | "watching" | "voting" | "finished";
const PEN = "#6246ea";
const line = (points: Point[], color = PEN, width = 5): Stroke => ({ points, color, width, style: "pen" });
const circle = (x: number, y: number, rx: number, ry: number): Point[] => Array.from({ length: 19 }, (_, i) => {
  const angle = 2 * Math.PI * i / 18;
  return [x + Math.cos(angle) * rx, y + Math.sin(angle) * ry] as Point;
});

const CAT: Stroke[] = [
  line(circle(.5, .52, .21, .27)),
  line([[.32, .4], [.27, .16], [.44, .28]]), line([[.56, .28], [.73, .16], [.68, .4]]),
  line([[.4, .49], [.42, .5]], "#eb7383", 9), line([[.58, .5], [.6, .49]], "#eb7383", 9),
  line([[.47, .61], [.5, .63], [.53, .61]], "#eb7383", 5),
  line([[.48, .64], [.47, .69], [.43, .7]]), line([[.52, .64], [.53, .69], [.57, .7]]),
];
const TIGER: Stroke[] = [
  line(circle(.5, .53, .22, .27), "#df8a45"),
  line([[.33, .39], [.27, .17], [.43, .27]], "#df8a45"), line([[.57, .27], [.73, .17], [.67, .39]], "#df8a45"),
  line([[.43, .33], [.45, .41]], "#644573", 8), line([[.5, .31], [.5, .41]], "#644573", 8),
  line([[.57, .33], [.55, .41]], "#644573", 8),
  line([[.39, .51], [.42, .51]], "#644573", 8), line([[.58, .51], [.61, .51]], "#644573", 8),
  line([[.48, .64], [.5, .66], [.52, .64]], "#644573"),
];
const BOTS = [
  { id: "bot-cat", nickname: "보라", drawing: CAT },
  { id: "bot-tiger", nickname: "민트", drawing: TIGER },
];
const POINTS = Math.max(...BOTS.map(bot => bot.drawing.reduce((total, stroke) => total + stroke.points.length, 0)));

function revealed(strokes: Stroke[], limit: number): Stroke[] {
  let left = limit;
  const result: Stroke[] = [];
  for (const stroke of strokes) {
    if (left <= 0) break;
    const count = Math.min(left, stroke.points.length);
    result.push({ ...stroke, points: stroke.points.slice(0, count), pressures: stroke.pressures?.slice(0, count) });
    left -= count;
  }
  return result;
}

export function TestMafiaRoom() {
  const [stage, setStage] = useState<Stage>("waiting");
  const [ready, setReady] = useState(false);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [myDrawing, setMyDrawing] = useState<Stroke[]>([]);
  const [aspect, setAspect] = useState(500 / 340);
  const [progress, setProgress] = useState(0);
  const [vote, setVote] = useState("");

  useEffect(() => {
    if (stage !== "watching") return;
    const timer = window.setInterval(() => setProgress(value => Math.min(POINTS, value + 1)), 160);
    return () => window.clearInterval(timer);
  }, [stage]);
  useEffect(() => {
    if (stage !== "watching" || progress < POINTS) return;
    const timer = window.setTimeout(() => setStage("voting"), 1400);
    return () => window.clearTimeout(timer);
  }, [stage, progress]);

  const reset = () => { setStage("waiting"); setReady(false); setStrokes([]); setMyDrawing([]); setProgress(0); setVote(""); setAspect(500 / 340); };
  const submit = (drawing: Stroke[]) => { setMyDrawing(drawing); setProgress(0); setStage("watching"); };

  return <div className="mafia-room test-mafia-room">
    <section className="clay-surface mafia-panel mafia-room-head"><div className="mafia-title-line"><span className="mafia-mark game-mark"><GameIcon name="mafia" size={60} /></span><div><h1>그림 마피아 TEST</h1><p>혼자서 흐름 살펴보기 · 3명 시뮬레이션</p></div></div><span className="test-room-badge">TEST</span></section>
    <p className="test-room-explain">이 화면에는 가상의 참가자 2명이 등장합니다. 게임 진행과 화면 디자인을 살펴보는 체험으로, 실제 실시간 연결과 DB 저장은 사용하지 않습니다.</p>

    {stage === "waiting" && <section className="clay-surface mafia-panel room-lobby"><div className="room-lobby-header"><div><h2>게임 대기실</h2><p>모두 준비하면 시작할 수 있어요.</p></div><strong>{ready ? 3 : 2}/3 준비</strong></div>
      <div className="room-seat-grid" aria-label="참가자와 준비 상태">{[{ id: "me", nickname: "나", prepared: ready, host: true }, ...BOTS.map(bot => ({ id: bot.id, nickname: bot.nickname, prepared: true, host: false }))].map((player, index) => <article key={player.id} className={`room-seat ${player.prepared ? "is-ready" : ""}`}><div className={`room-seat-avatar test-avatar test-avatar-${index}`}>{player.nickname.slice(0, 1)}</div><div className="room-seat-detail"><strong>{player.nickname}</strong><small>{player.host ? "방장" : "가상 참가자"}</small></div><span className={`room-seat-state ${player.prepared ? "ready" : ""}`}>{player.prepared ? <><Check size={13} /> 준비 완료</> : "준비 전"}</span></article>)}</div>
      <div className="room-lobby-actions"><button type="button" className={ready ? "mafia-soft-button" : "clay-primary"} onClick={() => setReady(value => !value)}>{ready ? "준비 취소" : "준비 완료"}</button><button type="button" className="clay-primary" disabled={!ready} onClick={() => setStage("drawing")}>모두 준비했어요 · 시작</button></div>
    </section>}

    {stage === "drawing" && <section className="clay-surface mafia-panel"><p className="mafia-word-label">나에게 온 단어</p><div className="mafia-word">고양이</div><p>가상 참가자 중 한 명에게는 다른 단어가 갔어요. 그림으로 표현해 주세요.</p>
      <DrawingBoard strokes={strokes} onChange={setStrokes} aspect={aspect} onAspectChange={setAspect} />
      <button type="button" className="clay-primary mafia-wide" disabled={!strokes.length} onClick={() => submit(strokes)}>그림 제출하기</button>
      <button type="button" className="mafia-soft-button test-example-button" onClick={() => submit(CAT)}>예시 그림으로 바로 진행</button>
    </section>}

    {stage === "watching" && <section className="clay-surface mafia-panel mafia-live-gallery"><h2>친구들은 지금 그리고 있어요</h2><p>내 그림을 냈으니, 가상 참가자들이 그리는 모습을 지켜보세요. 제시어는 보이지 않아요.</p><div className="mafia-gallery">{BOTS.map(bot => <article className="mafia-drawing" key={bot.id}><h3>{bot.nickname} <small>· {progress >= bot.drawing.reduce((n, s) => n + s.points.length, 0) ? "제출 완료" : "그리는 중"}</small></h3><StrokeArt strokes={revealed(bot.drawing, progress)} /></article>)}</div><p className="mafia-progress">그림 제출 {1 + BOTS.filter(bot => progress >= bot.drawing.reduce((n, s) => n + s.points.length, 0)).length}/3</p></section>}

    {(stage === "voting" || stage === "finished") && <section className="clay-surface mafia-panel"><h2>{stage === "finished" ? "그림 다시 보기" : "누가 다른 단어를 받았을까요?"}</h2><p>세 그림을 비교해 보고 다른 단어를 받은 사람을 찾아보세요.</p><div className="mafia-gallery">{[{ id: "me", nickname: "나", drawing: myDrawing, artAspect: aspect }, ...BOTS.map(bot => ({ id: bot.id, nickname: bot.nickname, drawing: bot.drawing, artAspect: 500 / 340 }))].map(player => <article className="mafia-drawing" key={player.id}><h3>{player.nickname}</h3><StrokeArt strokes={player.drawing} aspect={player.artAspect} /></article>)}</div></section>}
    {stage === "voting" && <section className="clay-surface mafia-panel"><h2>마피아 한 명에게 투표</h2><div className="mafia-vote-options">{BOTS.map(bot => <button type="button" key={bot.id} className={vote === bot.id ? "chosen" : ""} aria-pressed={vote === bot.id} onClick={() => setVote(bot.id)}>{bot.nickname}</button>)}</div><button type="button" className="clay-primary mafia-wide" disabled={!vote} onClick={() => setStage("finished")}>이 친구에게 투표하기</button></section>}
    {stage === "finished" && <section className="clay-surface mafia-panel mafia-result"><span className="mafia-result-symbol">{vote === "bot-tiger" ? <Check size={35} /> : "?"}</span><h2>{vote === "bot-tiger" ? "마피아를 찾아냈어요!" : "이번엔 마피아를 놓쳤어요!"}</h2><p>민트님은 <strong>호랑이</strong>, 나와 보라님은 <strong>고양이</strong>를 받았어요.</p><button type="button" className="mafia-soft-button" onClick={reset}><RotateCcw size={17} /> 다시 TEST</button></section>}
    <Link href="/rooms" className="mafia-small-link test-room-exit">실제 방 목록으로 <ArrowRight size={15} /></Link>
  </div>;
}
