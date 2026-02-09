import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  try {
    const { username } = await params;
    const supabase = createServerClient();

    // Get profile with topic_stats
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, topic_stats")
      .eq("username", username.toLowerCase())
      .single();

    if (profileError || !profile) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    }

    // If topic_stats is populated, return it
    if (profile.topic_stats && Object.keys(profile.topic_stats).length > 0) {
      return NextResponse.json(profile.topic_stats);
    }

    // Compute on-the-fly from claims
    const { data: claims, error } = await supabase
      .from("claims")
      .select("verdict, category")
      .eq("profile_id", profile.id);

    if (error) throw error;

    const stats: Record<string, { total: number; true: number; false: number; misleading: number; unverifiable: number; accuracy: number }> = {};

    for (const claim of claims || []) {
      const cat = claim.category || "Uncategorized";
      if (!stats[cat]) {
        stats[cat] = { total: 0, true: 0, false: 0, misleading: 0, unverifiable: 0, accuracy: 0 };
      }
      stats[cat].total++;
      if (claim.verdict === "TRUE") stats[cat].true++;
      else if (claim.verdict === "FALSE") stats[cat].false++;
      else if (claim.verdict === "MISLEADING") stats[cat].misleading++;
      else stats[cat].unverifiable++;
    }

    // Calculate accuracy
    for (const cat of Object.keys(stats)) {
      stats[cat].accuracy = stats[cat].total > 0
        ? Math.round((stats[cat].true / stats[cat].total) * 1000) / 10
        : 0;
    }

    // Cache it in the profile
    await supabase
      .from("profiles")
      .update({ topic_stats: stats })
      .eq("id", profile.id);

    return NextResponse.json(stats);
  } catch (error) {
    console.error("Error fetching topic stats:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
