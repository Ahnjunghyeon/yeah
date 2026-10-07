import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export async function currentUser() {
  if (!isSupabaseConfigured()) return null;
  try {
    const client = await createClient();
    const { data: { user }, error } = await client.auth.getUser();
    return error ? null : user;
  } catch {
    return null;
  }
}

export function displayName(metadata: Record<string, unknown>) {
  return [metadata.name, metadata.full_name, metadata.nickname, metadata.user_name]
    .find((value): value is string => typeof value === "string" && value.trim().length > 0) ?? "예? 사용자";
}
