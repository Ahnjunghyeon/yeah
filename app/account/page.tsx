import Link from "next/link";
import Image from "next/image";
import { DestinationHeader, SignInPrompt } from "@/components/destination-header";
import { ArrowRight, Bell, Bookmark, DoorOpen, ListChecks, Settings2, UsersRound } from "lucide-react";
import { GameIcon } from "@/components/game-icon";
import { UserAvatar } from "@/components/user-avatar";
import { currentUser, displayName, profileImage } from "@/lib/current-user";
import { db } from "@/lib/game";

export const dynamic = "force-dynamic";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await currentUser();
  if (!user) return <div className="app-shell landing-shell"><DestinationHeader title="내 공간" /><main className="account-content screen-content"><SignInPrompt next="/account" title="내 공간을 만들어보세요" description="친구, 퀴즈 기록, 킵한 문제를 한곳에서 확인해요." /></main></div>;
  const [counts, params] = await Promise.all([
    db()`SELECT (SELECT COUNT(*)::int FROM questions WHERE user_id=${user.id}) AS made,
      (SELECT COUNT(*)::int FROM sessions WHERE user_id=${user.id} AND solved_at IS NOT NULL) AS solved,
      (SELECT COUNT(*)::int FROM saved_questions WHERE user_id=${user.id}) AS kept`,
    searchParams,
  ]);
  const count = counts[0];
  const name = displayName(user);
  const image = profileImage(user);

  return <div className="app-shell landing-shell" data-ui-style="clay-pistachio">
    <header className="topbar landing-topbar"><Link href="/" className="brand" aria-label="예? 홈"><span className="brand-mark"><Image src="/images/yoiyoi-logo.png" width={38} height={38} alt="" /></span> 예?</Link></header>
    <main className="login-main account-main screen-content">
      <section className="clay-hero login-card account-card">
        <div className="login-heading account-heading"><UserAvatar name={name} image={image} className="login-mark account-profile-photo" /><h1>{name}님,<br /><em>나만의 센스를 모아봐요.</em></h1></div>
        {user.email && <p className="account-email">{user.email}</p>}
        {params.error === "logout" && <p className="login-error" role="alert">로그아웃하지 못했어요. 다시 시도해 주세요.</p>}
        <div className="account-overview" aria-label="내 활동"><div><strong>{count.made}</strong><span>낸 문제</span></div><div><strong>{count.solved}</strong><span>맞힌 문제</span></div><div><strong>{count.kept}<small>/5</small></strong><span>킵한 문제</span></div></div>
        <div className="account-links">
          <p className="account-link-section-label">바로 게임하기</p>
          <div className="account-game-shortcuts">
            <Link href="/games#rooms-mafia" className="clay-surface account-game-link"><GameIcon name="mafia" size={42} /><span><strong>그림 마피아</strong><small>열린 방 보기 · 방 만들기</small></span><ArrowRight size={16} aria-hidden="true" /></Link>
            <Link href="/games#rooms-relay" className="clay-surface account-game-link"><GameIcon name="relay" size={42} /><span><strong>그림 이어맞추기</strong><small>열린 방 보기 · 방 만들기</small></span><ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
          <Link href="/games#rooms-mine" className="clay-surface account-link account-room-link"><DoorOpen size={20} /><span><strong>참여 중인 방</strong><small>게임으로 돌아가거나 내 방을 확인해요.</small></span><ArrowRight size={18} /></Link>
          <p className="account-link-section-label">내 메뉴</p>
          <Link href="/friends" className="clay-surface account-link"><UsersRound size={20} /><span><strong>내 친구</strong><small>친구를 찾아 게임방에 초대하거나 퀴즈를 보내 보세요.</small></span><ArrowRight size={18} /></Link>
          <Link href="/notifications" className="clay-surface account-link"><Bell size={20} /><span><strong>알림</strong><small>친구의 초대와 게임 소식을 확인해요.</small></span><ArrowRight size={18} /></Link>
          <Link href="/keeps" className="clay-surface account-link"><Bookmark size={20} /><span><strong>킵 보관함</strong><small>다시 보고 싶은 문제를 최대 5개 보관해요.</small></span><ArrowRight size={18} /></Link>
          <Link href="/records" className="clay-surface account-link"><ListChecks size={20} /><span><strong>내 기록</strong><small>내가 낸 문제와 맞힌 문제를 따로 볼 수 있어요.</small></span><ArrowRight size={18} /></Link>
          <Link href="/settings" className="clay-surface account-link"><Settings2 size={20} /><span><strong>설정</strong><small>알림과 화면 표시, 차단한 친구를 관리해요.</small></span><ArrowRight size={18} /></Link>
        </div>
      </section>
    </main>
  </div>;
}
