import { NextResponse } from "next/server";
import { safeNextPath } from "@/lib/auth-path";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");

  if (code && isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) return NextResponse.redirect(new URL(safeNextPath(url.searchParams.get("next")), url.origin));
    } catch (error) {
      console.error("Supabase OAuth callback failed", error);
    }
  }

  return NextResponse.redirect(new URL("/login?error=callback", url.origin));
}
