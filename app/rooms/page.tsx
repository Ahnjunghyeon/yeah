import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { currentUser } from "@/lib/current-user";
import { RoomCreate } from "@/components/room-create";
import { RoomBrowser } from "@/components/room-browser";

export const metadata = { title: "새 게임 방 만들기 | 예?" };

export default async function RoomsPage() {
  if (!await currentUser()) redirect("/login?next=/rooms");
  return <div className="app-shell landing-shell mafia-shell"><main className="mafia-main screen-content">
    <Link href="/" className="account-back"><ArrowLeft size={17} /> 홈으로</Link>
    <RoomCreate />
    <RoomBrowser compact />
  </main></div>;
}
