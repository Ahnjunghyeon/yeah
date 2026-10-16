"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Pencil, Type, UsersRound } from "lucide-react";

type QuizType = "mafia" | "relay" | "word" | "drawing";
type QuizStatus = "ready" | "wrong" | "correct";

const quizzes = {
  mafia: {
    prompt: "친구들은 도넛, 한 명만 베이글을 받았어요. 다른 그림은?",
    choices: ["첫 번째", "두 번째", "세 번째"],
    answer: "두 번째",
  },
  relay: {
    prompt: "친구들이 차례로 이어 그린 그림이에요. 무엇일까요?",
    choices: ["자전거", "킥보드", "유모차"],
    answer: "자전거",
  },
  word: {
    prompt: "비가 그친 뒤 하늘에 나타나는 일곱 빛깔은?",
    choices: ["노을", "무지개", "별"],
    answer: "무지개",
  },
  drawing: {
    prompt: "그림 속 물건은 뭘까요?",
    choices: ["나무", "우산", "버섯"],
    answer: "우산",
  },
} as const;

function UmbrellaDoodle() {
  return <svg className="mini-quiz-doodle" viewBox="0 0 120 105" fill="none" role="img" aria-label="비를 막을 때 쓰는 물건을 그린 그림">
    <path d="M19 52C25 26 41 17 60 17c19 0 35 9 41 35-7-5-14-4-20 0-8-5-14-5-21 0-7-5-13-5-20 0-6-5-13-5-21 0Z" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M60 18V77c0 14-18 16-22 6" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="m13 73-3 9m12-2-3 8m85-16-3 9m10-1-3 8" stroke="#8DB7F4" strokeWidth="3" strokeLinecap="round" />
  </svg>;
}

function Pastry({ cx, flavor }: { cx: number; flavor: "berry" | "plain" }) {
  const berry = flavor === "berry";
  const sprinkles = berry ? ["#fff1bd", "#8f64bd", "#f9f5ec", "#7bbd9f"] : ["#9c7050", "#fff0bc", "#c87e52", "#fff8df"];
  const sesame = [
    [-24, 42, -25], [-14, 30, 20], [-2, 26, 5], [12, 30, -18], [24, 43, 28],
    [-27, 54, 12], [-19, 65, -30], [-8, 70, 18], [7, 71, -12], [20, 62, 25],
  ] as const;
  return <g transform={`translate(${cx} 0)`}>
    <ellipse cx="0" cy="86" rx="36" ry="7" fill="#6c5575" opacity=".12"/>
    <circle cy="49" r="34" fill={berry ? "url(#dough-berry)" : "url(#dough-vanilla)"} stroke="#b78662" strokeWidth="1.5"/>
    <circle cy="49" r="12" fill="#f4eff9" stroke="#b78662" strokeWidth="1.5"/>
    {berry ? <>
      <path d="M-31 42C-26 19 25 17 31 42c-5-4-9 2-14-1-5 5-10-2-16 2-5 5-10-1-15 2-4 3-7-1-10-3Z" fill="url(#berry-icing)"/>
      <path d="M-16 34q5-5 10-2M4 29q5-3 10 0M-27 45q3-4 7-2" stroke="#ffeaf5" strokeWidth="1.4" strokeLinecap="round" opacity=".85"/>
      {sprinkles.map((color, index) => <path key={index} d={index % 2 ? "M-20 35l4 2" : "M8 36l4-2"} transform={`translate(${(index-1)*5} ${index*2})`} stroke={color} strokeWidth="2" strokeLinecap="round"/>)}
    </> : <>
      <path d="M-27 38q2-8 8-10M8 28q11 2 17 11M-24 61q5 8 12 10" stroke="#f7dfac" strokeWidth="2" strokeLinecap="round" opacity=".85"/>
      {sesame.map(([x,y,rotation],index)=><ellipse key={index} cx={x} cy={y} rx="2.3" ry="1.15" transform={`rotate(${rotation} ${x} ${y})`} fill={sprinkles[index%sprinkles.length]}/>)}
    </>}
    <circle cy="49" r="12" fill="#f4eff9"/>
    <circle cy="49" r="15" stroke="#ffffff" strokeOpacity=".65" strokeWidth="1.5"/>
  </g>;
}

