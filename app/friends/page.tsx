import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { currentUser } from "@/lib/current-user";
import { FriendsPanel } from "@/components/friends-panel";

export default async function FriendsPage() {
  if (!await currentUser()) redirect("/login?next=/friends");
  return <div className="app-shell landing-shell"><header className="topbar landing-topbar"><Link href="/" className="brand"><span className="brand-mark"><img src="/images/yoiyoi-logo.png" alt="" /></span> 예?</Link></header>
    <main className="account-content screen-content"><Link href="/account" className="account-back"><ArrowLeft size={17} /> 마이페이지로</Link><h1>친구랑 함께<br /><span className="title-accent">문제를 주고받아요.</span></h1><p className="account-intro">친구 코드로 연결하면 서로에게 문제를 보낼 수 있어요. 친구 기능은 로그인한 사람끼리 이용할 수 있어요.</p><FriendsPanel /></main></div>;
}
