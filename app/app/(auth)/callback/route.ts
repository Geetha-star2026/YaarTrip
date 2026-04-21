import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// L-20: Allowed redirect paths to prevent open redirect attacks
const ALLOWED_PATHS = ["/create", "/trip", "/trips"];

function isValidRedirect(path: string): boolean {
  if (!path.startsWith("/")) return false;
  if (path.startsWith("//")) return false;
  return ALLOWED_PATHS.some((allowed) => path.startsWith(allowed));
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const rawRedirect = searchParams.get("redirect") || "/trips";
  const redirect = isValidRedirect(rawRedirect) ? rawRedirect : "/trips";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${redirect}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_failed`);
}
