import Link from "next/link";
import { ArrowLeft, Bookmark, Sparkles } from "lucide-react";
import { redirect } from "next/navigation";
import { SocialLoginButtons } from "@/components/social-login-buttons";
import { safeNextPath } from "@/lib/auth-path";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const params = await searchParams;
  const nextPath = safeNextPath(params.next);
  const configured = isSupabaseConfigured();

  if (configured) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) redirect(nextPath);
  }

  return <div className="app-shell landing-shell" data-ui-style="clay-pistachio">
    <header className="topbar landing-topbar"><Link href="/" className="brand" aria-label="예? 홈"><span className="brand-mark"><img src="/images/yoiyoi-logo.png" alt="" /></span> 예?</Link></header>
    <main className="login-main screen-content">
      <section className="clay-hero login-card">
        <span className="landing-eyebrow"><Sparkles size={16} aria-hidden="true" /> 기록과 보관함</span>
        <span className="login-mark"><Bookmark size={30} aria-hidden="true" /></span>
        <h1>같이 놀 준비,<br />됐죠?</h1>
        <p>카카오나 네이버 계정으로 간편하게 시작해 보세요. 로그인 없이도 문제를 만들고 풀 수 있어요.</p>
        {params.error === "callback" && <p className="login-error" role="alert">로그인을 완료하지 못했어요. 다시 시도해 주세요.</p>}
        {configured ? <SocialLoginButtons /> : <p className="login-error" role="alert">지금은 로그인을 사용할 수 없어요. 잠시 뒤 다시 찾아주세요.</p>}
        <div className="login-actions"><Link href="/create" className="clay-primary landing-primary">로그인 없이 만들기</Link><Link href="/" className="landing-secondary"><ArrowLeft size={16} aria-hidden="true" /> 메인으로</Link></div>
      </section>
    </main>
  </div>;
}
