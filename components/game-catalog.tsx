import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { GameIcon } from "@/components/game-icon";

const games = [
  { id: "mafia", title: "그림 마피아", description: "다른 단어를 받은 친구는 누구?", detail: "그림 · 추리 · 투표" },
  { id: "relay", title: "이어맞추기", description: "함께 그린 한 장, 정답을 맞혀요.", detail: "협동 · 그림 · 정답" },
] as const;

/** One interactive target per card, shared by the home and discovery screens. */
export function GameCatalog() {
  return <div className="app-game-grid">{games.map(game =>
    <Link key={game.id} href={`/games#rooms-${game.id}`} className={`app-game-card app-game-${game.id}`}>
      <div className="app-game-art"><GameIcon name={game.id} size={88} /><ArrowUpRight size={20} aria-hidden="true" /></div>
      <h2>{game.title}</h2><p>{game.description}</p><span>{game.detail} · 3–8명</span>
    </Link>
  )}</div>;
}
