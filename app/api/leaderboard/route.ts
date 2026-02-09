import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const minClaims = parseInt(searchParams.get("minClaims") || "1");
    const sort = searchParams.get("sort") || "score";
    const limit = Math.min(parseInt(searchParams.get("limit") || "100"), 200);
    const offset = parseInt(searchParams.get("offset") || "0");

    const supabase = createServerClient();

    let query = supabase
      .from("profiles")
      .select("*", { count: "exact" })
      .gte("total_claims", minClaims);

    // Sort
    if (sort === "claims") {
      query = query.order("total_claims", { ascending: false });
    } else {
      query = query.order("trust_score", { ascending: false });
    }

    query = query.range(offset, offset + limit - 1);

    const { data: profiles, error, count } = await query;

    if (error) throw error;

    // If category filter requested, filter by topic_stats
    let filtered = profiles || [];
    if (category) {
      filtered = filtered.filter(p => {
        const stats = p.topic_stats as Record<string, unknown> | null;
        return stats && stats[category];
      });
    }

    return NextResponse.json({
      profiles: filtered,
      total: category ? filtered.length : (count || 0),
      limit,
      offset,
    });
  } catch (error) {
    console.error("Error fetching leaderboard:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
