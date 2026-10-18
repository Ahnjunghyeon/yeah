"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, FileText, Move, ShieldCheck, UserRoundX } from "lucide-react";
import { defaults, readPreferences, savePreferences, type Preferences } from "@/lib/user-preferences";
import { InvitePreference } from "@/components/room-presence";
import { UserAvatar } from "@/components/user-avatar";

export function SettingsPanel({ name, image, email, provider }: { name: string; image: string | null; email: string | null; provider: string }) {
  const [preferences, setPreferences] = useState<Preferences>(defaults);
  useEffect(() => { const timer = window.setTimeout(() => setPreferences(readPreferences()), 0); return () => window.clearTimeout(timer); }, []);
  function update(field: keyof Preferences, checked: boolean) {
    const next = { ...preferences, [field]: checked };
    setPreferences(next);
    savePreferences(next);
  }
  return <div className="settings-panels">
    <section className="clay-surface collection-panel settings-panel"><div className="collection-title"><h2>내 계정</h2></div>
      <div className="settings-profile"><div className="settings-profile-identity"><UserAvatar name={name} image={image} className="friend-face" size={46} /><div className="settings-profile-name"><strong>{name}</strong>{email && <small>{email}</small>}</div></div><span className="settings-provider">{provider}</span></div>
      <p className="settings-help">프로필 이름과 사진은 연결한 카카오·네이버 계정에서 가져와요.</p>
    </section>
    <section className="clay-surface collection-panel settings-panel"><div className="collection-title"><h2>화면과 알림</h2></div>
      <label className="settings-toggle"><Bell size={19} /><span><strong>알림 숫자 표시</strong><small>프로필 메뉴에서 읽지 않은 알림 숫자를 보여줘요. 알림 기록은 계속 남아요.</small></span><input type="checkbox" checked={preferences.badge} onChange={event => update("badge", event.target.checked)} /></label>
      <label className="settings-toggle"><Move size={19} /><span><strong>움직임 최소화</strong><small>켜면 화면이 나타나거나 버튼을 누를 때의 애니메이션이 거의 없어져요. 게임은 그대로 이용할 수 있어요.</small></span><input type="checkbox" checked={preferences.reduceMotion} onChange={event => update("reduceMotion", event.target.checked)} /></label>
      <p className="settings-help">이 설정은 지금 사용 중인 브라우저에 저장돼요.</p>
    </section>
    <section className="clay-surface collection-panel settings-panel"><div className="collection-title"><h2>게임 초대</h2></div><p className="settings-help">친구가 아닌 회원도 전체방 게임에 초대할 수 있도록 허용할지 정해요.</p><InvitePreference /></section>
    <section className="clay-surface collection-panel settings-panel"><div className="collection-title"><h2>안전과 차단</h2></div><p className="settings-help">차단한 회원은 친구 목록과 게임 초대에서 제외돼요. 언제든 차단을 해제할 수 있어요.</p><Link className="settings-link" href="/settings/blocked"><UserRoundX size={18} /> 차단한 친구 관리 <span className="settings-link-arrow">→</span></Link></section>
    <section className="clay-surface collection-panel settings-panel"><div className="collection-title"><h2>도움과 계정</h2></div>
      <Link className="settings-link" href="/privacy"><ShieldCheck size={18} /> 개인정보처리방침</Link>
      <Link className="settings-link" href="/terms"><FileText size={18} /> 이용약관</Link>
    </section>
  </div>;
}
