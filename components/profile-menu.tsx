"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Bell, Bookmark, ChevronDown, LogIn, LogOut, UserRound, Settings2, History, UsersRound } from "lucide-react";
import { readPreferences } from "@/lib/user-preferences";

export function ProfileMenu({ name, image }: { name?: string; image?: string }) {
  const [open, setOpen] = useState(false);
  const [brokenImage, setBrokenImage] = useState<string | null>(null);
  const [unread, setUnread] = useState(0);
  const [showBadge, setShowBadge] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onPointer); document.removeEventListener("keydown", onKey); };
  }, [open]);
  useEffect(() => {
    const update = () => setShowBadge(readPreferences().badge);
    const timer = window.setTimeout(update, 0);
    window.addEventListener("storage", update);
    window.addEventListener("yoiyoi:preferences", update);
    return () => { window.clearTimeout(timer); window.removeEventListener("storage", update); window.removeEventListener("yoiyoi:preferences", update); };
  }, []);
  useEffect(() => {
    if (!name) return;
    let active = true;
    const update = async () => {
      if (document.hidden) return;
      try {
        const response = await fetch("/api/notifications?count=1", { cache: "no-store" });
        if (response.ok) { const data = await response.json() as { unread: number }; if (active) setUnread(Number(data.unread || 0)); }
      } catch { /* inbox will retry when the page is visible */ }
    };
    void update();
    const timer = window.setInterval(() => void update(), 60_000);
    document.addEventListener("visibilitychange", update);
    window.addEventListener("yoiyoi:notifications", update);
    return () => { active = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", update); window.removeEventListener("yoiyoi:notifications", update); };
  }, [name]);

  if (!name) return <div className="global-profile"><Link className="profile-sign-in" href="/login"><LogIn size={17} /> 로그인</Link></div>;
  return <div className="global-profile" ref={root}>
    <button className="profile-trigger" type="button" aria-haspopup="menu" aria-expanded={open} aria-controls="profile-dropdown" onClick={() => setOpen(value => !value)}>
      <span className="profile-avatar">{image && image !== brokenImage ? <Image src={image} alt="" width={33} height={33} unoptimized referrerPolicy="no-referrer" onError={() => setBrokenImage(image)} /> : name.slice(0, 1)}</span>
      <span className="profile-label">{name}</span>{showBadge && unread > 0 && <span className="profile-unread" aria-label={`읽지 않은 알림 ${unread}개`}>{unread > 9 ? "9+" : unread}</span>}<ChevronDown size={14} aria-hidden="true" />
    </button>
    {open && <div className="profile-dropdown" id="profile-dropdown" role="menu" aria-label="계정 메뉴">
      <div className="profile-dropdown-head"><strong>{name}님</strong><small>계정 메뉴</small></div>
      <Link role="menuitem" href="/account" onClick={() => setOpen(false)}><UserRound size={17} /> 마이페이지</Link>
      <Link role="menuitem" href="/records" onClick={() => setOpen(false)}><History size={17} /> 내 기록</Link>
      <Link role="menuitem" href="/keeps" onClick={() => setOpen(false)}><Bookmark size={17} /> 킵 보관함</Link>
      <Link role="menuitem" href="/friends" onClick={() => setOpen(false)}><UsersRound size={17} /> 내 친구</Link>
      <Link role="menuitem" href="/notifications" onClick={() => setOpen(false)}><Bell size={17} /> 알림 {showBadge && unread > 0 && <span className="menu-unread">{unread > 9 ? "9+" : unread}</span>}</Link>
      <Link role="menuitem" href="/settings" onClick={() => setOpen(false)}><Settings2 size={17} /> 설정</Link>
      <form action="/auth/sign-out" method="post"><button role="menuitem" type="submit"><LogOut size={17} /> 로그아웃</button></form>
    </div>}
  </div>;
}
