import { db } from "@/lib/game";

const INITIALS = ["ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];

export function earnedHints(answer: string, attempts: number) {
  const chars = [...new Intl.Segmenter("ko", { granularity: "grapheme" }).segment(answer.replace(/\s/gu, ""))];
  const initials = Array.from(answer, ch => {
    if (/\s/u.test(ch)) return " ";
    const code = ch.codePointAt(0)! - 0xac00;
    return code >= 0 && code <= 11171 ? INITIALS[Math.floor(code / 588)] : "•";
  }).join("");
  return { ...(attempts >= 3 ? { hint3: `띄어쓰기 제외 ${chars.length}글자` } : {}), ...(attempts >= 4 ? { hint4: initials } : {}) };
}

export async function leaderboard(questionId: string, sessionId: string) {
  const rows = await db()`SELECT id,nickname,solved_at FROM sessions WHERE question_id=${questionId} AND solved_at IS NOT NULL ORDER BY solved_at ASC,id ASC LIMIT 5`;
  return rows.map((row, index) => ({ rank: index + 1, nickname: row.nickname || "익명", you: row.id === sessionId }));
}
