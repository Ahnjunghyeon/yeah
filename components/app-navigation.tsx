"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, LayoutGrid, Plus, UserRound } from "lucide-react";

/** Main destinations only. Creation and game detail routes keep their focused layout. */
export function AppNavigation({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const visible = pathname === "/" || ["/games", "/account", "/records", "/keeps", "/friends", "/notifications", "/settings"].includes(pathname);
  if (!visible) return null;

  const items = [
    { href: "/", label: "홈", icon: Home, active: pathname === "/" },
    { href: "/games", label: "게임 찾기", icon: LayoutGrid, active: pathname === "/games" },
    { href: "/rooms", label: "방 만들기", icon: Plus, active: false },
    { href: signedIn ? "/account" : "/login?next=/account", label: signedIn ? "내 공간" : "로그인", icon: UserRound, active: ["/account", "/records", "/keeps", "/friends", "/notifications", "/settings"].includes(pathname) },
  ];

  return <nav className="app-bottom-nav" aria-label="주요 메뉴">
    {items.map(({ href, label, icon: Icon, active }) => <Link key={label} href={href} aria-current={active ? "page" : undefined} className={active ? "is-active" : ""}>
      <Icon size={21} strokeWidth={active ? 2.4 : 2} aria-hidden="true" /><span>{label}</span>
    </Link>)}
  </nav>;
}
