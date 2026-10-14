import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Bookmark } from "lucide-react";
import { LandingMiniQuiz } from "@/components/landing-mini-quiz";
import { InvitePreference } from "@/components/room-presence";
import { RoomBrowser } from "@/components/room-browser";
import { LandingCursorField } from "@/components/landing-cursor-field";

export default function Home() {
  return <div className="app-shell landing-shell home-shell" data-ui-style="clay-pistachio">
    <header className="topbar landing-topbar">
      <Link href="/" className="brand" aria-label="예? 홈"><span className="brand-mark"><Image src="/images/yoiyoi-logo.png" alt="" width={38} height={38} priority /></span> 예?</Link>
    </header>

    <main className="landing-main screen-content">
      <section className="clay-hero landing-hero" aria-labelledby="landing-title">
        <div className="landing-hero-copy">
          <h1 id="landing-title">친구한테 문제 하나<br /><em>던져볼까요?</em></h1>
          <p>단어를 정하거나 그림을 그려 보세요.<br />링크 하나면 친구도 바로 도전할 수 있어요.</p>
          <div className="landing-actions">
            <Link className="clay-primary landing-primary" href="/create">문제 만들기 <ArrowRight size={18} aria-hidden="true" /></Link>
          </div>
          <p className="landing-save-note"><Bookmark size={15} aria-hidden="true" /> 로그인하면 내가 낸 문제와 맞힌 기록을 보고, 마음에 드는 문제를 킵할 수 있어요.</p>
        </div>
        <div className="landing-visual mini-quiz-wrap">
          <LandingCursorField />
          <LandingMiniQuiz />
        </div>
      </section>

      <InvitePreference />
      <RoomBrowser />
      <p className="landing-footnote">혼자 문제를 내고 싶다면 위의 문제 만들기를, 함께 놀고 싶다면 열린 방을 골라 보세요.</p>
    </main>

  </div>;
}
