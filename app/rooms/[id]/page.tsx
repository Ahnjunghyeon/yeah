import { redirect } from "next/navigation";
import { currentRoomUserId } from "@/lib/current-room-user";
import { GameRoom, type RoomState } from "@/components/game-room";
import { SubpageHeader } from "@/components/subpage-header";
import { roomResponse } from "@/lib/room-state";
import { validRoomId } from "@/lib/rooms";

export const metadata = { title: "친구와 게임하기 | 예?", robots: { index: false, follow: false } };

export default async function RoomPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, userId] = await Promise.all([params, currentRoomUserId()]);
  if (!userId) redirect(`/login?next=/rooms/${encodeURIComponent(id)}`);
  let initialRoom: RoomState | null = null;
  let initialError = "";
  if (!validRoomId(id)) initialError = "방을 찾을 수 없어요.";
  else {
    try {
      const response = await roomResponse(id, userId);
      const payload = await response.json();
      if (response.ok) initialRoom = payload as RoomState;
      else initialError = payload.error || "이 방을 열 수 없어요.";
    } catch (error) {
      console.error("Room initial state failed", error);
      initialError = "방 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.";
    }
  }
  return <div className="app-shell landing-shell mafia-shell"><SubpageHeader backHref="/games" backLabel="게임 찾기" /><main className="mafia-main screen-content">
    <GameRoom id={id} initialRoom={initialRoom} initialError={initialError} />
  </main></div>;
}
