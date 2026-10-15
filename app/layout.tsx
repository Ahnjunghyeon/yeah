import type { Metadata, Viewport } from "next";
import { RoomPresence } from "@/components/room-presence";
import { ProfileMenu } from "@/components/profile-menu";
import { SiteFooter } from "@/components/site-footer";
import { ScrollAwareHeader } from "@/components/scroll-aware-header";
import { PreferencesBoot } from "@/components/preferences-boot";
import { AppNavigation } from "@/components/app-navigation";
import { currentUser, displayName, profileImage } from "@/lib/current-user";
import "./globals.css";
import "./glass-theme.css";
import "./glass-light.css";
import "./liquid-control.css";
import "./mini-quiz.css";
import "./refinements.css";
import "./mafia.css";
import "./clear-ui.css";
import "./room-performance.css";

export const metadata: Metadata = {
  title: "예? — 이걸 맞히면 좀 인정.",
  description: "친구들과 그림 마피아와 그림 이어맞추기를 실시간으로 즐겨 보세요. 단어·그림 퀴즈도 만들어 공유할 수 있어요.",
  icons: { icon: "/images/yoiyoi-logo.png", apple: "/images/yoiyoi-logo.png" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };
export const preferredRegion = "icn1";

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await currentUser();
  return <html lang="ko" data-ui-style="glass"><body><RoomPresence key={user?.id??"anonymous"} userId={user?.id??null}>{children}<ProfileMenu name={user ? displayName(user) : undefined} image={user ? profileImage(user) ?? undefined : undefined} /><AppNavigation signedIn={Boolean(user)} /><PreferencesBoot /><ScrollAwareHeader /><SiteFooter /></RoomPresence></body></html>;
}
