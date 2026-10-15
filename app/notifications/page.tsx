import { redirect } from "next/navigation";
import { currentUser } from "@/lib/current-user";
import { NotificationsPanel } from "@/components/notifications-panel";
import { SubpageHeader } from "@/components/subpage-header";

export default async function NotificationsPage() {
  if (!await currentUser()) redirect("/login?next=/notifications");
  return <div className="app-shell landing-shell notifications-shell"><SubpageHeader backHref="/account" backLabel="마이페이지" />
    <main className="account-content screen-content"><h1>친구 소식이<br /><span className="title-accent">여기에 도착해요.</span></h1><p className="account-intro">게임 초대와 친구가 보낸 퀴즈 소식을 확인할 수 있어요.</p><NotificationsPanel /></main></div>;
}
