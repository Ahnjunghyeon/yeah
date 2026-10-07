import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Bookmark, Check, LogOut, Pencil, Sparkles } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (!isSupabaseConfigured()) redirect("/login");
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");

  const metadata = user.user_metadata;
  const name = [metadata?.name, metadata?.full_name, metadata?.nickname, metadata?.user_name]
    .find((value): value is string => typeof value === "string" && value.trim().length > 0) ?? "예? 사용자";
  const providers = user.app_metadata?.providers as string[] | undefined;
  const provider = providers?.some((value) => value === "kakao" || value === "custom:kakao") ? "카카오" : providers?.includes("custom:naver") ? "네이버" : "소셜";
  const params = await searchParams;

  return <div className="app-shell landing-shell" data-ui-style="clay-pistachio">
    <header className="topbar landing-topbar"><Link href="/" className="brand" aria-label="예? 홈"><span className="brand-mark"><img src="/images/yoiyoi-logo.png" alt="" /></span> 예?</Link><nav className="landing-header-nav" aria-label="주요 메뉴"><Link href="/create">문제 만들기</Link></nav></header>
    <main className="login-main account-main screen-content">
      <section className="clay-hero login-card account-card">
        <span className="landing-eyebrow"><Sparkles size={16} aria-hidden="true" /> 내 계정</span>
        <span className="login-mark"><Check size={30} aria-hidden="true" /></span>
        <h1>{name}님,<br />반가워요!</h1>
        <p>{provider} 계정으로 로그인했어요. {user.email && <span className="account-email">{user.email}</span>}</p>
        {params.error === "logout" && <p className="login-error" role="alert">로그아웃하지 못했어요. 다시 시도해 주세요.</p>}
        <div className="account-links">
          <Link href="/create" className="clay-surface account-link"><Pencil size={20} aria-hidden="true" /><span><strong>새 문제 만들기</strong><small>친구에게 바로 링크 보내기</small></span><ArrowRight size={18} aria-hidden="true" /></Link>
          <div className="clay-surface account-link account-coming"><Bookmark size={20} aria-hidden="true" /><span><strong>내 기록과 킵</strong><small>낸 문제·맞힌 문제·보관함은 다음 업데이트에서 만나요.</small></span><span className="account-soon">준비 중</span></div>
        </div>
        <form action="/auth/sign-out" method="post" className="account-sign-out"><button type="submit"><LogOut size={17} aria-hidden="true" /> 로그아웃</button></form>
      </section>
    </main>
  </div>;
}
