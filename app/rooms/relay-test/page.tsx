import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { TestRelayRoom } from "@/components/test-relay-room";

export const metadata = { title: "그림 이어맞추기 TEST | 예?", robots: { index: false, follow: false } };

export default function TestRelayPage() {
  return <div className="app-shell landing-shell mafia-shell"><main className="mafia-main screen-content">
    <Link href="/" className="account-back"><ArrowLeft size={17} /> 홈으로</Link>
    <TestRelayRoom />
  </main></div>;
}
