import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") || "/";
  const safeNext = next.startsWith("/") ? next : "/";

  if (code) {
    const supabase = await createServerSupabase();
    if (supabase) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(`${origin}${safeNext}`);
      }
      return NextResponse.redirect(`${origin}${safeNext}?error_description=${encodeURIComponent(error.message)}`);
    }
  }

  const errDesc = searchParams.get("error_description") || searchParams.get("error");
  if (errDesc) {
    return NextResponse.redirect(`${origin}${safeNext}?error_description=${encodeURIComponent(errDesc)}`);
  }

  return NextResponse.redirect(`${origin}${safeNext}`);
}
