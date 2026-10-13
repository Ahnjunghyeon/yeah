import Link from "next/link";
import { legalOperator } from "@/lib/legal-config";
import { SubpageHeader } from "@/components/subpage-header";

export const metadata = { title: "이용약관 | 예?" };

export default function TermsPage() {
  return <div className="app-shell landing-shell">
    <SubpageHeader backHref="/" backLabel="홈" />
    <main className="legal-main screen-content">
      <h1>이용약관</h1>
      <p className="legal-lead">친구와 안전하고 즐겁게 문제를 주고받기 위한 기본 안내입니다.</p>
      <aside className="legal-notice">이 문서는 운영 형태와 연락처가 확정되기 전의 초안입니다. 정식 공개 전에 실제 운영 정책 및 법률 검토를 반영해야 합니다.</aside>
      <section className="clay-surface legal-panel"><h2>1. 서비스 이용</h2>
        <p>예?는 단어 또는 그림 문제를 만들고 링크로 공유해 친구가 맞히거나, 회원들이 같은 방에서 그림 이어맞추기·그림 마피아를 하는 서비스입니다. 기존 문제의 생성과 풀이는 로그인 없이도 가능하며, 회원 게임방 만들기·참여·준비·플레이에는 로그인이 필요합니다. 문제 풀이 도전은 문제마다 최대 5회, 로그인 계정의 킵 보관함은 최대 5개입니다.</p>
      </section>
      <section className="clay-surface legal-panel"><h2>2. 회원 게임방 규칙</h2>
        <p>방장은 그림 이어맞추기 또는 그림 마피아를 선택하고 전체방·친구방을 설정합니다. 전체방은 모든 회원이 참여할 수 있고 친구방은 수락된 친구 관계의 회원만 볼 수 있고 참여할 수 있습니다. 방장은 수락된 친구에게 방 초대 알림을 보낼 수 있습니다. 방당 3~8명이 모여 모두 준비 완료해야 방장이 시작할 수 있습니다. 한 계정은 게임 종류별로 진행 중인 방을 최대 두 개 만들 수 있습니다. 방장은 방을 닫을 수 있고, 회원은 시작 전에 방에서 나갈 수 있습니다. 대기·진행 중인 방은 마지막 시작 기준 24시간 후, 종료된 방은 종료 30분 후 접근할 수 없으며 방장은 진행 중이나 종료 후에도 직접 닫을 수 있습니다. 게임이 끝나면 각 참가자가 같은 화면에서 다음 판을 준비하고, 모두 준비되면 방장이 바로 시작할 수 있습니다. 다음 판을 시작하면 이전 판의 그림·투표·결과는 삭제됩니다.</p>
        <p>그림 마피아는 한 명만 다른 단어를 받고 각자 90초 안에 그림을 제출합니다. 다음 90초 동안 본인을 제외한 한 명에게 투표합니다. 마피아가 단독 최다 득표면 친구들 승리, 동점·무투표 등 다른 결과는 마피아 승리입니다. 그림 이어맞추기는 첫 판에 무작위로 고른 한 명이 마지막에 정답을 맞히고, 나머지는 같은 제시어로 한 그림을 차례로 완성합니다. 정답자는 진행 중인 그림을 볼 수 있지만 제시어는 받지 않습니다. 같은 참가자들과 다음 판을 시작하면 정답자 역할이 참가 순서대로 돌아갑니다. 그림 차례는 각 20초, 마지막 정답 차례는 60초이며 미제출 차례는 기한이 끝나면 넘어갑니다. 정답을 기다리는 동안 그림 담당자끼리 짧은 채팅을 할 수 있습니다. 정답이면 맞힌 참가자 100점과 그림 담당자 총 100점을 나눠 결과 화면에 표시합니다.</p>
      </section>
      <section className="clay-surface legal-panel"><h2>3. 이용자가 작성한 내용</h2>
        <p>출제자와 풀이자는 자신이 올린 답안·그림·메시지·별명에 관해 필요한 권리를 갖고 있어야 합니다. 타인의 개인정보, 권리를 침해하는 내용, 불법·유해한 내용이나 괴롭힘을 위한 내용을 입력하거나 공유해서는 안 됩니다. 공유 링크를 가진 사람은 문제 내용을 볼 수 있으니 비공개 정보는 작성하지 마세요.</p>
      </section>
      <section className="clay-surface legal-panel"><h2>4. 계정·기록과 운영</h2>
        <p>로그인한 상태에서 만든 문제와 풀이 기록만 계정에 연결됩니다. 킵 해제는 원본 문제 삭제와 다릅니다. 이용자의 권리 침해 신고나 법령 위반 사실이 확인되면 관련 법령과 운영 정책에 따라 필요한 조치를 할 수 있습니다. 서비스 기능이나 내용이 변경되면 적절한 방법으로 안내합니다.</p>
      </section>
      <section className="clay-surface legal-panel"><h2>5. 서비스 제한 및 책임</h2>
        <p>점검이나 장애로 서비스를 일시적으로 이용하지 못할 수 있습니다. 이용자의 권리와 운영자의 책임은 적용 법령에 따릅니다. 이 안내는 법령상 인정되는 권리나 책임을 배제하지 않습니다.</p>
      </section>
      <section className="clay-surface legal-panel"><h2>6. 운영자 정보</h2>
        <p>{legalOperator.name || "운영자 정보 등록 전"}{legalOperator.email ? <> · <a href={`mailto:${legalOperator.email}`}>{legalOperator.email}</a></> : " · 정식 공개 전 연락처 등록 필요"}</p>
        <p>개인정보 처리에 관한 내용은 <Link href="/privacy">개인정보처리방침</Link>을 확인해 주세요.</p>
      </section>
    </main>
  </div>;
}
