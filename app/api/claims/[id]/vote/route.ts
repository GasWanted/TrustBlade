import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: claimId } = await params;
    const body = await request.json();
    const { userId, voteType } = body;

    if (!userId || !voteType) {
      return NextResponse.json(
        { error: "userId and voteType are required" },
        { status: 400 }
      );
    }

    if (!["upvote", "downvote"].includes(voteType)) {
      return NextResponse.json(
        { error: "voteType must be 'upvote' or 'downvote'" },
        { status: 400 }
      );
    }

    const supabase = createServerClient();

    // Check if user already voted
    const { data: existingVote } = await supabase
      .from("claim_votes")
      .select("*")
      .eq("claim_id", claimId)
      .eq("user_id", userId)
      .single();

    if (existingVote) {
      if (existingVote.vote_type === voteType) {
        // Same vote - remove it (toggle off)
        const { error } = await supabase
          .from("claim_votes")
          .delete()
          .eq("id", existingVote.id);

        if (error) throw error;

        return NextResponse.json({ action: "removed", voteType: null });
      } else {
        // Different vote - update it
        const { error } = await supabase
          .from("claim_votes")
          .update({ vote_type: voteType })
          .eq("id", existingVote.id);

        if (error) throw error;

        return NextResponse.json({ action: "changed", voteType });
      }
    } else {
      // New vote
      const { error } = await supabase.from("claim_votes").insert({
        claim_id: claimId,
        user_id: userId,
        vote_type: voteType,
      });

      if (error) throw error;

      return NextResponse.json({ action: "added", voteType });
    }
  } catch (error) {
    console.error("Vote error:", error);
    return NextResponse.json(
      { error: "Failed to process vote" },
      { status: 500 }
    );
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: claimId } = await params;
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");

    const supabase = createServerClient();

    // Get vote counts
    const { data: claim } = await supabase
      .from("claims")
      .select("upvotes, downvotes")
      .eq("id", claimId)
      .single();

    let userVote = null;
    if (userId) {
      const { data: vote } = await supabase
        .from("claim_votes")
        .select("vote_type")
        .eq("claim_id", claimId)
        .eq("user_id", userId)
        .single();

      userVote = vote?.vote_type || null;
    }

    return NextResponse.json({
      upvotes: claim?.upvotes || 0,
      downvotes: claim?.downvotes || 0,
      userVote,
    });
  } catch (error) {
    console.error("Get votes error:", error);
    return NextResponse.json(
      { error: "Failed to get votes" },
      { status: 500 }
    );
  }
}