function MafiaDoodle() {
  return <svg className="mini-quiz-doodle mini-quiz-game-doodle" viewBox="0 0 300 100" fill="none" role="img" aria-label="분홍색 도넛 두 개와 참깨가 뿌려진 베이글 하나">
    <defs>
      <radialGradient id="dough-berry" cx="35%" cy="28%" r="78%"><stop stopColor="#f4c99b"/><stop offset=".7" stopColor="#dda06d"/><stop offset="1" stopColor="#bd7957"/></radialGradient>
      <radialGradient id="dough-vanilla" cx="35%" cy="25%" r="80%"><stop stopColor="#f9dfa9"/><stop offset=".72" stopColor="#e9bc7b"/><stop offset="1" stopColor="#c58a5b"/></radialGradient>
      <linearGradient id="berry-icing" x1="-20" y1="20" x2="24" y2="60" gradientUnits="userSpaceOnUse"><stop stopColor="#f3a5c8"/><stop offset="1" stopColor="#c85f95"/></linearGradient>
    </defs>
    <Pastry cx={52} flavor="berry"/><Pastry cx={150} flavor="plain"/><Pastry cx={248} flavor="berry"/>
    <path d="M18 91h264" stroke="#dcd4e6" strokeWidth="1" strokeDasharray="3 5"/>
  </svg>;
}

function BicycleDoodle() {
  return <svg className="mini-quiz-doodle mini-quiz-game-doodle mini-quiz-bicycle" viewBox="0 0 280 120" fill="none" role="img" aria-label="두 바퀴와 삼각 프레임이 연결된 민트색 자전거 그림">
    <ellipse cx="140" cy="110" rx="112" ry="4" fill="#6c5575" opacity=".09"/>
    <g strokeLinecap="round" strokeLinejoin="round">
      <g stroke="#554b68" strokeWidth="4">
        <circle cx="61" cy="76" r="32"/><circle cx="219" cy="76" r="32"/>
      </g>
      <g stroke="#d4ccdf" strokeWidth="1.2">
        <path d="M61 46v60M31 76h60M40 55l42 42M40 97l42-42M219 46v60M189 76h60M198 55l42 42M198 97l42-42"/>
      </g>
      <g stroke="#66aa99" strokeWidth="5">
        <path d="M61 76L104 35L129 76Z"/>
        <path d="M104 35H192L129 76"/>
        <path d="M192 35L219 76"/>
      </g>
      <path d="M104 35l-5-13M192 35l-7-18h19q8 0 8 7v5" stroke="#8972b5" strokeWidth="4"/>
      <path d="M87 21h25" stroke="#554b68" strokeWidth="6"/>
      <path d="M205 29h7" stroke="#554b68" strokeWidth="4"/>
      <circle cx="129" cy="76" r="8" fill="#faf8ff" stroke="#8972b5" strokeWidth="3"/>
      <path d="M129 76l12 12m-24-24 12 12M136 89h12M110 63h12" stroke="#554b68" strokeWidth="3"/>
      <circle cx="61" cy="76" r="3" fill="#8972b5"/>
      <circle cx="219" cy="76" r="3" fill="#8972b5"/>
      <path d="M109 35h71" stroke="#bde4d7" strokeWidth="1.5"/>
      <circle cx="196" cy="29" r="3" fill="#edc879"/>
    </g>
  </svg>;
}

function GameDoodle({ type }: { type: "mafia" | "relay" }) {
  return type === "mafia" ? <MafiaDoodle /> : <BicycleDoodle />;
}

