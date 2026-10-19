
import { currentUser } from "@/lib/current-user";
import { FriendsPanel } from "@/components/friends-panel";
import { DestinationHeader, SignInPrompt } from "@/components/destination-header";

export default async function FriendsPage() {
  if (!await currentUser()) return <div className="app-shell landing-shell"><DestinationHeader title="친구" /><main className="account-content screen-content"><SignInPrompt next="/friends" title="친구와 함께하면 더 재밌어요" description="로그인하고 친구를 찾아 게임방에 초대해 보세요." /></main></div>;
  return <div className="app-shell landing-shell"><DestinationHeader title="친구" />
    <main className="account-content screen-content"><h1>내 친구</h1><p className="account-intro">친구의 이름과 4자리 친구 ID로 연결해 게임방에 초대하거나 퀴즈를 보내 보세요.</p><FriendsPanel /></main></div>;
}
