import Link from "next/link";
import { PencilLine } from "lucide-react";
import { RoomBrowser } from "@/components/room-browser";
import { DestinationHeader } from "@/components/destination-header";

export const metadata = { title: "게임 | 예?" };

export default function GamesPage() {
  return <div className="app-shell landing-shell mafia-shell">
    <DestinationHeader title="게임" />
    <main className="mafia-main screen-content game-discovery">
      <RoomBrowser variant="full" />
      <Link href="/create" className="app-quiz-link"><PencilLine size={22} aria-hidden="true" /><span><strong>단어·그림 퀴즈</strong><small>실시간 게임 대신 링크로 문제를 보내보세요.</small></span></Link>
    </main>
  </div>;
}
