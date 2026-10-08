import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Bookmark } from "lucide-react";
import { KeepButton } from "@/components/keep-button";
import { currentUser } from "@/lib/current-user";
import { db } from "@/lib/game";

export const dynamic = "force-dynamic";

type Kept = { id: string; type: "word" | "drawing"; topic: string; creator: string; created_at: string };

export default async function KeepsPage() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/keeps");
  const saved = await db()`SELECT q.id,q.type,q.topic,q.creator,k.created_at::text FROM saved_questions k
    JOIN questions q ON q.id=k.question_id WHERE k.user_id=${user.id} ORDER BY k.created_at DESC LIMIT 5`;
  return <div className="app-shell landing-shell">
    <header className="topbar landing-topbar"><Link href="/" className="brand"><span className="brand-mark"><img src="/images/yoiyoi-logo.png" alt="" /></span> 예?</Link></header>
    <main className="account-content screen-content">
      <Link href="/account" className="account-back"><ArrowLeft size={17} aria-hidden="true" /> 마이페이지로</Link>
      <h1>다시 보고 싶은 문제,<br /><span className="title-accent">여기에 킵.</span></h1>
      <p className="account-intro">문제 화면의 ‘이 문제 킵하기’로 보관해요. {saved.length}/5개 사용 중이에요.</p>
      <section className="clay-surface collection-panel"><div className="collection-title"><Bookmark size={20} /><h2>킵 보관함</h2><span>{saved.length}/5</span></div>
        {saved.length ? <ul className="collection-list">{(saved as unknown as Kept[]).map(item => <li key={item.id} className="saved-row"><Link href={`/p/${item.id}`}><span className="collection-kind">{item.type === "word" ? "단어" : "그림"}</span><strong>{item.topic || `${item.type === "word" ? "단어" : "그림"} 문제`}</strong><small>{item.creator ? `${item.creator}님의 문제` : "저장한 문제"}</small></Link><KeepButton id={item.id} refreshOnChange /></li>)}</ul> : <p className="collection-empty">아직 킵한 문제가 없어요. 마음에 드는 문제를 킵해 보세요.</p>}
      </section>
    </main>
  </div>;
}
