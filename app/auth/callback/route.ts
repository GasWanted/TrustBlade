import { createServerClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");

  if (code) {
    const supabase = createServerClient();

    // Exchange code for session
    const { data: { user }, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && user) {
      // Get or create fact-checker profile
      const { data: existingChecker } = await supabase
        .from("fact_checkers")
        .select("id")
        .eq("user_id", user.id)
        .single();

      if (!existingChecker) {
        // Create new fact-checker
        await supabase.from("fact_checkers").insert({
          user_id: user.id,
          email: user.email,
          display_name: user.user_metadata?.full_name || user.user_metadata?.name,
          avatar_url: user.user_metadata?.avatar_url || user.user_metadata?.picture,
        });

        // Award first-time bonus will happen on first submission
      }
    }
  }

  // Redirect to the home page or dashboard
  return NextResponse.redirect(new URL("/feed", requestUrl.origin));
}
