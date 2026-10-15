import { redirect } from "next/navigation";
import { currentUser } from "@/lib/current-user";
import { FriendsPanel } from "@/components/friends-panel";
import { SubpageHeader } from "@/components/subpage-header";

export default async function FriendsPage() {
  if (!await currentUser()) redirect("/login?next=/friends");
  return <div className="app-shell landing-shell"><SubpageHeader backHref="/account" backLabel="마이페이지" />
    <main className="account-content screen-content"><h1>친구와 함께<br /><span className="title-accent">게임을 시작해요.</span></h1><p className="account-intro">친구의 이름과 4자리 친구 ID로 연결해 게임방에 초대하거나 퀴즈를 보내 보세요.</p><FriendsPanel /></main></div>;
}
