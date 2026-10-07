const INITIALS = ["ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];

export function earnedHints(answer: string, attempts: number) {
  const chars = [...new Intl.Segmenter("ko", { granularity: "grapheme" }).segment(answer.replace(/\s/gu, ""))]
    .map(({ segment }) => segment);
  const count = Math.max(1, Math.ceil(chars.length * 0.3));
  const initials = chars.map((ch, index) => {
    if (index >= count) return "·";
    const code = ch.codePointAt(0)! - 0xac00;
    return code >= 0 && code <= 11171 ? INITIALS[Math.floor(code / 588)] : ch;
  }).join("");
  return {
    ...(attempts >= 1 ? { hint2: `띄어쓰기 제외 ${chars.length}글자` } : {}),
    ...(attempts >= 2 ? { hint3: initials } : {}),
  };
}
