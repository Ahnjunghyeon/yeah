import { redirect } from "next/navigation";
import { currentUser, displayName, loginProviderLabel, profileImage } from "@/lib/current-user";
import { SettingsPanel } from "@/components/settings-panel";
import { SubpageHeader } from "@/components/subpage-header";

export default async function SettingsPage() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/settings");
  return <div className="app-shell landing-shell settings-shell"><SubpageHeader backHref="/account" backLabel="마이페이지" />
    <main className="account-content screen-content"><h1>내 방식대로<br /><span className="title-accent">편하게 써봐요.</span></h1><p className="account-intro">화면 움직임과 알림 표시를 조절할 수 있어요.</p><SettingsPanel name={displayName(user)} image={profileImage(user)} email={user.email ?? null} provider={loginProviderLabel(user)} /></main></div>;
}
