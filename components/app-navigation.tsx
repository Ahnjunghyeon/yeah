"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, LayoutGrid, Plus, UserRound, UsersRound } from "lucide-react";

/** Main destinations only. Creation and game detail routes keep their focused layout. */
export function AppNavigation() {
  const pathname = usePathname();
  const visible = pathname === "/" || ["/games", "/account", "/records", "/keeps", "/friends", "/notifications", "/settings", "/settings/blocked"].includes(pathname);
  if (!visible) return null;

  const items = [
    { href: "/", label: "홈", icon: Home, active: pathname === "/" },
    { href: "/games", label: "게임", icon: LayoutGrid, active: pathname === "/games" },
    { href: "/friends", label: "친구", icon: UsersRound, active: pathname === "/friends" },
    { href: "/account", label: "내 공간", icon: UserRound, active: ["/account", "/records", "/keeps", "/notifications", "/settings", "/settings/blocked"].includes(pathname) },
  ];

  const destinations = items.map(({ href, label, icon: Icon, active }) => <Link key={label} href={href} aria-current={active ? "page" : undefined} className={active ? "is-active" : ""}>
    <Icon size={22} strokeWidth={active ? 2.5 : 2} aria-hidden="true" /><span>{label}</span>
  </Link>);

  return <nav className="app-bottom-nav" aria-label="주요 메뉴">
    {destinations.slice(0, 2)}
    <Link href="/rooms?game=choose" className="nav-create" aria-label="새 게임 방 만들기">
      <span className="nav-create-emblem"><Plus size={26} strokeWidth={2.5} aria-hidden="true" /></span><span className="nav-create-label">방 만들기</span>
    </Link>
    {destinations.slice(2)}
  </nav>;
}
