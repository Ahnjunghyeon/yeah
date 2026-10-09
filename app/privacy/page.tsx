import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { legalOperator } from "@/lib/legal-config";

export const metadata = { title: "개인정보처리방침 | 예?" };

export default function PrivacyPage() {
  return <div className="app-shell landing-shell">
    <header className="topbar landing-topbar"><Link href="/" className="brand" aria-label="예? 홈"><span className="brand-mark"><img src="/images/yoiyoi-logo.png" alt="" /></span> 예?</Link></header>
    <main className="legal-main screen-content">
      <Link className="account-back" href="/"><ArrowLeft size={17} aria-hidden="true" /> 홈으로</Link>
      <h1>개인정보처리방침</h1>
      <p className="legal-lead">예? 서비스에서 어떤 정보가 사용되는지 안내합니다.</p>
      <aside className="legal-notice">이 문서는 현재 소스를 바탕으로 작성한 운영 초안입니다. 실제 보관기간, 운영자 연락처, 외부 서비스의 처리·이전 조건을 확정한 뒤 정식 처리방침으로 게시해야 합니다.</aside>
      <section className="clay-surface legal-panel"><h2>1. 이용 목적과 처리 항목</h2>
        <ul>
          <li>소셜 로그인: 카카오·네이버 인증을 통한 계정 식별과 로그인 유지. 제공자가 전달한 식별자, 닉네임, 프로필 사진 및 제공된 경우 이메일을 Supabase Auth에서 처리합니다.</li>
          <li>문제 만들기: 문제 종류, 정답, 주제, 힌트, 그림 데이터, 선택적으로 입력한 출제자 이름·메시지, 생성 시각을 저장합니다.</li>
          <li>문제 풀이: 입력한 별명, 답안, 정오답, 시도 횟수, 풀이·정답 시각, 기기별 풀이 식별자를 저장합니다. 로그인한 경우 출제·풀이·킵 기록을 계정 식별자와 연결합니다.</li>
          <li>친구와 알림: 로그인 계정의 식별 번호, 닉네임, 동의한 프로필 사진, 친구 요청·수락 여부, 보낸 문제와 앱 내 알림의 읽음 상태를 저장합니다. 로그인한 사용자는 이름으로 다른 계정을 검색하고 프로필 사진 및 구분용 번호 일부를 볼 수 있습니다. 로그인한 정답자의 이름과 사진은 순위에 표시될 수 있습니다.</li>
        </ul>
      </section>
      <section className="clay-surface legal-panel"><h2>2. 공유 링크와 공개 범위</h2>
        <p>플레이 링크를 받은 사람은 문제의 주제·힌트·그림 등을 볼 수 있습니다. 순위에는 정답자의 별명과 시도 횟수가 표시될 수 있습니다. 출제자가 공개한 이름·메시지도 게임 결과에 표시될 수 있으므로 타인의 개인정보나 민감한 내용을 입력하지 마세요.</p>
      </section>
      <section className="clay-surface legal-panel"><h2>3. 보관·삭제</h2>
        <p>내 기록에서 로그인 상태로 만든 문제를 삭제하면 해당 문제, 풀이, 킵 연결, 친구에게 보낸 문제 기록 및 관련 알림이 삭제됩니다. 킵 보관함에서 해제하면 킵 연결만 삭제됩니다. 현재 소스에는 계정 데이터의 자동 삭제 기간과 계정 삭제 기능이 구현되어 있지 않습니다. 운영을 시작하기 전에 보관기간, 삭제 요청 절차, 백업 삭제 방식 등을 확정하여 기재해야 합니다.</p>
      </section>
      <section className="clay-surface legal-panel"><h2>4. 브라우저 저장과 외부 서비스</h2>
        <p>로그인 상태를 위해 인증 쿠키를 사용합니다. 브라우저 저장소에는 문제별 풀이 식별자, 최근 사용 색상, 입력한 별명, 알림 숫자·모션 설정 등이 저장될 수 있습니다. 서비스는 Supabase를 로그인 및 데이터 저장에, Vercel을 앱 배포에 사용하고, 글꼴 표시를 위해 외부 CDN에 요청합니다. 접속 기록 등 인프라 처리 항목과 위탁·국외 이전 여부는 운영 계약을 확인한 뒤 구체적으로 안내해야 합니다.</p>
      </section>
      <section className="clay-surface legal-panel"><h2>5. 이용자의 권리와 문의</h2>
        <p>본인 정보의 열람·정정·삭제·처리정지 등을 요청할 수 있습니다. {legalOperator.email ? <>개인정보 문의: <a href={`mailto:${legalOperator.email}`}>{legalOperator.email}</a>.</> : <>요청을 접수할 실제 운영자 이메일이 아직 등록되지 않았습니다. 정식 공개 전에 반드시 연락처와 처리 절차를 추가해야 합니다.</>}</p>
        {legalOperator.name && <p>운영자: {legalOperator.name}</p>}
      </section>
    </main>
  </div>;
}
