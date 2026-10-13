import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { TestMafiaRoom } from "@/components/test-mafia-room";

export const metadata = { title: "그림 마피아 TEST | 예?", robots: { index: false, follow: false } };

export default function TestMafiaPage() {
  return <div className="app-shell landing-shell mafia-shell"><main className="mafia-main screen-content">
    <Link href="/" className="account-back"><ArrowLeft size={17} /> 홈으로</Link>
    <TestMafiaRoom />
  </main></div>;
}
