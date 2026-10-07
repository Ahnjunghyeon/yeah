import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Bookmark, ListChecks, Sparkles, UserRound } from "lucide-react";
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
  const name = displayName(user.user_metadata);
  const providers = user.app_metadata?.providers as string[] | undefined;
  const provider = providers?.some(value => value.includes("kakao")) ? "카카오" : providers?.some(value => value.includes("naver")) ? "네이버" : "소셜";

  return <div className="app-shell landing-shell" data-ui-style="clay-pistachio">
    <header className="topbar landing-topbar"><Link href="/" className="brand" aria-label="예? 홈"><span className="brand-mark"><img src="/images/yoiyoi-logo.png" alt="" /></span> 예?</Link></header>
    <main className="login-main account-main screen-content">
      <section className="clay-hero login-card account-card">
        <span className="landing-eyebrow"><Sparkles size={16} /> MY PAGE</span>
        <span className="login-mark"><UserRound size={29} /></span>
        <h1>{name}님,<br />여기가 내 공간이에요.</h1>
        <p>{provider} 계정으로 로그인했어요.{user.email && <span className="account-email">{user.email}</span>}</p>
        {params.error === "logout" && <p className="login-error" role="alert">로그아웃하지 못했어요. 다시 시도해 주세요.</p>}
        <div className="account-overview" aria-label="내 활동"><div><strong>{count.made}</strong><span>낸 문제</span></div><div><strong>{count.solved}</strong><span>맞힌 문제</span></div><div><strong>{count.kept}<small>/5</small></strong><span>킵한 문제</span></div></div>
        <div className="account-links">
          <Link href="/records" className="clay-surface account-link"><ListChecks size={20} /><span><strong>내 기록</strong><small>내가 낸 문제와 맞힌 문제를 따로 볼 수 있어요.</small></span><ArrowRight size={18} /></Link>
          <Link href="/keeps" className="clay-surface account-link"><Bookmark size={20} /><span><strong>킵 보관함</strong><small>다시 보고 싶은 문제를 최대 5개 보관해요.</small></span><ArrowRight size={18} /></Link>
        </div>
      </section>
    </main>
  </div>;
}
