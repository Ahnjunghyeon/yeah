import Link from "next/link";
import { ArrowRight, PencilLine } from "lucide-react";
import { LandingMiniQuiz } from "@/components/landing-mini-quiz";
import { RoomBrowser } from "@/components/room-browser";
import { GameCatalog } from "@/components/game-catalog";
import { DestinationHeader } from "@/components/destination-header";

import { currentUser } from "@/lib/current-user";
import { ResumeGame } from "@/components/resume-game";

export default async function Home() {
  const user = await currentUser();
  return <div className="app-shell landing-shell home-shell">
    <DestinationHeader />
    <main className="landing-main screen-content app-home">
      <ResumeGame signedIn={Boolean(user)} />
      <section aria-labelledby="landing-title" className="app-home-intro">
        <span className="app-eyebrow">친구와 함께, 한 판</span>
        <h1 id="landing-title">그림으로 놀아볼까요?</h1>
        <p>서로를 속이거나, 함께 정답을 완성하거나.</p>
        <GameCatalog />
      </section>
      <RoomBrowser variant="preview" />
      <details className="app-game-help"><summary>처음이라면, 이렇게 시작해요</summary><p>게임을 고르고 방에 참여하세요. 최소 3명이 모여 준비하면 방장이 시작할 수 있어요. 그림 마피아는 다른 단어를 받은 친구를 찾고, 이어맞추기는 함께 그린 그림의 정답을 맞혀요.</p></details>
      <section className="app-preview-section" aria-labelledby="try-quiz-title">
        <div className="app-section-heading"><div><h2 id="try-quiz-title">먼저 가볍게 한 문제</h2><p>로그인 없이 어떤 게임인지 맛보세요.</p></div></div>
        <LandingMiniQuiz />
      </section>
      <Link className="app-quiz-link" href="/create"><PencilLine size={22} aria-hidden="true" /><span><strong>나만의 퀴즈 만들기</strong><small>단어·그림 문제를 만들어 친구에게 공유해요.</small></span><ArrowRight size={20} aria-hidden="true" /></Link>
    </main>
  </div>;
}
