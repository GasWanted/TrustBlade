import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import { calculateKarmaWeight } from "@/lib/karma/calculate";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = createServerClient();

    const { data: verdicts, error } = await supabase
      .from("human_verdicts")
      .select(`
        *,
        fact_checker:fact_checker_id (
          display_name,
          avatar_url,
          rank_title,
          karma_score
        )
      `)
      .eq("claim_id", id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return NextResponse.json({ verdicts: verdicts || [] });
  } catch (error) {
    console.error("Error fetching human verdicts:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: claimId } = await params;
    const body = await request.json();
    const { userId, verdict, confidence, reasoning } = body;

    if (!userId || !verdict || confidence === undefined) {
      return NextResponse.json(
        { error: "userId, verdict, and confidence are required" },
        { status: 400 }
      );
    }

    if (!["TRUE", "FALSE", "MISLEADING", "UNVERIFIABLE"].includes(verdict)) {
      return NextResponse.json({ error: "Invalid verdict" }, { status: 400 });
    }

    if (confidence < 0 || confidence > 1) {
      return NextResponse.json({ error: "Confidence must be between 0 and 1" }, { status: 400 });
    }

    const supabase = createServerClient();

    // Get fact-checker profile
    const { data: factChecker } = await supabase
      .from("fact_checkers")
      .select("id, karma_score, rank_title")
      .eq("user_id", userId)
      .single();

    if (!factChecker) {
      return NextResponse.json({ error: "Fact-checker profile not found" }, { status: 404 });
    }

    // Get the claim's AI verdict
    const { data: claim } = await supabase
      .from("claims")
      .select("verdict, confidence")
      .eq("id", claimId)
      .single();

    if (!claim) {
      return NextResponse.json({ error: "Claim not found" }, { status: 404 });
    }

    const agreesWithAi = verdict === claim.verdict;
    const karmaWeight = calculateKarmaWeight(factChecker.karma_score || 0);

    // Upsert human verdict
    const { data: humanVerdict, error: verdictError } = await supabase
      .from("human_verdicts")
      .upsert(
        {
          claim_id: claimId,
          fact_checker_id: factChecker.id,
          verdict,
          confidence,
          reasoning: reasoning || null,
          agrees_with_ai: agreesWithAi,
          karma_weight: karmaWeight,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "claim_id,fact_checker_id" }
      )
      .select()
      .single();

    if (verdictError) throw verdictError;

    // Calculate community verdict via RPC
    await supabase.rpc("calculate_community_verdict", { p_claim_id: claimId });

    // Award points
    await supabase.rpc("award_points", {
      p_fact_checker_id: factChecker.id,
      p_action: "human_verdict",
    });

    // Award agreement bonus
    const bonusAction = agreesWithAi ? "human_verdict_agree_ai" : "human_verdict_disagree_ai";
    await supabase.rpc("award_points", {
      p_fact_checker_id: factChecker.id,
      p_action: bonusAction,
    });

    // Recalculate karma
    await supabase.rpc("calculate_karma_score", {
      p_fact_checker_id: factChecker.id,
    });

    return NextResponse.json({
      success: true,
      verdict: humanVerdict,
      agrees_with_ai: agreesWithAi,
    });
  } catch (error) {
    console.error("Error submitting human verdict:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
