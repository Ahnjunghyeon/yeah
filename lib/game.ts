import { getDb } from "@/db";

export type Point = [number, number];
export type BrushStyle = "pen" | "marker" | "highlighter" | "dashed" | "eraser";
export type Stroke = { color: string; width: number; points: Point[]; style?: BrushStyle; pressures?: number[] };
export type GameType = "word" | "drawing";

export function normalizeAnswer(value: string) {
  return value.normalize("NFKC").trim().toLocaleLowerCase("ko-KR").replace(/[\s\p{P}\p{S}]/gu, "");
}

export function randomToken(bytes = 18) {
  const buffer = new Uint8Array(bytes);
  crypto.getRandomValues(buffer);
  return Array.from(buffer, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function hashToken(token: string) {
  const bytes = new TextEncoder().encode(token);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export const db = getDb;

export function jsonError(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

export function safeStrokes(input: unknown): Stroke[] | null {
  if (!Array.isArray(input) || input.length > 100) return null;
  let count = 0;
  const valid = input.every((stroke) => {
    if (!stroke || !Array.isArray(stroke.points) || stroke.points.length > 400 || !/^#[0-9a-f]{6}$/i.test(stroke.color) || !Number.isFinite(stroke.width) || stroke.width < 1 || stroke.width > 32) return false;
    if (stroke.style !== undefined && !["pen", "marker", "highlighter", "dashed", "eraser"].includes(stroke.style)) return false;
    if (stroke.pressures !== undefined && (!Array.isArray(stroke.pressures) || stroke.pressures.length !== stroke.points.length || stroke.pressures.some((p: unknown) => typeof p !== "number" || !Number.isFinite(p) || p < 0 || p > 1))) return false;
    count += stroke.points.length;
    return stroke.points.every((point: unknown) => Array.isArray(point) && point.length === 2 && point.every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1));
  });
  return valid && count <= 3000 ? input as Stroke[] : null;
}
