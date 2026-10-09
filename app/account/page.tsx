import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Bell, Bookmark, ListChecks, Settings2, UserRound, UsersRound } from "lucide-react";
import { currentUser, displayName } from "@/lib/current-user";
import { db } from "@/lib/game";

export const dynamic = "force-dynamic";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login?next=/account");
  const [counts, params] = await Promise.all([
    db()`SELECT (SELECT COUNT(*)::int FROM questions WHERE user_id=${user.id}) AS made,
      (SELECT COUNT(*)::int FROM sessions WHERE user_id=${user.id} AND solved_at IS NOT NULL) AS solved,
      (SELECT COUNT(*)::int FROM saved_questions WHERE user_id=${user.id}) AS kept`,
    searchParams,
  ]);
  const count = counts[0];
  const name = displayName(user);

  return <div className="app-shell landing-shell" data-ui-style="clay-pistachio">
    <header className="topbar landing-topbar"><Link href="/" className="brand" aria-label="예? 홈"><span className="brand-mark"><img src="/images/yoiyoi-logo.png" alt="" /></span> 예?</Link></header>
    <main className="login-main account-main screen-content">
      <section className="clay-hero login-card account-card">
        <div className="login-heading account-heading"><span className="login-mark"><UserRound size={29} aria-hidden="true" /></span><h1>{name}님,<br /><em>내 공간에서 퀴즈를 모아봐요.</em></h1></div>
        {user.email && <p className="account-email">{user.email}</p>}
        {params.error === "logout" && <p className="login-error" role="alert">로그아웃하지 못했어요. 다시 시도해 주세요.</p>}
        <div className="account-overview" aria-label="내 활동"><div><strong>{count.made}</strong><span>낸 문제</span></div><div><strong>{count.solved}</strong><span>맞힌 문제</span></div><div><strong>{count.kept}<small>/5</small></strong><span>킵한 문제</span></div></div>
        <div className="account-links">
          <Link href="/records" className="clay-surface account-link"><ListChecks size={20} /><span><strong>내 기록</strong><small>내가 낸 문제와 맞힌 문제를 따로 볼 수 있어요.</small></span><ArrowRight size={18} /></Link>
          <Link href="/keeps" className="clay-surface account-link"><Bookmark size={20} /><span><strong>킵 보관함</strong><small>다시 보고 싶은 문제를 최대 5개 보관해요.</small></span><ArrowRight size={18} /></Link>
          <Link href="/friends" className="clay-surface account-link"><UsersRound size={20} /><span><strong>내 친구</strong><small>이름과 친구 ID로 연결해 문제를 보내 보세요.</small></span><ArrowRight size={18} /></Link>
          <Link href="/notifications" className="clay-surface account-link"><Bell size={20} /><span><strong>알림</strong><small>친구가 보낸 문제와 정답 소식을 확인해요.</small></span><ArrowRight size={18} /></Link>
          <Link href="/settings" className="clay-surface account-link"><Settings2 size={20} /><span><strong>설정</strong><small>알림 숫자와 화면 움직임을 조절해요.</small></span><ArrowRight size={18} /></Link>
        </div>
      </section>
    </main>
  </div>;
}
