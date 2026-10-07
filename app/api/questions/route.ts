import { db, hashToken, jsonError, normalizeAnswer, randomToken, safeStrokes } from "@/lib/game";
import { currentUser } from "@/lib/current-user";

export const runtime = "nodejs";
export const preferredRegion = "icn1";

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length")) > 128_000) return jsonError("그림 데이터가 너무 커요.", 413);
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return jsonError("입력 내용을 확인해 주세요."); }
  const type = body.type;
  const answer = typeof body.answer === "string" ? body.answer.trim() : "";
  const topic = typeof body.topic === "string" ? body.topic.trim() : "";
  const hint = typeof body.hint === "string" ? body.hint.trim() : "";
  const creator = typeof body.creator === "string" ? body.creator.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const anonymous = body.anonymous === true;
  const drawingAspect = typeof body.drawingAspect === "number" ? body.drawingAspect : 500 / 340;
  if (type !== "word" && type !== "drawing") return jsonError("게임 종류를 선택해 주세요.");
  if (!answer || answer.length > 40 || !normalizeAnswer(answer)) return jsonError("정답을 40자 이내로 입력해 주세요.");
  if ((type === "word" && !topic) || topic.length > 60) return jsonError("주제를 60자 이내로 입력해 주세요.");
  if (topic && normalizeAnswer(topic) === normalizeAnswer(answer)) return jsonError("주제가 정답을 그대로 알려주고 있어요. 조금 넓게 적어 주세요.");
  if (!hint || hint.length > 100) return jsonError("첫 번째 힌트를 100자 이내로 입력해 주세요.");
  if (creator.length > 24 || message.length > 160) return jsonError("입력 글자 수를 확인해 주세요.");
  const strokes = type === "drawing" ? safeStrokes(body.drawing) : [];
  if (type === "drawing" && (!strokes || strokes.length === 0)) return jsonError("그림을 그려 주세요.");
  if (type === "drawing" && (!Number.isFinite(drawingAspect) || drawingAspect < .3 || drawingAspect > 6)) return jsonError("그림 크기를 확인해 주세요.");

  const id = randomToken(9);
  const token = randomToken(24);
  const now = Date.now();
  const user = await currentUser();
  await db()`INSERT INTO questions
    (id,type,answer,answer_normalized,topic,hint,drawing,drawing_aspect,creator,anonymous,message,manage_hash,created_at,user_id)
    VALUES (${id},${type},${answer},${normalizeAnswer(answer)},${topic},${hint},${type === "drawing" ? JSON.stringify(strokes) : null},${drawingAspect},${creator},${anonymous},${message},${await hashToken(token)},${now},${user?.id ?? null})`;
  const origin = new URL(request.url).origin;
  return Response.json({ id, playUrl: `${origin}/p/${id}`, manageUrl: `${origin}/manage/${id}#${token}` }, { status: 201 });
}
