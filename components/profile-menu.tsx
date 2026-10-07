"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bookmark, ChevronDown, LogIn, LogOut, UserRound, ListChecks } from "lucide-react";

export function ProfileMenu({ name, image }: { name?: string; image?: string }) {
  const [open, setOpen] = useState(false);
  const [brokenImage, setBrokenImage] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onPointer); document.removeEventListener("keydown", onKey); };
  }, [open]);

  if (!name) return <div className="global-profile"><Link className="profile-sign-in" href="/login"><LogIn size={17} /> 로그인</Link></div>;
  return <div className="global-profile" ref={root}>
    <button className="profile-trigger" type="button" aria-haspopup="menu" aria-expanded={open} aria-controls="profile-dropdown" onClick={() => setOpen(value => !value)}>
      <span className="profile-avatar">{image && image !== brokenImage ? <img src={image} alt="" referrerPolicy="no-referrer" onError={() => setBrokenImage(image)} /> : name.slice(0, 1)}</span>
      <span className="profile-label">{name}</span><ChevronDown size={14} aria-hidden="true" />
    </button>
    {open && <div className="profile-dropdown" id="profile-dropdown" role="menu" aria-label="계정 메뉴">
      <div className="profile-dropdown-head"><strong>{name}님</strong><small>내 공간으로 바로 이동</small></div>
      <Link role="menuitem" href="/account" onClick={() => setOpen(false)}><UserRound size={17} /> 마이페이지</Link>
      <Link role="menuitem" href="/records" onClick={() => setOpen(false)}><ListChecks size={17} /> 내 기록</Link>
      <Link role="menuitem" href="/keeps" onClick={() => setOpen(false)}><Bookmark size={17} /> 킵 보관함</Link>
      <form action="/auth/sign-out" method="post"><button role="menuitem" type="submit"><LogOut size={17} /> 로그아웃</button></form>
    </div>}
  </div>;
}
