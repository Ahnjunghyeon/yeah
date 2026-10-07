import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "예? — 이걸 맞히면 좀 인정.",
  description: "주제와 힌트로 단어 문제를 만들거나 그림을 그려 친구에게 보내보세요. 링크만 열면 바로 도전할 수 있어요.",
  icons: { icon: "/images/yoiyoi-logo.png", apple: "/images/yoiyoi-logo.png" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko"><body>{children}</body></html>;
}
