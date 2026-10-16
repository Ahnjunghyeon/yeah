import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { GameIcon } from "@/components/game-icon";
import { RoomBrowser } from "@/components/room-browser";
import { SubpageHeader } from "@/components/subpage-header";

export const metadata = { title: "게임 찾기 | 예?" };

export default function GamesPage() {
  return <div className="app-shell landing-shell mafia-shell"><SubpageHeader backHref="/" backLabel="홈" />
    <main className="mafia-main screen-content game-discovery">
      <div className="game-discovery-head"><h1>어떤 게임을 할까요?</h1><p>열린 방은 둘러볼 수 있어요. 참여하거나 방을 만들려면 로그인해 주세요.</p></div>
      <div className="game-discovery-grid">
        <article id="game-mafia" className="clay-surface game-discovery-card"><GameIcon name="mafia" size={64} /><div><h2>그림 마피아</h2><p>서로 그림을 그리고, 다른 단어를 받은 친구를 찾아요.</p></div><div className="game-discovery-actions"><Link className="game-create-action" href="/rooms?game=mafia">방 만들기</Link><Link className="game-browse-action" href="#rooms-mafia">그림 마피아 방 보기 <ArrowRight size={16} aria-hidden="true" /></Link></div></article>
        <article id="game-relay" className="clay-surface game-discovery-card"><GameIcon name="relay" size={64} /><div><h2>그림 이어맞추기</h2><p>한 그림을 차례로 이어 그리고 마지막에 정답을 맞혀요.</p></div><div className="game-discovery-actions"><Link className="game-create-action" href="/rooms?game=relay">방 만들기</Link><Link className="game-browse-action" href="#rooms-relay">이어맞추기 방 보기 <ArrowRight size={16} aria-hidden="true" /></Link></div></article>
      </div>
      <RoomBrowser variant="full" />
    </main>
  </div>;
}
