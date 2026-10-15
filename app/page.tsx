import Link from "next/link";
import Image from "next/image";
import { ArrowRight, UsersRound } from "lucide-react";
import { GameIcon } from "@/components/game-icon";
import { LandingMiniQuiz } from "@/components/landing-mini-quiz";
import { RoomBrowser } from "@/components/room-browser";

export default function Home() {
  return <div className="app-shell landing-shell home-shell" data-ui-style="clay-pistachio">
    <header className="topbar landing-topbar">
      <Link href="/" className="brand" aria-label="예? 홈"><span className="brand-mark"><Image src="/images/yoiyoi-logo.png" alt="" width={38} height={38} priority /></span> 예?</Link>
    </header>

    <main className="landing-main screen-content">
      <section className="clay-hero landing-hero" aria-labelledby="landing-title">
        <div className="landing-hero-copy">
          <span className="game-first-kicker"><UsersRound size={16} aria-hidden="true" /> 친구들과 실시간 그림 게임</span>
          <h1 id="landing-title">그림으로 속이고,<br /><em>이어서 맞혀봐요.</em></h1>
          <p>그림 마피아에서 다른 단어를 받은 친구를 찾고,<br />이어그리기에서 한 그림을 함께 완성해요.</p>
          <div className="landing-actions">
            <Link className="clay-primary landing-primary" href="/games">게임 시작 <ArrowRight size={18} aria-hidden="true" /></Link>
          </div>
          <p className="landing-save-note">열린 방은 둘러볼 수 있어요. 참여하거나 방을 만들려면 로그인해 주세요.</p>
        </div>
        <div className="game-first-visual" aria-label="그림 게임 두 가지">
          <Link href="/games#rooms-mafia" className="game-first-tile game-first-mafia"><GameIcon name="mafia" size={76} /><span><strong>그림 마피아</strong><small>그림 속 다른 단어를 찾아요</small></span><ArrowRight size={18} aria-hidden="true" /></Link>
          <Link href="/games#rooms-relay" className="game-first-tile game-first-relay"><GameIcon name="relay" size={76} /><span><strong>그림 이어맞추기</strong><small>한 그림을 함께 완성해요</small></span><ArrowRight size={18} aria-hidden="true" /></Link>
        </div>
      </section>

      <RoomBrowser variant="preview" />
      <section className="home-quiz-preview" aria-labelledby="home-quiz-title">
        <div className="home-preview-copy"><h2 id="home-quiz-title">미니 퀴즈도 가볍게 풀어볼까요?</h2><p>로그인 없이 퀴즈를 먼저 체험하고, 마음에 들면 친구에게 내보세요.</p><Link href="/create">단어·그림 퀴즈 만들기 <ArrowRight size={16} aria-hidden="true" /></Link></div>
        <div className="landing-visual mini-quiz-wrap"><LandingMiniQuiz /></div>
      </section>
    </main>

  </div>;
}
