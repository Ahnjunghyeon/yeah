import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

// Refresh Auth cookies for every page and API that can read the signed-in user.
export const config = { matcher: ["/", "/login", "/account", "/records", "/keeps", "/friends", "/notifications", "/create", "/p/:path*", "/manage/:path*", "/api/questions/:path*", "/api/friends/:path*", "/api/notifications/:path*"] };
