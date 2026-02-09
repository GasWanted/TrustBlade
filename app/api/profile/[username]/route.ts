import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import type { ProfileWithClaims } from "@/lib/types";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  try {
    const { username } = await params;
    const supabase = createServerClient();

    // Get profile
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("username", username.toLowerCase())
      .single();

    if (profileError) {
      if (profileError.code === "PGRST116") {
        return NextResponse.json(
          { error: "Profile not found" },
          { status: 404 }
        );
      }
      throw profileError;
    }

    // Get claims with sources
    const { data: claims, error: claimsError } = await supabase
      .from("claims")
      .select(`
        *,
        tweet:tweets(*),
        sources(*)
      `)
      .eq("profile_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(50);

    if (claimsError) {
      throw claimsError;
    }

    const response: ProfileWithClaims = {
      ...profile,
      claims: claims || [],
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("Error fetching profile:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
