import Link from "next/link";
import { ArrowRight, Bookmark, Pencil, Sparkles, Type } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Home() {
  let signedIn = false;
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data: { user } } = await supabase.auth.getUser();
      signedIn = Boolean(user);
    } catch { /* The game remains available if Auth is temporarily unavailable. */ }
  }
  return <div className="app-shell landing-shell" data-ui-style="clay-pistachio">
    <header className="topbar landing-topbar">
      <Link href="/" className="brand" aria-label="예? 홈"><span className="brand-mark"><img src="/images/yoiyoi-logo.png" alt="" /></span> 예?</Link>
      <nav className="landing-header-nav" aria-label="주요 메뉴">
        <Link href="/create">문제 만들기</Link>
        <Link href={signedIn ? "/account" : "/login"}>{signedIn ? "내 계정" : "로그인"}</Link>
      </nav>
    </header>

    <main className="landing-main screen-content">
      <section className="clay-hero landing-hero" aria-labelledby="landing-title">
        <div className="landing-hero-copy">
          <span className="landing-eyebrow"><Sparkles size={16} aria-hidden="true" /> 친구에게 보내는 작은 게임</span>
          <h1 id="landing-title">친구한테 문제 하나<br /><em>던져볼까요?</em></h1>
          <p>단어를 정하거나 그림을 그려 보세요.<br />링크 하나면 친구도 바로 도전할 수 있어요.</p>
          <div className="landing-actions">
            <Link className="clay-primary landing-primary" href="/create">문제 만들기 <ArrowRight size={18} aria-hidden="true" /></Link>
            <Link className="landing-secondary" href={signedIn ? "/account" : "/login"}>{signedIn ? "내 계정 보기" : "카카오·네이버로 로그인"}</Link>
          </div>
          <p className="landing-save-note"><Bookmark size={15} aria-hidden="true" /> 내가 낸 문제와 킵 보관함은 다음 업데이트에서 만나요.</p>
        </div>
        <div className="landing-visual" aria-hidden="true">
          <span className="landing-visual-splash landing-visual-splash-a" />
          <span className="landing-visual-splash landing-visual-splash-b" />
          <span className="landing-visual-card landing-visual-card-back">?</span>
          <span className="landing-visual-card landing-visual-card-front"><span>예?</span><i>!</i></span>
        </div>
      </section>

      <section className="landing-games" aria-labelledby="games-heading">
        <div className="landing-section-head"><div><span>CHOOSE YOUR GAME</span><h2 id="games-heading">어떻게 놀아볼까요?</h2></div><p>로그인 없이 바로 만들 수 있어요.</p></div>
        <div className="landing-game-grid">
          <Link href="/create?type=word" className="clay-surface landing-game-card">
            <span className="landing-game-icon word-icon"><Type size={23} aria-hidden="true" /></span>
            <span className="landing-game-copy"><strong>단어 맞히기</strong><small>주제와 힌트로 친구에게 문제 내기</small></span>
            <ArrowRight className="landing-game-arrow" size={19} aria-hidden="true" />
          </Link>
          <Link href="/create?type=drawing" className="clay-surface landing-game-card">
            <span className="landing-game-icon drawing-icon"><Pencil size={22} aria-hidden="true" /></span>
            <span className="landing-game-copy"><strong>그림 맞히기</strong><small>직접 그린 그림으로 친구에게 문제 내기</small></span>
            <ArrowRight className="landing-game-arrow" size={19} aria-hidden="true" />
          </Link>
        </div>
      </section>
      <p className="landing-footnote">만들기 → 링크 보내기 → 친구가 맞히기. 이렇게 간단해요.</p>
    </main>

    <nav className="landing-bottom-nav" aria-label="게임 바로 만들기">
      <Link href="/create?type=word"><Type size={20} aria-hidden="true" /><span>단어</span></Link>
      <Link href="/create?type=drawing"><Pencil size={19} aria-hidden="true" /><span>그림</span></Link>
    </nav>
  </div>;
}
