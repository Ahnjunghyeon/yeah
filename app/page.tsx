import Link from "next/link";
import Image from "next/image";
import { ArrowRight, UsersRound } from "lucide-react";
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
          <LandingMiniQuiz />
          <div className="landing-actions">
            <Link className="clay-primary landing-primary" href="/games">게임 시작 <ArrowRight size={18} aria-hidden="true" /></Link>
          </div>
          <p className="landing-save-note">열린 방은 둘러볼 수 있어요. 참여하거나 방을 만들려면 로그인해 주세요.</p>
        </div>
      </section>

      <RoomBrowser variant="preview" />
    </main>

  </div>;
}
