import { redirect } from "next/navigation";
import { currentUser } from "@/lib/current-user";
import { GameRoom } from "@/components/game-room";
import { SubpageHeader } from "@/components/subpage-header";

export const metadata = { title: "친구와 게임하기 | 예?", robots: { index: false, follow: false } };

export default async function RoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!await currentUser()) redirect(`/login?next=/rooms/${encodeURIComponent(id)}`);
  return <div className="app-shell landing-shell mafia-shell"><SubpageHeader backHref="/" backLabel="열린 방" /><main className="mafia-main screen-content">
    <GameRoom id={id} />
  </main></div>;
}
