import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createServerClient();

    // Get recent claims with profile info
    const { data: claims, error } = await supabase
      .from("claims")
      .select(`
        id,
        claim_text,
        verdict,
        confidence,
        explanation,
        created_at,
        profiles:profile_id (
          username,
          display_name,
          avatar_url,
          trust_grade
        )
      `)
      .order("created_at", { ascending: false })
      .limit(10);

    if (error) {
      console.error("Error fetching recent checks:", error);
      return NextResponse.json(
        { error: "Failed to fetch recent checks" },
        { status: 500 }
      );
    }

    return NextResponse.json(claims || []);
  } catch (error) {
    console.error("Error in recent-checks API:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
