import Link from "next/link";
import { legalOperator } from "@/lib/legal-config";

export function SiteFooter() {
  return <footer className="site-footer">
    <div className="site-footer-inner">
      <div className="site-footer-main">
        <div className="site-footer-intro">
          <Link href="/" className="site-footer-brand" aria-label="예? 홈"><span className="site-footer-brand-mark"><img src="/images/yoiyoi-logo.png" alt="" /></span><span>예?</span></Link>
          <span className="site-footer-divider" aria-hidden="true" />
          <p>친구와 실시간 그림 게임을 즐겨보세요.</p>
        </div>
        <nav className="site-footer-legal" aria-label="서비스 안내">
          <Link href="/privacy">개인정보처리방침</Link>
          <Link href="/terms">이용약관</Link>
        </nav>
      </div>
      {legalOperator.name && <div className="site-footer-operator">
        <span>운영자: {legalOperator.name}</span>
        {legalOperator.representative && <span>대표자: {legalOperator.representative}</span>}
        {legalOperator.businessNumber && <span>사업자등록번호: {legalOperator.businessNumber}</span>}
        {legalOperator.commerceNumber && <span>통신판매업 신고번호: {legalOperator.commerceNumber}</span>}
        {legalOperator.address && <span>주소: {legalOperator.address}</span>}
        {legalOperator.phone && <span>전화: {legalOperator.phone}</span>}
        {legalOperator.email && <span>이메일: <a href={`mailto:${legalOperator.email}`}>{legalOperator.email}</a></span>}
      </div>}
      <div className="site-footer-bottom">
        <span>© {new Date().getFullYear()} {legalOperator.name || "예?"}. All rights reserved.</span>
        <span className="site-footer-bottom-note">친구와 함께 만드는 작은 게임</span>
      </div>
    </div>
  </footer>;
}
