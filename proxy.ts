import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

// Page middleware refreshes cookies; high-frequency room APIs verify claims in their own server client.
export const config = { matcher: ["/", "/login", "/account", "/records", "/keeps", "/friends", "/notifications", "/create", "/rooms/:path*", "/p/:path*", "/manage/:path*", "/api/questions/:path*", "/api/friends/:path*", "/api/notifications/:path*"] };
