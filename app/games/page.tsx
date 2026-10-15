import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { GameIcon } from "@/components/game-icon";
import { RoomBrowser } from "@/components/room-browser";
import { SubpageHeader } from "@/components/subpage-header";

export const metadata = { title: "게임 찾기 | 예?" };

export default function GamesPage() {
  return <div className="app-shell landing-shell mafia-shell"><SubpageHeader backHref="/" backLabel="홈" />
    <main className="mafia-main screen-content game-discovery">
      <div className="game-discovery-head"><h1>오늘은 어떤 그림 게임?</h1><p>열린 방에 참여하거나, 친구들과 놀 방을 직접 만들어 보세요.</p></div>
      <div className="game-discovery-grid">
        <article className="clay-surface game-discovery-card"><GameIcon name="mafia" size={64} /><div><h2>그림 마피아</h2><p>서로 그림을 그리고, 다른 단어를 받은 마피아를 찾아요.</p></div><Link href="/rooms?game=mafia">이 게임으로 방 만들기 <ArrowRight size={16} aria-hidden="true" /></Link></article>
        <article className="clay-surface game-discovery-card"><GameIcon name="relay" size={64} /><div><h2>그림 이어맞추기</h2><p>친구들이 한 그림을 차례로 이어 그리고 마지막에 정답을 맞혀요.</p></div><Link href="/rooms?game=relay">이 게임으로 방 만들기 <ArrowRight size={16} aria-hidden="true" /></Link></article>
      </div>
      <div id="game-rooms"><RoomBrowser /></div>
    </main>
  </div>;
}
