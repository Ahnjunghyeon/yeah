import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

// Game API requests keep using the existing direct PostgreSQL flow.
export const config = { matcher: ["/", "/login", "/account"] };
