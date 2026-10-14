import { redirect } from "next/navigation";
import { currentRoomUserId } from "@/lib/current-room-user";
import { RoomCreate } from "@/components/room-create";
import { SubpageHeader } from "@/components/subpage-header";

export const metadata = { title: "새 게임 방 만들기 | 예?" };

export default async function RoomsPage() {
  if (!await currentRoomUserId()) redirect("/login?next=/rooms");
  return <div className="app-shell landing-shell mafia-shell"><SubpageHeader backHref="/" backLabel="홈" /><main className="mafia-main screen-content">
    <RoomCreate />
  </main></div>;
}
