import { redirect } from "next/navigation";
import { currentUser } from "@/lib/current-user";
import { NotificationsPanel } from "@/components/notifications-panel";
import { SubpageHeader } from "@/components/subpage-header";

export default async function NotificationsPage() {
  if (!await currentUser()) redirect("/login?next=/notifications");
  return <div className="app-shell landing-shell notifications-shell"><SubpageHeader backHref="/account" backLabel="마이페이지" />
    <main className="account-content screen-content"><h1>친구 소식이<br /><span className="title-accent">여기에 도착해요.</span></h1><p className="account-intro">친구가 문제를 보내거나, 내가 보낸 문제를 친구가 맞히면 알려드려요.</p><NotificationsPanel /></main></div>;
}
