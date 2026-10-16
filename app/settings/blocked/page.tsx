import { redirect } from "next/navigation";
import { currentUser } from "@/lib/current-user";
import { BlockedUsersPanel } from "@/components/blocked-users-panel";
import { SubpageHeader } from "@/components/subpage-header";

export const metadata = { title: "차단한 친구 관리 | 예?" };
export default async function BlockedUsersPage() {
  if (!await currentUser()) redirect("/login?next=/settings/blocked");
  return <div className="app-shell landing-shell settings-shell"><SubpageHeader backHref="/settings" backLabel="설정" />
    <main className="account-content screen-content"><h1>불편한 연결은<br /><span className="title-accent">여기서 관리해요.</span></h1><p className="account-intro">차단한 회원을 확인하고 필요하면 해제할 수 있어요.</p><BlockedUsersPanel /></main>
  </div>;
}
