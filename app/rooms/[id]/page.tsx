import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { currentUser } from "@/lib/current-user";
import { GameRoom } from "@/components/game-room";

export const metadata = { title: "친구와 게임하기 | 예?", robots: { index: false, follow: false } };

export default async function RoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!await currentUser()) redirect(`/login?next=/rooms/${encodeURIComponent(id)}`);
  return <div className="app-shell landing-shell mafia-shell"><main className="mafia-main screen-content">
    <Link href="/" className="account-back"><ArrowLeft size={17} /> 열린 방</Link>
    <GameRoom id={id} />
  </main></div>;
}
