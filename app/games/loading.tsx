import { SubpageHeader } from "@/components/subpage-header";

export default function GamesLoading() {
  return <div className="app-shell landing-shell mafia-shell"><SubpageHeader backHref="/" backLabel="홈" /><main className="mafia-main screen-content game-discovery game-discovery-loading" role="status" aria-label="게임을 불러오는 중"><div className="game-loading-line" /><div className="game-loading-line short" /><div className="game-discovery-grid"><div className="game-loading-card" /><div className="game-loading-card" /></div><span className="sr-only">게임 목록을 불러오고 있어요.</span></main></div>;
}
