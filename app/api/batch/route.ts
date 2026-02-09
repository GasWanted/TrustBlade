import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const usernames: string[] = body.usernames;

    if (!Array.isArray(usernames) || usernames.length === 0) {
      return NextResponse.json({ error: "usernames array is required" }, { status: 400 });
    }

    // Check for premium batch limit
    const authHeader = request.headers.get("authorization");
    const apiKey = authHeader?.replace("Bearer ", "");
    let batchLimit = 10;

    if (apiKey) {
      const supabaseCheck = createServerClient();
      const { data: keyData } = await supabaseCheck
        .from("api_keys")
        .select("tier, batch_limit")
        .eq("key_hash", apiKey)
        .single();

      if (keyData && (keyData as Record<string, unknown>).tier !== "free") {
        batchLimit = (keyData as Record<string, unknown>).batch_limit as number || 50;
      }
    }

    if (usernames.length > batchLimit) {
      return NextResponse.json(
        { error: `Maximum ${batchLimit} usernames per batch` },
        { status: 400 }
      );
    }

    const cleanUsernames = usernames.map(u => u.trim().toLowerCase()).filter(Boolean);
    const supabase = createServerClient();

    const { data: profiles, error } = await supabase
      .from("profiles")
      .select("*")
      .in("username", cleanUsernames);

    if (error) throw error;

    const profileMap: Record<string, unknown> = {};
    const notFound: string[] = [];

    for (const username of cleanUsernames) {
      const found = (profiles || []).find(p => p.username === username);
      if (found) {
        profileMap[username] = found;
      } else {
        profileMap[username] = null;
        notFound.push(username);
      }
    }

    return NextResponse.json({
      profiles: profileMap,
      found: Object.values(profileMap).filter(Boolean).length,
      not_found: notFound,
    });
  } catch (error) {
    console.error("Error in batch lookup:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
