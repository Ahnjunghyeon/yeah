import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { currentUser, displayName, profileImage } from "@/lib/current-user";
import { SettingsPanel } from "@/components/settings-panel";

export default async function SettingsPage() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/settings");
  return <div className="app-shell landing-shell settings-shell"><header className="topbar landing-topbar"><Link href="/" className="brand"><span className="brand-mark"><img src="/images/yoiyoi-logo.png" alt="" /></span> 예?</Link></header>
    <main className="account-content screen-content"><Link href="/account" className="account-back"><ArrowLeft size={17} /> 마이페이지로</Link><h1>내 방식대로<br /><span className="title-accent">편하게 써봐요.</span></h1><p className="account-intro">화면 움직임과 알림 표시를 조절할 수 있어요.</p><SettingsPanel name={displayName(user)} image={profileImage(user)} email={user.email ?? null} /></main></div>;
}