export function LandingMiniQuiz() {
  const [type, setType] = useState<QuizType>("mafia");
  const [choice, setChoice] = useState<string | null>(null);
  const [status, setStatus] = useState<QuizStatus>("ready");

  const quiz = quizzes[type];
  function switchType(next: QuizType) {
    setType(next);
    setChoice(null);
    setStatus("ready");
  }
  function checkAnswer() {
    if (!quiz || !choice) return;
    setStatus(choice === quiz.answer ? "correct" : "wrong");
  }

  return <div className={`mini-quiz-card mini-quiz-${type}`} aria-label="체험용 미니 퀴즈">
    <div className="mini-quiz-head">
      <strong>먼저 하나 풀어볼까요?</strong>
      <div className="mini-quiz-types" data-selected={type} role="group" aria-label="미니 퀴즈 종류">
        <span className="mini-quiz-liquid-lens" aria-hidden="true" />
        <button type="button" aria-pressed={type === "mafia"} onClick={() => switchType("mafia")}><UsersRound size={14} aria-hidden="true" /> 마피아</button>
        <button type="button" aria-pressed={type === "relay"} onClick={() => switchType("relay")}><Pencil size={14} aria-hidden="true" /> 이어맞추기</button>
        <button type="button" aria-pressed={type === "word"} onClick={() => switchType("word")}><Type size={14} aria-hidden="true" /> 단어퀴즈</button>
        <button type="button" aria-pressed={type === "drawing"} onClick={() => switchType("drawing")}><Pencil size={14} aria-hidden="true" /> 그림퀴즈</button>
      </div>
    </div>
    {quiz ? <>
      <div className="mini-quiz-question">
        {type === "drawing" && <UmbrellaDoodle />}
        {(type === "mafia" || type === "relay") && <GameDoodle type={type} />}
        <p>{quiz.prompt}</p>
      </div>
      {status === "correct" ? <div className="mini-quiz-result" role="status">
        <span className="mini-quiz-success-wrap" aria-hidden="true"><span className="mini-quiz-sparks">{Array.from({ length: 8 }, (_, index) => <i key={index} />)}</span><span className="mini-quiz-success-icon"><Check size={21} strokeWidth={2.7} /></span></span>
        <strong>{type === "mafia" || type === "relay" ? "맞혔다! 친구랑 한 판 해볼까요?" : "맞혔다! 친구에게도 내볼까요?"}</strong>
        <p>{type === "mafia" || type === "relay" ? "실제 게임은 친구들과 실시간으로 진행돼요." : "이런 퀴즈를 친구에게 보내보세요."}</p>
        <Link href={type === "mafia" ? "/games#rooms-mafia" : type === "relay" ? "/games#rooms-relay" : "/create"}>{type === "mafia" || type === "relay" ? "게임 찾기" : "내 문제 만들기"} <ArrowRight size={16} aria-hidden="true" /></Link>
      </div> : <>
        <div className="mini-quiz-choices" role="group" aria-label="정답 선택">
          {quiz.choices.map(option => <button key={option} type="button" aria-pressed={choice === option} onClick={() => { setChoice(option); setStatus("ready"); }}>{option}</button>)}
        </div>
        <div className="mini-quiz-bottom">
          <span className={status === "wrong" ? "mini-quiz-feedback" : "mini-quiz-help"} role={status === "wrong" ? "status" : undefined}>{status === "wrong" ? "아쉽네요! 다른 답을 골라보세요." : "가볍게 골라보세요"}</span>
          <button type="button" className="mini-quiz-check" disabled={!choice} onClick={checkAnswer}>정답 확인</button>
          {type === "word" || type === "drawing"
            ? <Link className="mini-quiz-create" href="/create">문제 만들기 <ArrowRight size={14} aria-hidden="true" /></Link>
            : <button type="button" className="mini-quiz-create" disabled title="단어퀴즈와 그림퀴즈에서 사용할 수 있어요.">문제 만들기</button>}
        </div>
      </>}
    </> : <div className="mini-quiz-placeholder" aria-hidden="true" />}
  </div>;
}
