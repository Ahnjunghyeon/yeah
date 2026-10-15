import { SubpageHeader } from "@/components/subpage-header";

export default function RoomsLoading() {
  return <div className="app-shell landing-shell mafia-shell">
    <SubpageHeader backHref="/games" backLabel="게임 찾기" />
    <main className="mafia-main screen-content">
      <section className="clay-surface mafia-panel room-loading" role="status" aria-live="polite">
        <div className="room-loading-icon" aria-hidden="true" />
        <div><h1>방을 준비하고 있어요</h1><p>잠시만 기다려 주세요.</p></div>
      </section>
      <div className="room-loading-seats" aria-hidden="true"><i /><i /><i /><i /></div>
    </main>
  </div>;
}
