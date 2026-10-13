import { TestMafiaRoom } from "@/components/test-mafia-room";
import { SubpageHeader } from "@/components/subpage-header";

export const metadata = { title: "그림 마피아 TEST | 예?", robots: { index: false, follow: false } };

export default function TestMafiaPage() {
  return <div className="app-shell landing-shell mafia-shell"><SubpageHeader backHref="/" backLabel="홈" /><main className="mafia-main screen-content">
    <TestMafiaRoom />
  </main></div>;
}
