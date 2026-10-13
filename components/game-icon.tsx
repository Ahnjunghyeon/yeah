import Image from "next/image";

type IconName = "mafia" | "relay" | "drawing" | "word";

const icons: Record<IconName, string> = {
  mafia: "/images/game-mafia.png",
  relay: "/images/game-relay.png",
  drawing: "/images/quiz-drawing.png",
  word: "/images/quiz-word.png",
};

export function GameIcon({ name, size = 48 }: { name: IconName; size?: number }) {
  return <Image className="game-icon-image" src={icons[name]} alt="" width={size} height={size} />;
}
