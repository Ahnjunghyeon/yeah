import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, UsersRound } from "lucide-react";
import { currentUser } from "@/lib/current-user";
import { RoomCreate } from "@/components/room-create";
import { RoomBrowser } from "@/components/room-browser";

export const metadata = { title: "새 게임 방 만들기 | 예?" };

export default async function RoomsPage() {
  if (!await currentUser()) redirect("/login?next=/rooms");
  return <div className="app-shell landing-shell mafia-shell"><main className="mafia-main screen-content">
    <Link href="/" className="account-back"><ArrowLeft size={17} /> 홈으로</Link>
    <section className="clay-surface mafia-intro"><span className="mafia-mark"><UsersRound size={27} /></span><div><h1>같이 놀 방 만들기</h1><p>그림 이어맞추기나 그림 마피아 중 하나를 골라 주세요. 공개방은 모든 회원에게, 친구방은 연결된 친구에게만 보여요.</p></div></section>
    <RoomCreate />
    <RoomBrowser compact />
  </main></div>;
}
