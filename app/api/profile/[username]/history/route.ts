import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  try {
    const { username } = await params;
    const supabase = createServerClient();
    const { searchParams } = new URL(request.url);
    const period = searchParams.get("period") || "30d";

    // Get profile
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("username", username.toLowerCase())
      .single();

    if (profileError || !profile) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    }

    // Calculate date filter
    let daysBack: number;
    switch (period) {
      case "90d": daysBack = 90; break;
      case "1y": daysBack = 365; break;
      case "all": daysBack = 3650; break;
      default: daysBack = 30;
    }

    const since = new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000).toISOString();

    const { data: history, error } = await supabase
      .from("score_history")
      .select("*")
      .eq("profile_id", profile.id)
      .gte("recorded_at", since)
      .order("recorded_at", { ascending: true });

    if (error) throw error;

    return NextResponse.json(history || []);
  } catch (error) {
    console.error("Error fetching score history:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
