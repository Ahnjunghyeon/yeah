"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BarChart3, Check, Copy } from "lucide-react";
import { DeleteQuestionButton } from "@/components/delete-question-button";

type Solver = { rank: number; nickname: string; attempts: number; profileImage: string | null };
type Stats = {
  type: "word" | "drawing";
  answer: string;
  players: number;
  solved: number;
  wrongAnswers: { value: string; count: number }[];
  solvers: Solver[];
  hasMore: boolean;
  canDelete: boolean;
};

export default function Manage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const token = location.hash.slice(1);
      const response = await fetch(`/api/questions/${id}/manage`, { headers: token ? { "x-manage-token": token } : {} });
      const data = await response.json() as Stats & { error?: string };
      if (!response.ok) throw new Error(data.error || "결과를 불러올 수 없어요.");
      if (!cancelled) setStats(data);
    }
    void load()
      .catch(cause => { if (!cancelled) setError(cause instanceof Error ? cause.message : "결과를 불러올 수 없어요."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id]);

  async function loadMore() {
    if (!stats?.hasMore || loadingMore) return;
    setLoadingMore(true); setError("");
    try {
      const token = location.hash.slice(1);
      const response = await fetch(`/api/questions/${id}/manage?offset=${stats.solvers.length}`, { headers: token ? { "x-manage-token": token } : {} });
      const data = await response.json() as Stats & { error?: string };
      if (!response.ok) throw new Error(data.error || "정답자 목록을 불러올 수 없어요.");
      setStats(current => current ? { ...current, solvers: [...current.solvers, ...data.solvers], hasMore: data.hasMore } : current);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "정답자 목록을 불러올 수 없어요."); }
    finally { setLoadingMore(false); }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${location.origin}/p/${id}`);
      setCopied(true); setTimeout(() => setCopied(false), 2200);
    } catch { setError("링크를 복사할 수 없어요."); }
  }

  return <div className="app-shell">
    <header className="topbar"><Link href="/" className="brand"><span className="brand-mark"><img src="/images/yoiyoi-logo.png" alt="" /></span> 예?</Link><span className="topbar-tag">출제자 전용 결과</span></header>
    <main className="main-wrap play-wrap">
      {stats?.canDelete && <div className="owner-delete"><DeleteQuestionButton id={id} redirectTo="/account" compact /></div>}
      <div className="hero"><h1>아니, 이걸 맞힌<br /><span className="title-accent">사람이 있다고요?</span></h1><p>친구들의 도전 결과를 확인해 보세요.</p></div>
      {loading ? <section className="clay-card state-card">결과를 불러오는 중...</section> : !stats ?
        <section className="clay-card state-card"><h2>결과를 볼 수 없어요</h2><p>{error}</p><Link className="primary-button" href="/create">새 문제 만들기 <ArrowRight size={18} /></Link></section> : <>
          <section className="clay-card stats-card">
            <div className="card-heading"><span className="heading-icon"><BarChart3 size={24} strokeWidth={2.4} /></span><div><div className="step-label">{stats.type === "word" ? "단어 맞히기" : "그림 맞히기"} · 출제자 결과</div><h2>정답: {stats.answer}</h2></div></div>
            <div className="stat-grid"><div><strong>{stats.players}</strong><span>도전한 친구</span></div><div><strong>{stats.solved}</strong><span>맞힌 친구</span></div><div><strong>{stats.players ? Math.round(stats.solved / stats.players * 100) : 0}%</strong><span>정답률</span></div></div>
            <button className="primary-button" onClick={copy}>{copied ? <Check size={17} /> : <Copy size={17} />}{copied ? "복사됐어요" : "플레이 링크 복사"}</button>
          </section>
          <section className="clay-card solvers-card">
            <div className="step-label">정답을 맞힌 친구</div>
            <h2>누가 맞혔을까요?</h2>
            {stats.solvers.length ? <ol>{stats.solvers.map(solver => <li key={solver.rank}><span className="solver-rank">{solver.rank}등</span>{solver.profileImage && <img className="solver-avatar" src={solver.profileImage} alt="" referrerPolicy="no-referrer" />}<strong>{solver.nickname}</strong><span className="solver-attempts">시도: {solver.attempts}번</span></li>)}</ol> : <p>아직 정답자가 없어요. 친구에게 링크를 보내보세요!</p>}
            {stats.hasMore && <button className="solver-more" type="button" onClick={loadMore} disabled={loadingMore}>{loadingMore ? "불러오는 중..." : "정답자 더 보기"}</button>}
            <small>시도가 적은 순서 · 같으면 먼저 맞힌 순서예요. 별명은 중복될 수 있어요.</small>
          </section>
          <section className="clay-card wrong-card"><div className="step-label">친구들의 오답</div><h2>이런 답도 나왔어요</h2>{stats.wrongAnswers.length ? <ol>{stats.wrongAnswers.map((item, index) => <li key={index}><span>{item.value}</span><small>{item.count}번</small></li>)}</ol> : <p>아직 오답이 없어요. 친구에게 링크를 보내보세요!</p>}</section>
          {error && <p role="alert" className="error-message">{error}</p>}
          <Link className="quiet-button bottom-new" href="/create">새 문제 만들기 <ArrowRight size={16} /></Link>
        </>}
    </main>
  </div>;
}
