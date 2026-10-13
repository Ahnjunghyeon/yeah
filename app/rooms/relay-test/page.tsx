import { TestRelayRoom } from "@/components/test-relay-room";
import { SubpageHeader } from "@/components/subpage-header";

export const metadata = { title: "그림 이어맞추기 TEST | 예?", robots: { index: false, follow: false } };

export default function TestRelayPage() {
  return <div className="app-shell landing-shell mafia-shell"><SubpageHeader backHref="/" backLabel="홈" /><main className="mafia-main screen-content">
    <TestRelayRoom />
  </main></div>;
}
