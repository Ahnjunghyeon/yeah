"use client";

import { use, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Lightbulb, Pencil, Share2, Type } from "lucide-react";
import { StrokeArt } from "@/components/drawing-board";
import { KeepButton } from "@/components/keep-button";
import { DeleteQuestionButton } from "@/components/delete-question-button";
import type { Stroke } from "@/lib/game";
import { readApiResponse } from "@/lib/read-api-response";

type Question = { id: string; type: "word" | "drawing"; topic: string; hint: string; drawing: Stroke[] | null; drawingAspect: number; creator: string; myNickname: string | null; canDelete: boolean };
type Leader = { rank: number; nickname: string; attempts: number; you: boolean; profileImage: string | null };
type Result = { solved: boolean; exhausted: boolean; attempts: number; remaining: number; answer?: string; message?: string; creator?: string; nickname?: string; hint2?: string; hint3?: string; leaders?: Leader[] };
const initialResult: Result = { solved: false, exhausted: false, attempts: 0, remaining: 5 };

export default function Play({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [question, setQuestion] = useState<Question | null>(null);
  const [result, setResult] = useState<Result>(initialResult);
  const [guess, setGuess] = useState("");
  const [showHint1, setShowHint1] = useState(false);
  const [nickname, setNickname] = useState("");
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [pending, setPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [sessionId, setSessionId] = useState("");
  const copiedTimer = useRef<number | null>(null);

  useEffect(() => () => { if (copiedTimer.current) window.clearTimeout(copiedTimer.current); }, []);

  useEffect(() => {
    const controller = new AbortController();
    const key = `deonjye:session:${id}`;
    let sid = localStorage.getItem(key);
    if (!sid) { sid = crypto.randomUUID(); localStorage.setItem(key, sid); }
    const initialNickname = localStorage.getItem("yoiyoi:nickname") || "";
    Promise.all([
      fetch(`/api/questions/${id}`, { signal: controller.signal }).then(async r => ({ ok: r.ok, data: await r.json() as Question & { error?: string } })),
      fetch(`/api/questions/${id}/result?session=${sid}`, { signal: controller.signal }).then(r => r.json() as Promise<Result>),
    ]).then(([q, res]) => {
      if (controller.signal.aborted) return;
      if (!q.ok) throw new Error(q.data.error || "문제를 찾을 수 없어요.");
      setSessionId(sid); setQuestion(q.data); setResult(res);
      setNickname(q.data.myNickname || res.nickname || initialNickname);
    }).catch(e => { if (!controller.signal.aborted) setError(e.message || "문제를 불러오지 못했어요."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [id]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!guess.trim() || !nickname.trim() || pending || !sessionId || result.solved || result.exhausted) return;
    setPending(true); setError(""); setFeedback("");
    const previousAttempts = result.attempts;
    try {
      const response = await fetch(`/api/questions/${id}/guess`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ guess, sessionId, nickname: nickname.trim() }),
      });
      const data = await readApiResponse<Result & { correct: boolean }>(response);
      localStorage.setItem("yoiyoi:nickname", data.nickname || nickname.trim());
      if (data.nickname) setNickname(data.nickname);
      setResult({ ...data, solved: data.correct });
      if (!data.correct) {
        setFeedback(`아뇨아뇨아뇨아뇨. ${data.remaining}번 더 해볼 수 있어요.`);
        setGuess("");
      }
    } catch (cause) {
      // A response can fail after the server has saved the guess. Reconcile before offering another attempt.
      try {
        const response = await fetch(`/api/questions/${id}/result?session=${encodeURIComponent(sessionId)}`, { cache: "no-store" });
        const latest = await readApiResponse<Result>(response);
        if (latest.attempts > previousAttempts || latest.solved || latest.exhausted) {
          setResult(latest);
          if (!latest.solved && !latest.exhausted) {
            setFeedback(`아뇨아뇨아뇨아뇨. ${latest.remaining}번 더 해볼 수 있어요.`);
            setGuess("");
          }
          return;
        }
      } catch { /* Keep the original server error below. */ }
      setError(cause instanceof Error && cause.name === "Error" ? cause.message : "연결을 확인할 수 없어요. 잠시 후 다시 시도해 주세요.");
    }
    finally { setPending(false); }
  }

  async function share() {
    const url = `${location.origin}/p/${id}`;
    if (navigator.share) {
      try { await navigator.share({ title: "예? 친구에게 온 문제", text: "이 문제, 맞힐 수 있겠어?", url }); return; }
      catch (cause) { if (cause instanceof DOMException && cause.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(url); setCopied(true); if (copiedTimer.current) window.clearTimeout(copiedTimer.current); copiedTimer.current = window.setTimeout(() => setCopied(false), 2200); }
    catch { setError("링크를 복사할 수 없어요."); }
  }

  return <div className="app-shell">
    <header className="topbar"><Link href="/" className="brand"><span className="brand-mark"><img src="/images/yoiyoi-logo.png" alt="" /></span> 예?</Link><span className="topbar-tag">이걸 맞히면 좀 인정.</span></header>
    <main className="main-wrap play-wrap">
      {question?.canDelete && !loading && <div className="owner-delete"><DeleteQuestionButton id={id} redirectTo="/account" compact /></div>}
      {loading ? <section className="clay-card state-card" role="status" aria-live="polite"><span className="loading-challenge" aria-hidden="true"><i /><i /><i /></span><p>문제를 열고 있어요...</p></section> : !question ? <section className="clay-card state-card"><h1>문제를 찾을 수 없어요</h1><p>{error}</p><Link href="/create" className="primary-button">내 문제 만들기 <ArrowRight size={18} /></Link></section> : result.solved || result.exhausted ? <>
        <div className={`play-result-heading${result.solved ? " is-solved" : ""}`}>
          <div className="hero"><h1>{result.solved ? "잠깐, 진짜" : "아뇨아뇨아뇨아뇨."}{result.solved && <br />}{result.solved && <span className="title-accent">맞혔다고요?</span>}</h1>{!result.solved && <p>다섯 번의 도전이 끝났어요. 정답을 확인해 보세요.</p>}</div>
          <KeepButton id={id} />
        </div>
        <section className={`clay-card result-card ${result.solved ? "won" : "finished"}`}>
          {result.solved && <div className="celebrate-scene" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>}
          <div className="success-orb">{result.solved ? <Check size={36} strokeWidth={3} /> : <span>!</span>}</div>
          <div className="step-label">{result.solved ? "정답" : "이번 문제의 정답"}</div>
          <div className="answer-reveal">{result.answer}</div>
          {result.solved && result.message && <blockquote>“{result.message}”</blockquote>}
          {result.solved && result.creator && <p className="from-name">— {result.creator}</p>}
          {result.leaders && <div className="leaderboard"><h3>가장 적게 시도한 사람은?</h3>{result.leaders.length ? <ol>{result.leaders.map(player => <li key={player.rank} className={player.you ? "is-you" : ""}><b>{player.rank}등</b><span>{player.profileImage && <img className="solver-avatar" src={player.profileImage} alt="" referrerPolicy="no-referrer" />}{player.nickname}{player.you && <em className="leaderboard-you">나</em>}</span><strong>시도: {player.attempts}번</strong></li>)}</ol> : <p>아직 정답자가 없어요. 첫 번째가 되어보세요!</p>}<small>시도 횟수가 같으면 먼저 맞힌 순서예요. 이름은 중복될 수 있어요.</small></div>}
          <div className="form-divider" />
          <button type="button" className="primary-button" onClick={share}>{copied ? <Check size={18} /> : <Share2 size={18} />}{copied ? "링크 복사됨" : "공유하기"}</button>
          <Link href="/create" className="quiet-button">이번엔 내가 문제 만들기 <ArrowRight size={16} /></Link>
          {error && <p role="alert" className="error-message">{error}</p>}
        </section>
      </> : <>
        <div className="hero"><h1>{question.creator ? <>{question.creator}님이 낸<br /></> : <>친구가 낸<br /></>}<span className="title-accent">문제, 맞혀봐요.</span></h1><p>{question.type === "word" ? "주제를 보고 떠오르는 답을 적어보세요." : "그림을 보고 떠오르는 답을 적어보세요."}</p></div>
        <KeepButton id={id} />
        <section className="clay-card play-card">
          <div className="card-heading"><span className={`heading-icon ${question.type === "drawing" ? "drawing-icon" : "word-icon"}`}>{question.type === "word" ? <Type size={22} aria-hidden="true" /> : <Pencil size={22} aria-hidden="true" />}</span><div><div className="step-label">{question.type === "word" ? "단어 맞히기" : "그림 맞히기"}</div><h2>{question.type === "word" ? "무슨 단어일까요?" : "이 그림은 무엇일까요?"}</h2></div></div>
          {question.topic && <div className="topic-card"><span>주제</span><strong>{question.topic}</strong></div>}
          {question.type === "drawing" && question.drawing && <div className="art-frame"><StrokeArt strokes={question.drawing} aspect={question.drawingAspect || 500 / 340} className="play-art" /></div>}
          {question.type === "word" && !question.topic && <div className="word-visual"><span>?</span><small>어떤 단어일까요?</small></div>}
          <div className="attempt-meter" aria-label={`남은 기회 ${result.remaining}회, 최대 5회`}><span>남은 기회</span><div aria-hidden="true">{Array.from({ length: 5 }, (_, i) => <i key={i} className={i < result.remaining ? "available" : "used"} />)}</div><strong>{result.remaining}/5</strong></div>
          <div className="hint-area">
            {question.hint && (showHint1 ? <div className="hint-reveal"><Lightbulb size={17} /><span><b>첫 번째 힌트</b>{question.hint}</span></div> : <button type="button" className="hint-button" onClick={() => setShowHint1(true)}><Lightbulb size={17} /> 첫 번째 힌트 보기</button>)}
            {result.hint2 ? <div className="hint-reveal hint-second"><Lightbulb size={17} /><span><b>두 번째 힌트 · 글자 수</b>{result.hint2}</span></div> : <div className="hint-locked">두 번째 · 한 번 틀리면 글자 수 공개</div>}
            {result.hint3 ? <div className="hint-reveal hint-third"><Lightbulb size={17} /><span><b>세 번째 힌트 · 앞 30% 초성</b>{result.hint3}</span></div> : <div className="hint-locked">세 번째 · 두 번 틀리면 앞 30% 초성 공개</div>}
          </div>
          <form onSubmit={submit} className="guess-form"><label htmlFor="nickname" className="field-label">내 이름</label><input id="nickname" className="clay-input nickname-input" value={nickname} onChange={e => setNickname(e.target.value)} maxLength={16} placeholder="이름을 입력해 주세요" autoComplete="nickname" disabled={!!question.myNickname || result.attempts > 0 && !!result.nickname} required /><p className="field-help">정답을 맞히면 이름과 순위가 공개돼요.</p><label htmlFor="guess" className="field-label guess-label">내 답</label><div className="guess-row"><input id="guess" className="clay-input" value={guess} onChange={e => setGuess(e.target.value)} maxLength={40} placeholder="정답을 입력해 주세요" autoComplete="off" required /><button className="primary-button" disabled={pending} type="submit">{pending ? "확인 중" : "정답 제출"}<ArrowRight size={18} /></button></div></form>
          {feedback && <p role="status" className="feedback" key={result.attempts}>{feedback}</p>}
          {error && <p role="alert" className="error-message">{error}</p>}
        </section><div className="footnote">기회는 다섯 번 · 정답을 맞히거나 기회를 다 쓰면 공개돼요</div>
      </>}
    </main>
  </div>;
}
