import type { Stroke } from "@/lib/game";

// Small geometric sketches are deliberately generated on the server. They exercise
// the same stroke payload, private art broadcast, and persisted drawing as a player.
export function testBotStrokes(word: string, seat: number, previous: Stroke[] = []): Stroke[] {
  const offset = (Array.from(word).reduce((n, c) => n + c.codePointAt(0)!, 0) % 5) * .025;
  const color = ["#8563c9", "#e99167", "#499e86", "#c66b9a"][seat % 4];
  const circle = Array.from({ length: 17 }, (_, i) => {
    const a = i * Math.PI / 8;
    return [Math.max(.04, Math.min(.96, .35 + offset + Math.cos(a) * .15 + seat * .08)),
      Math.max(.04, Math.min(.96, .4 + Math.sin(a) * .18 + seat * .05))] as [number, number];
  });
  const lines: Stroke[] = [
    { color, width: 5, style: "pen", points: circle },
    { color, width: 4, style: "pen", points: [[.2 + offset, .7], [.42 + offset, .62], [.64 + offset, .72]] },
    { color, width: 4, style: "pen", points: [[.58, .23 + seat * .06], [.72, .16 + seat * .06], [.8, .27 + seat * .06]] },
  ];
  return [...previous, ...lines.slice(0, Math.max(1, Math.min(3, 100 - previous.length)))];
}
