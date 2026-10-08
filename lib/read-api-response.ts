export async function readApiResponse<T>(response: Response): Promise<T> {
  const body = await response.text();
  let value: { error?: string } & Partial<T> = {};
  if (body) {
    try {
      const parsed: unknown = JSON.parse(body);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) value = parsed as typeof value;
    }
    catch { /* A proxy or an unhandled server error may return HTML. */ }
  }
  if (!response.ok) {
    throw new Error(value.error || `요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요. (${response.status})`);
  }
  if (!body || !Object.keys(value).length) {
    throw new Error("서버 응답이 비어 있어요. 잠시 후 다시 시도해 주세요.");
  }
  return value as T;
}
