import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import { factCheckTweet } from "@/lib/gemini/fact-check";
import { checkEligibility, formatEligibilityMessage, type AccountMetrics } from "@/lib/eligibility";
import type { FactCheckRequest, FactCheckResponse, Profile, TweetType } from "@/lib/types";

interface ExtendedFactCheckRequest extends FactCheckRequest {
  // Tweet type info
  tweet_type?: TweetType;
  quoted_tweet_id?: string;
  reply_to_tweet_id?: string;
  reply_to_user_id?: string;
  original_author_username?: string;
  // Profile metrics (for eligibility check on new profiles)
  followers_count?: number;
  tweet_count?: number;
  account_created_at?: string;
  is_verified?: boolean;
  // Skip eligibility check (for testing)
  skip_eligibility?: boolean;
}

export async function POST(request: NextRequest) {
  try {
    const body: ExtendedFactCheckRequest = await request.json();

    if (!body.tweet_text || !body.username) {
      return NextResponse.json(
        { error: "tweet_text and username are required" },
        { status: 400 }
      );
    }

    const supabase = createServerClient();
    const username = body.username.toLowerCase().replace("@", "");

    // Get or create profile
    let profile: Profile | null = null;

    const { data: existingProfile, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("username", username)
      .single();

    if (profileError?.code === "PGRST116") {
      // Profile doesn't exist, create it
      const { data: newProfile, error: insertError } = await supabase
        .from("profiles")
        .insert({
          username,
          display_name: body.username,
          followers_count: body.followers_count || 0,
          tweet_count: body.tweet_count || 0,
          account_created_at: body.account_created_at || null,
          is_verified: body.is_verified || false,
        })
        .select()
        .single();

      if (insertError) {
        throw insertError;
      }
      profile = newProfile;
    } else if (profileError) {
      throw profileError;
    } else {
      profile = existingProfile!;

      // Update profile metrics if provided
      if (body.followers_count || body.tweet_count || body.account_created_at) {
        await supabase
          .from("profiles")
          .update({
            ...(body.followers_count && { followers_count: body.followers_count }),
            ...(body.tweet_count && { tweet_count: body.tweet_count }),
            ...(body.account_created_at && { account_created_at: body.account_created_at }),
            ...(body.is_verified !== undefined && { is_verified: body.is_verified }),
          })
          .eq("id", profile!.id);
      }
    }

    // At this point profile is guaranteed to be non-null
    if (!profile) {
      throw new Error("Profile creation failed");
    }

    // Check eligibility (unless skipped for testing)
    if (!body.skip_eligibility) {
      const metrics: AccountMetrics = {
        followers_count: body.followers_count || profile.followers_count || 0,
        account_created_at: body.account_created_at || profile.account_created_at || profile.created_at,
        tweet_count: body.tweet_count || profile.tweet_count || 0,
        is_verified: body.is_verified ?? profile.is_verified ?? false,
      };

      const eligibility = checkEligibility(metrics);

      // Update eligibility status
      await supabase
        .from("profiles")
        .update({
          is_eligible: eligibility.eligible,
          eligibility_checked_at: new Date().toISOString(),
        })
        .eq("id", profile.id);

      if (!eligibility.eligible) {
        return NextResponse.json({
          success: false,
          eligible: false,
          message: formatEligibilityMessage(eligibility),
          reasons: eligibility.reasons,
          details: eligibility.metrics,
          profile: {
            username: profile.username,
            followers_count: metrics.followers_count,
            tweet_count: metrics.tweet_count,
          },
        });
      }
    }

    // Determine tweet type
    const tweetType: TweetType = body.tweet_type || "original";

    // Skip pure retweets
    if (tweetType === "retweet") {
      return NextResponse.json({
        success: true,
        profile: profile,
        claims: [],
        message: "Retweets without additional commentary are not fact-checked",
      });
    }

    // For quote tweets, check if there's enough original content
    if (tweetType === "quote") {
      const withoutQuoteUrl = body.tweet_text.replace(/https:\/\/t\.co\/\w+$/, "").trim();
      if (withoutQuoteUrl.length < 50) {
        return NextResponse.json({
          success: true,
          profile: profile,
          claims: [],
          message: "Quote tweets require at least 50 characters of original commentary",
        });
      }
    }

    // Create or get tweet record
    let tweetRecord;
    if (body.tweet_id) {
      const { data: existingTweet } = await supabase
        .from("tweets")
        .select("*")
        .eq("tweet_id", body.tweet_id)
        .single();

      if (existingTweet) {
        tweetRecord = existingTweet;
      } else {
        const { data: newTweet, error: tweetError } = await supabase
          .from("tweets")
          .insert({
            tweet_id: body.tweet_id,
            profile_id: profile!.id,
            text: body.tweet_text,
            tweet_type: tweetType,
            quoted_tweet_id: body.quoted_tweet_id || null,
            reply_to_tweet_id: body.reply_to_tweet_id || null,
            reply_to_user_id: body.reply_to_user_id || null,
            original_author_username: body.original_author_username || null,
          })
          .select()
          .single();

        if (tweetError) {
          throw tweetError;
        }
        tweetRecord = newTweet;
      }
    } else {
      // Generate a temporary tweet ID for tweets without IDs
      const tempId = `temp_${Date.now()}_${Math.random().toString(36).substring(7)}`;
      const { data: newTweet, error: tweetError } = await supabase
        .from("tweets")
        .insert({
          tweet_id: tempId,
          profile_id: profile!.id,
          text: body.tweet_text,
          tweet_type: tweetType,
          quoted_tweet_id: body.quoted_tweet_id || null,
          reply_to_tweet_id: body.reply_to_tweet_id || null,
          reply_to_user_id: body.reply_to_user_id || null,
          original_author_username: body.original_author_username || null,
        })
        .select()
        .single();

      if (tweetError) {
        throw tweetError;
      }
      tweetRecord = newTweet;
    }

    // Fact-check the tweet using Gemini
    const factCheckResults = await factCheckTweet(body.tweet_text);

    if (factCheckResults.length === 0) {
      const response: FactCheckResponse = {
        success: true,
        profile: profile!,
        claims: [],
      };
      return NextResponse.json(response);
    }

    // Store claims and sources
    for (const result of factCheckResults) {
      // Insert claim
      const { data: claim, error: claimError } = await supabase
        .from("claims")
        .insert({
          profile_id: profile!.id,
          tweet_id: tweetRecord.id,
          claim_text: result.claim_text,
          verdict: result.verdict,
          confidence: result.confidence,
          explanation: result.explanation,
          category: result.category || null,
        })
        .select()
        .single();

      if (claimError) {
        console.error("Error inserting claim:", claimError);
        continue;
      }

      // Insert sources
      if (result.sources.length > 0) {
        const sourcesToInsert = result.sources.map((source) => ({
          claim_id: claim.id,
          url: source.url,
          title: source.title,
          snippet: source.snippet,
          domain: new URL(source.url).hostname,
          supports_claim: source.supports_claim,
          relevance_score: 0.8,
        }));

        const { error: sourcesError } = await supabase
          .from("sources")
          .insert(sourcesToInsert);

        if (sourcesError) {
          console.error("Error inserting sources:", sourcesError);
        }
      }
    }

    // Fetch updated profile (trust score is recalculated via trigger)
    const { data: updatedProfile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", profile!.id)
      .single();

    const response: FactCheckResponse = {
      success: true,
      profile: updatedProfile || profile!,
      claims: factCheckResults,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("Error fact-checking:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Internal server error"
      },
      { status: 500 }
    );
  }
}
