"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, LayoutGrid, Plus, UserRound, UsersRound } from "lucide-react";

/** Main destinations only. Creation and game detail routes keep their focused layout. */
export function AppNavigation({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const visible = pathname === "/" || ["/games", "/account", "/records", "/keeps", "/friends", "/notifications", "/settings", "/settings/blocked"].includes(pathname);
  if (!visible) return null;

  const items = [
    { href: "/", label: "홈", icon: Home, active: pathname === "/" },
    { href: "/games", label: "게임", icon: LayoutGrid, active: pathname === "/games" },
    { href: signedIn ? "/rooms?game=mafia" : "/login?next=%2Frooms%3Fgame%3Dmafia", label: "방 만들기", icon: Plus, active: false, create: true },
    { href: signedIn ? "/friends" : "/login?next=%2Ffriends", label: "친구", icon: UsersRound, active: pathname === "/friends" },
    { href: signedIn ? "/account" : "/login?next=/account", label: signedIn ? "내 공간" : "로그인", icon: UserRound, active: ["/account", "/records", "/keeps", "/notifications", "/settings", "/settings/blocked"].includes(pathname) },
  ];

  return <nav className="app-bottom-nav" aria-label="주요 메뉴">
    {items.map(({ href, label, icon: Icon, active, create }) => <Link key={label} href={href} aria-current={active ? "page" : undefined} aria-label={create ? "방 만들기" : undefined} className={`${active ? "is-active" : ""}${create ? " nav-create" : ""}`}>
      <Icon size={create ? 23 : 21} strokeWidth={active || create ? 2.5 : 2} aria-hidden="true" /><span>{label}</span>
    </Link>)}
  </nav>;
}
