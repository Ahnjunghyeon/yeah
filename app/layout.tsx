import type { Metadata, Viewport } from "next";
import { ProfileMenu } from "@/components/profile-menu";
import { currentUser, displayName } from "@/lib/current-user";
import "./globals.css";

export const metadata: Metadata = {
  title: "예? — 이걸 맞히면 좀 인정.",
  description: "주제와 힌트로 단어 문제를 만들거나 그림을 그려 친구에게 보내보세요. 링크만 열면 바로 도전할 수 있어요.",
  icons: { icon: "/images/yoiyoi-logo.png", apple: "/images/yoiyoi-logo.png" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await currentUser();
  const image = user && [user.user_metadata?.avatar_url, user.user_metadata?.picture]
    .find((value): value is string => typeof value === "string" && /^https:\/\//.test(value));
  return <html lang="ko"><body>{children}<ProfileMenu name={user ? displayName(user.user_metadata) : undefined} image={image || undefined} /></body></html>;
}
