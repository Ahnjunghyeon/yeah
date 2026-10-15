import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { GameIcon } from "@/components/game-icon";
import { RoomBrowser } from "@/components/room-browser";
import { SubpageHeader } from "@/components/subpage-header";

export const metadata = { title: "게임 찾기 | 예?" };

export default function GamesPage() {
  return <div className="app-shell landing-shell mafia-shell"><SubpageHeader backHref="/" backLabel="홈" />
    <main className="mafia-main screen-content game-discovery">
      <div className="game-discovery-head"><h1>어떤 게임을 할까요?</h1><p>열린 방과 남은 자리를 확인한 뒤 참여해 보세요. 방 참여와 생성은 로그인 후 가능해요.</p></div>
      <div className="game-discovery-grid">
        <article id="game-mafia" className="clay-surface game-discovery-card"><GameIcon name="mafia" size={64} /><div><h2>그림 마피아</h2><p>서로 그림을 그리고, 다른 단어를 받은 친구를 찾아요.</p></div><div className="game-discovery-actions"><Link href="#rooms-mafia" className="game-discovery-browse">방 보기 <ArrowRight size={16} aria-hidden="true" /></Link><Link href="/rooms?game=mafia" className="game-discovery-create"><Plus size={16} aria-hidden="true" /> 방 만들기</Link></div></article>
        <article id="game-relay" className="clay-surface game-discovery-card"><GameIcon name="relay" size={64} /><div><h2>그림 이어맞추기</h2><p>한 그림을 차례로 이어 그리고 마지막에 정답을 맞혀요.</p></div><div className="game-discovery-actions"><Link href="#rooms-relay" className="game-discovery-browse">방 보기 <ArrowRight size={16} aria-hidden="true" /></Link><Link href="/rooms?game=relay" className="game-discovery-create"><Plus size={16} aria-hidden="true" /> 방 만들기</Link></div></article>
      </div>
      <RoomBrowser variant="full" />
    </main>
  </div>;
}
