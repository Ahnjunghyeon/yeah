import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { legalOperator } from "@/lib/legal-config";

export const metadata = { title: "이용약관 | 예?" };

export default function TermsPage() {
  return <div className="app-shell landing-shell">
    <header className="topbar landing-topbar"><Link href="/" className="brand" aria-label="예? 홈"><span className="brand-mark"><img src="/images/yoiyoi-logo.png" alt="" /></span> 예?</Link></header>
    <main className="legal-main screen-content">
      <Link className="account-back" href="/"><ArrowLeft size={17} aria-hidden="true" /> 홈으로</Link>
      <h1>이용약관</h1>
      <p className="legal-lead">친구와 안전하고 즐겁게 문제를 주고받기 위한 기본 안내입니다.</p>
      <aside className="legal-notice">이 문서는 운영 형태와 연락처가 확정되기 전의 초안입니다. 정식 공개 전에 실제 운영 정책 및 법률 검토를 반영해야 합니다.</aside>
      <section className="clay-surface legal-panel"><h2>1. 서비스 이용</h2>
        <p>예?는 단어 또는 그림 문제를 만들고 링크로 공유해 친구가 맞히는 서비스입니다. 로그인 없이도 문제 생성과 풀이가 가능하며, 소셜 로그인 시 기록과 킵 보관함을 이용할 수 있습니다. 문제 풀이 도전은 문제마다 최대 5회, 로그인 계정의 킵 보관함은 최대 5개입니다.</p>
      </section>
      <section className="clay-surface legal-panel"><h2>2. 이용자가 작성한 내용</h2>
        <p>출제자와 풀이자는 자신이 올린 답안·그림·메시지·별명에 관해 필요한 권리를 갖고 있어야 합니다. 타인의 개인정보, 권리를 침해하는 내용, 불법·유해한 내용이나 괴롭힘을 위한 내용을 입력하거나 공유해서는 안 됩니다. 공유 링크를 가진 사람은 문제 내용을 볼 수 있으니 비공개 정보는 작성하지 마세요.</p>
      </section>
      <section className="clay-surface legal-panel"><h2>3. 계정·기록과 운영</h2>
        <p>로그인한 상태에서 만든 문제와 풀이 기록만 계정에 연결됩니다. 킵 해제는 원본 문제 삭제와 다릅니다. 이용자의 권리 침해 신고나 법령 위반 사실이 확인되면 관련 법령과 운영 정책에 따라 필요한 조치를 할 수 있습니다. 서비스 기능이나 내용이 변경되면 적절한 방법으로 안내합니다.</p>
      </section>
      <section className="clay-surface legal-panel"><h2>4. 서비스 제한 및 책임</h2>
        <p>점검이나 장애로 서비스를 일시적으로 이용하지 못할 수 있습니다. 이용자의 권리와 운영자의 책임은 적용 법령에 따릅니다. 이 안내는 법령상 인정되는 권리나 책임을 배제하지 않습니다.</p>
      </section>
      <section className="clay-surface legal-panel"><h2>5. 운영자 정보</h2>
        <p>{legalOperator.name || "운영자 정보 등록 전"}{legalOperator.email ? <> · <a href={`mailto:${legalOperator.email}`}>{legalOperator.email}</a></> : " · 정식 공개 전 연락처 등록 필요"}</p>
        <p>개인정보 처리에 관한 내용은 <Link href="/privacy">개인정보처리방침</Link>을 확인해 주세요.</p>
      </section>
    </main>
  </div>;
}
