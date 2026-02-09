import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const sort = searchParams.get("sort") || "newest"; // newest, top, controversial
    const offset = (page - 1) * limit;

    const supabase = createServerClient();

    let query = supabase
      .from("claims")
      .select(`
        id,
        claim_text,
        verdict,
        confidence,
        explanation,
        upvotes,
        downvotes,
        comment_count,
        community_verdict,
        community_confidence,
        community_verdict_count,
        needs_human_review,
        created_at,
        profiles:profile_id (
          username,
          display_name,
          avatar_url,
          trust_grade,
          trust_score
        ),
        tweets:tweet_id (
          tweet_id,
          text
        )
      `)
      .range(offset, offset + limit - 1);

    // Apply sorting
    if (sort === "top") {
      query = query.order("upvotes", { ascending: false });
    } else if (sort === "controversial") {
      // Most discussed (upvotes + downvotes)
      query = query.order("downvotes", { ascending: false });
    } else {
      query = query.order("created_at", { ascending: false });
    }

    const { data: claims, error } = await query;

    if (error) {
      console.error("Error fetching feed:", error.message, error.details, error.hint);
      return NextResponse.json(
        { error: error.message, details: error.details, hint: error.hint },
        { status: 500 }
      );
    }

    // Get total count for pagination
    const { count } = await supabase
      .from("claims")
      .select("*", { count: "exact", head: true });

    return NextResponse.json({
      claims: claims || [],
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / limit),
      },
    });
  } catch (error) {
    console.error("Feed error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
