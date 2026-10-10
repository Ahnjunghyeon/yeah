"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Pencil, Type } from "lucide-react";

type QuizType = "word" | "drawing";
type QuizStatus = "ready" | "wrong" | "correct";

const quizzes = {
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

export function LandingMiniQuiz() {
  const [type, setType] = useState<QuizType | null>(null);
  const [choice, setChoice] = useState<string | null>(null);
  const [status, setStatus] = useState<QuizStatus>("ready");

  // Pick once per visit after hydration so the server and browser markup agree.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setType(Math.random() < .5 ? "word" : "drawing"));
    return () => cancelAnimationFrame(frame);
  }, []);

  const quiz = type ? quizzes[type] : null;
  function switchType(next: QuizType) {
    setType(next);
    setChoice(null);
    setStatus("ready");
  }
  function checkAnswer() {
    if (!quiz || !choice) return;
    setStatus(choice === quiz.answer ? "correct" : "wrong");
  }

  return <div className={`mini-quiz-card ${type ? `mini-quiz-${type}` : "mini-quiz-loading"}`} aria-label="체험용 미니 퀴즈">
    <div className="mini-quiz-head">
      <strong>먼저 하나 풀어볼까요?</strong>
      <div className="mini-quiz-types" role="group" aria-label="미니 퀴즈 종류">
        <button type="button" aria-pressed={type === "word"} onClick={() => switchType("word")}><Type size={15} aria-hidden="true" /> 단어</button>
        <button type="button" aria-pressed={type === "drawing"} onClick={() => switchType("drawing")}><Pencil size={14} aria-hidden="true" /> 그림</button>
      </div>
    </div>
    {quiz ? <>
      <div className="mini-quiz-question">
        {type === "drawing" && <UmbrellaDoodle />}
        <p>{quiz.prompt}</p>
      </div>
      {status === "correct" ? <div className="mini-quiz-result" role="status">
        <span className="mini-quiz-success-wrap" aria-hidden="true"><span className="mini-quiz-sparks">{Array.from({ length: 8 }, (_, index) => <i key={index} />)}</span><span className="mini-quiz-success-icon"><Check size={21} strokeWidth={2.7} /></span></span>
        <strong>맞혔다! 친구에게도 내볼까요?</strong>
        <p>이런 퀴즈를 친구에게 보내보세요.</p>
        <Link href="/create">내 문제 만들기 <ArrowRight size={16} aria-hidden="true" /></Link>
      </div> : <>
        <div className="mini-quiz-choices" role="group" aria-label="정답 선택">
          {quiz.choices.map(option => <button key={option} type="button" aria-pressed={choice === option} onClick={() => { setChoice(option); setStatus("ready"); }}>{option}</button>)}
        </div>
        <div className="mini-quiz-bottom">
          <span className={status === "wrong" ? "mini-quiz-feedback" : "mini-quiz-help"} role={status === "wrong" ? "status" : undefined}>{status === "wrong" ? "아쉽네요! 다른 답을 골라보세요." : "가볍게 골라보세요"}</span>
          <button type="button" className="mini-quiz-check" disabled={!choice} onClick={checkAnswer}>정답 확인</button>
        </div>
      </>}
    </> : <div className="mini-quiz-placeholder" aria-hidden="true" />}
  </div>;
}
