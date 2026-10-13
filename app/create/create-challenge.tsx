"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bookmark, Check, Copy, ExternalLink, RotateCcw, Send, Share2 } from "lucide-react";
import { GameIcon } from "@/components/game-icon";
import { PhotoGlassSegmented } from "@/components/photo-glass-segmented";
import { DrawingBoard } from "@/components/drawing-board";
import { SendToFriend } from "@/components/send-to-friend";
import type { GameType, Stroke } from "@/lib/game";

type Created = { id: string; playUrl: string; manageUrl: string };
type ModelContext = { registerTool: (tool: { name: string; title: string; description: string; inputSchema: object; annotations: { readOnlyHint: boolean }; execute: (input: unknown) => Promise<unknown> }, options: { signal: AbortSignal }) => void | Promise<void> };

async function readCreatedResponse(response: Response): Promise<Created & { error?: string }> {
  const data: unknown = await response.json().catch(() => null);
  if (!data || typeof data !== "object") throw new Error("서버 응답을 확인할 수 없어요. 잠시 후 다시 시도해 주세요.");
  const result = data as Created & { error?: string };
  if (!response.ok) throw new Error(result.error || "문제를 만들 수 없어요.");
  if (!result.id || !result.playUrl || !result.manageUrl) throw new Error("문제 링크를 받지 못했어요. 페이지를 새로고침하기 전에 잠시 후 결과를 확인해 주세요.");
  return result;
}

