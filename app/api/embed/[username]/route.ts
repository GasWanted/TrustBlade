import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  try {
    const { username } = await params;
    const supabase = createServerClient();

    const { data: profile, error } = await supabase
      .from("profiles")
      .select("username, display_name, avatar_url, trust_score, trust_grade, total_claims, true_count, false_count, misleading_count")
      .eq("username", username.toLowerCase())
      .single();

    if (error || !profile) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    }

    const response = NextResponse.json(profile);

    // CORS headers for embedding
    response.headers.set("Access-Control-Allow-Origin", "*");
    response.headers.set("Access-Control-Allow-Methods", "GET");
    response.headers.set("Cache-Control", "public, max-age=300, s-maxage=600");

    return response;
  } catch (error) {
    console.error("Error fetching embed data:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
