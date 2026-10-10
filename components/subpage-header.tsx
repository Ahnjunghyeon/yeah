import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export function SubpageHeader({ backHref, backLabel }: { backHref: string; backLabel: string }) {
  return <header className="topbar landing-topbar subpage-topbar">
    <div className="subpage-header-leading">
      <Link href={backHref} className="subpage-back" aria-label={`${backLabel}로 돌아가기`}>
        <ArrowLeft size={19} aria-hidden="true" /><span>{backLabel}</span>
      </Link>
      <Link href="/" className="brand" aria-label="예? 홈"><span className="brand-mark"><img src="/images/yoiyoi-logo.png" alt="" /></span><span className="subpage-brand-text">예?</span></Link>
    </div>
  </header>;
}
