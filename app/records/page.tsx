import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Pencil } from "lucide-react";
import { currentUser } from "@/lib/current-user";
import { db } from "@/lib/game";
import { DeleteQuestionButton } from "@/components/delete-question-button";
import { SendToFriend } from "@/components/send-to-friend";

export const dynamic = "force-dynamic";

type Made = { id: string; type: "word" | "drawing"; topic: string; answer: string; created_at: string };
type Played = { id: string; type: "word" | "drawing"; topic: string; answer: string; solved_at: string; attempts: number };
const date = (value: string) => new Date(Number(value)).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });

export default async function RecordsPage() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/records");
  const [made, played] = await Promise.all([
    db()`SELECT id,type,topic,answer,created_at::text FROM questions WHERE user_id=${user.id} ORDER BY created_at DESC LIMIT 50`,
    db()`SELECT q.id,q.type,q.topic,q.answer,s.solved_at::text,
      (SELECT COUNT(*)::int FROM guesses g WHERE g.session_id=s.id AND g.question_id=s.question_id) AS attempts
      FROM sessions s JOIN questions q ON q.id=s.question_id WHERE s.user_id=${user.id} AND s.solved_at IS NOT NULL
      ORDER BY s.solved_at DESC LIMIT 50`,
  ]);
  return <div className="app-shell landing-shell">
    <header className="topbar landing-topbar"><Link href="/" className="brand"><span className="brand-mark"><img src="/images/yoiyoi-logo.png" alt="" /></span> 예?</Link></header>
    <main className="account-content screen-content">
      <Link href="/account" className="account-back"><ArrowLeft size={17} aria-hidden="true" /> 마이페이지로</Link>
      <h1>내 기록,<br /><span className="title-accent">이렇게 쌓였어요.</span></h1>
      <p className="account-intro">로그인한 상태에서 만든 문제와 맞힌 문제를 보여드려요. 최근 50개까지 확인할 수 있어요.</p>
      <section className="clay-surface collection-panel"><div className="collection-title"><Pencil size={20} /><h2>내가 낸 문제</h2><span>{made.length}개</span></div>
        {made.length ? <ul className="collection-list">{(made as unknown as Made[]).map(item => <li key={item.id} className="made-row"><Link className="made-title" href={`/manage/${item.id}`}><span className="collection-kind">{item.type === "word" ? "단어" : "그림"}</span><strong>{item.topic || item.answer}</strong><small>{date(item.created_at)}</small></Link><DeleteQuestionButton id={item.id} compact /><div className="record-actions"><Link className="collection-result" href={`/manage/${item.id}`}>결과 보기 <ArrowRight size={15} /></Link><Link className="collection-play" href={`/p/${item.id}`}>문제 보기</Link><SendToFriend questionId={item.id} /></div></li>)}</ul> : <p className="collection-empty">아직 낸 문제가 없어요. <Link href="/create">첫 문제 만들기</Link></p>}
      </section>
      <section className="clay-surface collection-panel"><div className="collection-title"><Check size={20} /><h2>내가 맞힌 문제</h2><span>{played.length}개</span></div>
        {played.length ? <ul className="collection-list">{(played as unknown as Played[]).map((item, index) => <li key={`${item.id}-${index}`}><Link href={`/p/${item.id}`}><span className="collection-kind">{item.type === "word" ? "단어" : "그림"}</span><strong>{item.topic || item.answer}</strong><small>{item.attempts}번 만에 정답 · {date(item.solved_at)}</small><ArrowRight size={17} /></Link></li>)}</ul> : <p className="collection-empty">아직 맞힌 문제가 없어요. 친구의 문제 링크를 열어보세요.</p>}
      </section>
    </main>
  </div>;
}
