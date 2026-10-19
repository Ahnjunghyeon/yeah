import Link from "next/link";
import Image from "next/image";

export function DestinationHeader({ title }: { title?: string }) {
  return <header className="topbar landing-topbar destination-header">
    <Link href="/" className="brand" aria-label="예? 홈"><span className="brand-mark"><Image src="/images/yoiyoi-logo.png" alt="" width={38} height={38} priority /></span>{title || "예?"}</Link>
  </header>;
}

export function SignInPrompt({ next, title, description }: { next: string; title: string; description: string }) {
  return <section className="clay-surface app-sign-in-prompt">
    <h1>{title}</h1><p>{description}</p>
    <Link className="clay-primary" href={`/login?next=${encodeURIComponent(next)}`}>로그인하고 시작하기</Link>
  </section>;
}
