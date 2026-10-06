"use client";

import { use, useEffect, useState } from "react";
import { ArrowRight, Check, Copy, Sparkles } from "lucide-react";

type Stats = { type: "word" | "drawing"; answer: string; players: number; solved: number; wrongAnswers: { value: string; count: number }[] };

export default function Manage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [token, setToken] = useState("");
  useEffect(() => {
    const hash = location.hash.slice(1);
    if (!hash) { setError("관리 링크에 접근 키가 없어요."); setLoading(false); return; }
    setToken(hash);
  }, []);
  useEffect(() => { if (!token) return; fetch(`/api/questions/${id}/manage`, { headers: { "x-manage-token": token } }).then(async r => { const d = await r.json() as Stats & { error?: string }; if (!r.ok) throw new Error(d.error); setStats(d); }).catch(e => setError(e.message || "결과를 불러올 수 없어요.")).finally(() => setLoading(false)); }, [id, token]);
  async function copy() { try { await navigator.clipboard.writeText(`${location.origin}/p/${id}`); setCopied(true); setTimeout(() => setCopied(false), 2200); } catch { setError("링크를 복사할 수 없어요."); } }
  return <div className="app-shell"><header className="topbar"><a href="/" className="brand"><span className="brand-mark"><img src="/images/yoiyoi-logo.png" alt="" /></span> 예?</a><span className="topbar-tag">출제자 전용 결과</span></header><main className="main-wrap play-wrap"><div className="hero-kicker"><Sparkles size={15} /> YOUR CHALLENGE</div><div className="hero"><h1>아니, 이걸 맞힌<br /><span className="title-accent">사람이 있다고요?</span></h1><p>친구들의 도전 결과를 확인해 보세요.</p></div>
    {loading ? <section className="clay-card state-card">결과를 불러오는 중...</section> : !stats ? <section className="clay-card state-card"><h2>결과를 볼 수 없어요</h2><p>{error}</p><a className="primary-button" href="/">새 문제 만들기 <ArrowRight size={18} /></a></section> : <>
      <section className="clay-card stats-card"><div className="card-heading"><span className="heading-icon">↗</span><div><div className="step-label">{stats.type === "word" ? "단어 맞히기" : "그림 맞히기"} · 출제자 결과</div><h2>정답: {stats.answer}</h2></div></div><div className="stat-grid"><div><strong>{stats.players}</strong><span>도전한 친구</span></div><div><strong>{stats.solved}</strong><span>맞힌 친구</span></div><div><strong>{stats.players ? Math.round(stats.solved / stats.players * 100) : 0}%</strong><span>정답률</span></div></div><button className="primary-button" onClick={copy}>{copied ? <Check size={17} /> : <Copy size={17} />}{copied ? "복사됐어요" : "플레이 링크 복사"}</button></section>
      <section className="clay-card wrong-card"><div className="step-label">친구들의 오답</div><h2>이런 답도 나왔어요</h2>{stats.wrongAnswers.length ? <ol>{stats.wrongAnswers.map((item, index) => <li key={index}><span>{item.value}</span><small>{item.count}번</small></li>)}</ol> : <p>아직 오답이 없어요. 친구에게 링크를 보내보세요!</p>}</section><a className="quiet-button bottom-new" href="/">새 문제 만들기 <ArrowRight size={16} /></a>
    </>}
  </main></div>;
}
