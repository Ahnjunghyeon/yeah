import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const url = new URL(request.url);
  if (request.headers.get("origin") !== url.origin) return new Response("Forbidden", { status: 403 });
  if (!isSupabaseConfigured()) return NextResponse.redirect(new URL("/", url.origin), 303);

  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) return NextResponse.redirect(new URL("/account?error=logout", url.origin), 303);
  return NextResponse.redirect(new URL("/", url.origin), 303);
}
