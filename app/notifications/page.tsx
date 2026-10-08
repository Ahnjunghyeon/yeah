import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { currentUser } from "@/lib/current-user";
import { NotificationsPanel } from "@/components/notifications-panel";

export default async function NotificationsPage() {
  if (!await currentUser()) redirect("/login?next=/notifications");
  return <div className="app-shell landing-shell notifications-shell"><header className="topbar landing-topbar"><Link href="/" className="brand"><span className="brand-mark"><img src="/images/yoiyoi-logo.png" alt="" /></span> 예?</Link></header>
    <main className="account-content screen-content"><Link href="/account" className="account-back"><ArrowLeft size={17} /> 마이페이지로</Link><h1>친구 소식이<br /><span className="title-accent">여기에 도착해요.</span></h1><p className="account-intro">친구가 문제를 보내거나, 내가 보낸 문제를 친구가 맞히면 알려드려요.</p><NotificationsPanel /></main></div>;
}
