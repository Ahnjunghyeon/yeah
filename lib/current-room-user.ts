import { cache } from "react";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

// Room routes only need a verified user ID. getClaims can verify an
// asymmetric JWT against cached signing keys instead of fetching the full
// Auth user record for every room state change.
export const currentRoomUserId = cache(async (): Promise<string | null> => {
  if (!isSupabaseConfigured()) return null;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getClaims();
    return !error && typeof data?.claims?.sub === "string" ? data.claims.sub : null;
  } catch {
    return null;
  }
});
