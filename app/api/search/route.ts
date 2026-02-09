import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import type { SearchResult } from "@/lib/types";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const query = searchParams.get("q")?.toLowerCase().trim();
    const limit = Math.min(parseInt(searchParams.get("limit") || "20"), 100);
    const offset = parseInt(searchParams.get("offset") || "0");

    if (!query || query.length < 2) {
      return NextResponse.json(
        { error: "Query must be at least 2 characters" },
        { status: 400 }
      );
    }

    const supabase = createServerClient();

    // Search profiles by username (case-insensitive)
    const { data: profiles, error, count } = await supabase
      .from("profiles")
      .select("*", { count: "exact" })
      .ilike("username", `%${query}%`)
      .order("trust_score", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      throw error;
    }

    const response: SearchResult = {
      profiles: profiles || [],
      total: count || 0,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("Error searching profiles:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