export default function CreateChallenge({ initialType, defaultCreator }: { initialType: GameType; defaultCreator: string }) {
  const [type, setType] = useState<GameType>(initialType);
  const [answer, setAnswer] = useState("");
  const [topic, setTopic] = useState("");
  const [hint, setHint] = useState("");
  const [creator, setCreator] = useState(defaultCreator);
  const [message, setMessage] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [drawing, setDrawing] = useState<Stroke[]>([]);
  const [drawingAspect, setDrawingAspect] = useState(500 / 340);
  const [created, setCreated] = useState<Created | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<"play" | "manage" | null>(null);
  const [exampleOpen, setExampleOpen] = useState(false);
  const copiedTimer = useRef<number | null>(null);

  useEffect(() => () => { if (copiedTimer.current) window.clearTimeout(copiedTimer.current); }, []);

  useEffect(() => {
    const context = (document as Document & { modelContext?: ModelContext }).modelContext;
    if (!context?.registerTool) return;
    const lifecycle = new AbortController();
    try {
      void Promise.resolve(context.registerTool({
        name: "create_word_challenge", title: "단어 문제 만들기", description: "주제와 단어 맞히기 문제를 생성하고 친구에게 보낼 링크와 출제자 관리 링크를 반환합니다.",
        inputSchema: { type: "object", properties: { topic: { type: "string", minLength: 1, maxLength: 60 }, answer: { type: "string", minLength: 1, maxLength: 40 }, hint: { type: "string", minLength: 1, maxLength: 100 }, creator: { type: "string", maxLength: 24 }, message: { type: "string", maxLength: 160 }, anonymous: { type: "boolean" } }, required: ["topic", "answer", "hint"], additionalProperties: false },
        annotations: { readOnlyHint: false },
        async execute(input) {
          if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("문제 내용을 확인해 주세요.");
          const fields = input as Record<string, unknown>;
          if (typeof fields.topic !== "string" || !fields.topic.trim() || fields.topic.length > 60 || typeof fields.answer !== "string" || !fields.answer.trim() || fields.answer.length > 40 || typeof fields.hint !== "string" || !fields.hint.trim() || fields.hint.length > 100 || ["creator", "message"].some(key => fields[key] !== undefined && typeof fields[key] !== "string") || (fields.anonymous !== undefined && typeof fields.anonymous !== "boolean")) throw new Error("입력 형식을 확인해 주세요.");
          const response = await fetch("/api/questions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "word", ...fields }) });
          const data = await readCreatedResponse(response);
          if (!response.ok) throw new Error(data.error || "문제를 만들 수 없어요.");
          setType("word"); setTopic(fields.topic as string); setCreated(data); setError(""); window.scrollTo({ top: 0, behavior: "smooth" });
          return { playUrl: data.playUrl, manageUrl: data.manageUrl };
        },
      }, { signal: lifecycle.signal })).catch(() => {});
    } catch { /* unsupported browser context */ }
    return () => lifecycle.abort();
  }, []);

  async function copy(value: string, kind: "play" | "manage") {
    try { await navigator.clipboard.writeText(value); setError(""); setCopied(kind); if (copiedTimer.current) window.clearTimeout(copiedTimer.current); copiedTimer.current = window.setTimeout(() => setCopied(null), 2200); }
    catch { setError(kind === "manage" ? "자동 복사가 안 돼요. 관리 링크를 선택해 직접 복사해 주세요." : "자동 복사가 안 돼요. 직접 보기를 열고 주소창의 플레이 링크를 복사해 주세요."); }
  }

  async function share() {
    if (!created) return;
    if (navigator.share) {
      try { await navigator.share({ title: "예? 친구에게 온 문제", text: "이 문제, 맞힐 수 있겠어?", url: created.playUrl }); return; }
      catch (cause) { if (cause instanceof DOMException && cause.name === "AbortError") return; }
    }
    await copy(created.playUrl, "play");
  }

  async function create(event: React.FormEvent) {
    event.preventDefault(); setError("");
    if (!answer.trim()) return setError("정답을 입력해 주세요.");
    if (type === "word" && !topic.trim()) return setError("친구가 볼 주제를 입력해 주세요.");
    if (!hint.trim()) return setError("첫 번째 힌트를 입력해 주세요.");
    if (type === "drawing" && drawing.length === 0) return setError("그림을 그려 주세요.");
    setPending(true);
    try {
      const response = await fetch("/api/questions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type, topic, answer, hint, creator, message, anonymous, drawing, drawingAspect }) });
      const data = await readCreatedResponse(response);
      if (!response.ok) throw new Error(data.error || "문제를 만들지 못했어요.");
      setCreated(data); window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "잠시 후 다시 시도해 주세요."); }
    finally { setPending(false); }
  }

  function reset() { setCreated(null); setCopied(null); setTopic(""); setAnswer(""); setHint(""); setMessage(""); setDrawing([]); setDrawingAspect(500 / 340); setExampleOpen(false); setError(""); }

  return <div className="app-shell create-shell">
    <header className="topbar"><Link href="/" className="brand" aria-label="예? 홈"><span className="brand-mark"><img src="/images/yoiyoi-logo.png" alt="" /></span> 예?</Link><span className="topbar-tag">이걸 맞히면 좀 인정.</span></header>
    <main className="main-wrap create-main">
      {created ? <>
        <div className="hero"><h1>자, 이제 친구한테<br /><span className="title-accent">보여주세요. 후후.</span></h1><p>링크만 보내면 바로 풀 수 있어요. 로그인은 필요 없어요.</p></div>
        <section className="clay-card ready-card"><div className="success-orb"><Check size={32} /></div><div className="step-label">문제 생성 완료</div><h2>{type === "word" ? "단어 맞히기" : "그림 맞히기"}가 기다리고 있어요</h2><p>플레이 링크를 친구에게 공유하세요.</p>
          <div className="ready-action-grid"><button type="button" className="primary-button ready-share-button" onClick={share}>{copied === "play" ? <Check size={18} /> : <Share2 size={18} />}{copied === "play" ? "링크 복사됨" : "공유하기"}</button>{defaultCreator ? <SendToFriend questionId={created.id} /> : <button type="button" className="ready-friend-button" onClick={() => setError("친구에게 바로 보내려면 로그인한 뒤 새 문제를 만들어 주세요.")}><Send size={18} /> 친구에게 보내기</button>}</div>
          <div className="ready-secondary-actions"><button type="button" onClick={() => void copy(created.playUrl, "play")}><Copy size={16} /> 플레이 링크 복사</button><Link href={`/p/${created.id}`}>직접 보기 <ArrowRight size={17} /></Link><button type="button" onClick={reset}><RotateCcw size={16} /> 새 문제 만들기</button></div>
        </section>
        {!defaultCreator && <section className="clay-card manage-callout owner-link-callout"><span className="callout-icon"><Bookmark size={22} strokeWidth={2.4} /></span><div><h3>결과를 다시 보려면 관리 링크를 보관해 주세요</h3><p>이 링크가 있어야 친구들의 결과를 확인할 수 있어요. 링크를 잃어버리면 복구할 수 없어요. 친구에게는 위의 플레이 링크만 보내 주세요.</p><label className="owner-link-label" htmlFor="owner-manage-link">출제자 전용 관리 링크</label><input id="owner-manage-link" className="owner-manage-url" readOnly value={created.manageUrl} onFocus={event => event.currentTarget.select()} /><div className="manage-link-actions"><button type="button" onClick={() => void copy(created.manageUrl, "manage")}>{copied === "manage" ? <Check size={16} /> : <Copy size={16} />}{copied === "manage" ? "복사됨" : "관리 링크 복사"}</button><a href={created.manageUrl}><ExternalLink size={16} /> 결과 바로 보기</a></div></div></section>}
        <section className="clay-card manage-callout account-save-callout"><span className="callout-icon"><Bookmark size={22} strokeWidth={2.4} /></span><div><h3>{defaultCreator ? "내 기록에 저장됐어요" : "내 문제를 모아두고 싶다면?"}</h3><p>{defaultCreator ? "로그인한 계정의 내 기록에서 문제와 친구들의 결과를 볼 수 있어요." : "로그인하고 만들면 다음 문제부터 내 기록에 저장돼요. 방금 만든 문제는 로그인 후에도 자동 저장되지 않아요."}</p>{defaultCreator ? <Link className="account-save-link" href="/records">내 기록 보기 <ArrowRight size={16} /></Link> : <Link className="account-save-link" href="/login?next=/create">로그인하고 시작하기 <ArrowRight size={16} /></Link>}</div></section>
        {error && <p role="alert" className="error-message">{error}</p>}
      </> : <>
        <div className="hero"><h1>내 문제,<br /><span className="title-accent">맞힐 수 있겠어?</span></h1></div>
        <div className="steps"><div><span>01</span>문제 만들기</div><i /><div><span>02</span>링크 보내기</div><i /><div><span>03</span>친구가 맞히기</div></div>
        <form id="challenge-editor" role="tabpanel" aria-labelledby={`game-tab-${type === "drawing" ? 1 : 0}`} onSubmit={create} className={`clay-card form-card ${type === "drawing" ? "drawing-mode" : "word-mode"}`}>
          <div className="card-heading"><span className="heading-icon game-heading-icon"><GameIcon name={type} size={52} /></span><div><div className="step-label">STEP 01 · {type === "word" ? "단어 맞히기" : "그림 맞히기"}</div><h2>{type === "word" ? "어떤 단어를 맞힐까요?" : "친구에게 그림으로 힌트를 주세요"}</h2></div></div>
          {type === "word" && <div className="example-option"><button type="button" className="example-toggle" aria-expanded={exampleOpen} onClick={() => setExampleOpen(open => !open)}>예시로 채워보기</button>{exampleOpen && <div className="example-choices"><span>예시를 선택하면 주제·정답·힌트가 채워져요.</span><button type="button" onClick={() => { setTopic("내가 좋아하는 간식"); setAnswer("솜사탕"); setHint("달콤하고 폭신해요"); setExampleOpen(false); }}>솜사탕 예시 선택</button></div>}</div>}
          {type === "drawing" && <div className="form-section"><label className="field-label">그림 <span className="required">필수</span></label><p className="field-help">전체 화면에서 그려 주세요. 친구에게는 그림만 보여요.</p><DrawingBoard strokes={drawing} onChange={setDrawing} aspect={drawingAspect} onAspectChange={setDrawingAspect} /></div>}
          <div className="form-section"><label htmlFor="topic" className="field-label">주제 <span className={type === "word" ? "required" : "optional"}>{type === "word" ? "필수" : "선택"}</span></label><input id="topic" className="clay-input" maxLength={60} value={topic} onChange={e => setTopic(e.target.value)} placeholder="친구에게 보여줄 주제를 적어 주세요" required={type === "word"} /><p className="field-help">친구가 문제를 열면 가장 먼저 볼 수 있어요. 정답은 적지 마세요.</p></div>
          <div className="form-section"><label htmlFor="answer" className="field-label">정답 <span className="required">필수</span></label><input id="answer" className="clay-input" maxLength={40} value={answer} onChange={e => setAnswer(e.target.value)} placeholder="맞힐 단어를 적어 주세요" required /><p className="field-help">띄어쓰기, 대소문자와 문장부호는 무시하고 채점해요.</p></div>
          <div className="form-section"><label htmlFor="hint" className="field-label">첫 번째 힌트 <span className="required">필수</span></label><input id="hint" className="clay-input" maxLength={100} value={hint} onChange={e => setHint(e.target.value)} placeholder="친구에게 줄 단서를 적어 주세요" required /><p className="field-help">친구가 원할 때 볼 수 있어요.</p></div>
          <div className="hint-guide-cards" aria-label="자동으로 제공되는 힌트"><div className="hint-guide-card"><strong>두 번째 · 글자 수</strong><span>한 번 틀리면 공개</span></div><div className="hint-guide-card"><strong>세 번째 · 앞 30% 초성</strong><span>두 번 틀리면 공개</span></div></div>
          <div className="optional-fields"><div className="optional-fields-title">보내는 사람 · 전할 말 추가하기 <span>선택</span></div><div className="two-fields"><div className="form-section"><label htmlFor="creator" className="field-label">보내는 사람</label><input id="creator" className="clay-input" maxLength={24} value={creator} onChange={e => setCreator(e.target.value)} placeholder="별명을 적어 주세요" /></div><div className="form-section"><label htmlFor="message" className="field-label">맞힌 뒤 전할 말</label><input id="message" className="clay-input" maxLength={160} value={message} onChange={e => setMessage(e.target.value)} placeholder="친구에게 전할 말을 적어 주세요" /></div></div><label className="check-row"><input type="checkbox" checked={anonymous} onChange={e => setAnonymous(e.target.checked)} /><span>보내는 사람 이름 숨기기</span></label></div>
          {!defaultCreator && <p className="anonymous-create-note">로그인 없이 만든 문제는 계정 기록에 자동 저장되지 않아요. 생성 후 표시되는 관리 링크로 결과를 확인할 수 있어요.</p>}
          {error && <p role="alert" className="error-message">{error}</p>}
          <button disabled={pending} type="submit" className="primary-button create-button">{pending ? "만드는 중..." : "좋아요, 한번 내볼게요"}<ArrowRight size={18} /></button>
        </form>
        <div className="footnote">로그인 없이 만들고 풀 수 있어요 · 링크를 가진 사람은 누구나 플레이할 수 있어요</div>
      </>}
    </main>
    {!created && <nav className="bottom-control" aria-label="게임 종류"><PhotoGlassSegmented value={type} onChange={value => { setType(value); setError(""); }} /></nav>}
  </div>;
}
