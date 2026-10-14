import { jsonError } from "@/lib/game";

export function socialApiError(context: string, error: unknown) {
  console.error(`${context} failed`, error);
  const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
  if (code === "42P01" || code === "42703") {
    if(context.startsWith("room")||context.startsWith("availability")) return jsonError("게임 DB 업데이트가 필요해요. db/UPDATE_V19.sql 적용 여부를 확인해 주세요.",503);
    return jsonError("친구·알림 데이터베이스가 아직 준비되지 않았어요. 최신 DB 마이그레이션을 확인해 주세요.", 503);
  }
  return jsonError("서버에서 처리하지 못했어요. 잠시 후 다시 시도해 주세요.", 500);
}
