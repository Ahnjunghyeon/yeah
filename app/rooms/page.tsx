import { redirect } from "next/navigation";
import { currentRoomUserId } from "@/lib/current-room-user";
import { RoomCreate } from "@/components/room-create";
import { SubpageHeader } from "@/components/subpage-header";

export const metadata = { title: "새 게임 방 만들기 | 예?" };

export default async function RoomsPage({ searchParams }: { searchParams: Promise<{ game?: string }> }) {
  const { game } = await searchParams;
  if (!await currentRoomUserId()) redirect(`/login?next=${encodeURIComponent(game === "relay" ? "/rooms?game=relay" : game === "mafia" ? "/rooms?game=mafia" : "/rooms?game=choose")}`);
  return <div className="app-shell landing-shell mafia-shell"><SubpageHeader backHref="/games" backLabel="게임 찾기" /><main className="mafia-main screen-content">
    <RoomCreate key={game === "relay" ? "relay" : game === "mafia" ? "mafia" : "choose"} initialGameType={game === "relay" ? "relay" : game === "mafia" ? "mafia" : null} />
  </main></div>;
}
