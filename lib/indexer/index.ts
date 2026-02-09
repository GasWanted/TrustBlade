// TrustBlade Account Indexer
// Discovers, tracks, and fact-checks influential accounts

import { createServerClient } from "@/lib/supabase/server";
import { checkEligibility, type AccountMetrics } from "@/lib/eligibility";
import { factCheckTweet } from "@/lib/gemini/fact-check";
import type { TweetType } from "@/lib/types";

export interface TwitterUserData {
  id: string;
  username: string;
  name: string;
  profile_image_url?: string;
  description?: string;
  public_metrics: {
    followers_count: number;
    following_count: number;
    tweet_count: number;
  };
  verified?: boolean;
  created_at: string;
}

export interface TwitterTweetData {
  id: string;
  text: string;
  author_id: string;
  created_at: string;
  public_metrics?: {
    like_count: number;
    retweet_count: number;
    reply_count: number;
    impression_count?: number;
  };
  // Tweet type indicators
  referenced_tweets?: {
    type: "quoted" | "replied_to" | "retweeted";
    id: string;
  }[];
  in_reply_to_user_id?: string;
}

export interface IndexerResult {
  success: boolean;
  profileId?: string;
  eligible?: boolean;
  tweetsProcessed?: number;
  claimsCreated?: number;
  error?: string;
}

/**
 * Determine tweet type from Twitter API data
 */
export function determineTweetType(tweet: TwitterTweetData): TweetType {
  if (!tweet.referenced_tweets || tweet.referenced_tweets.length === 0) {
    return "original";
  }

  const refType = tweet.referenced_tweets[0].type;
  switch (refType) {
    case "quoted":
      return "quote";
    case "retweeted":
      return "retweet";
    case "replied_to":
      return "reply";
    default:
      return "original";
  }
}

/**
 * Check if a tweet should be fact-checked based on its type
 */
export function shouldFactCheckTweet(tweetType: TweetType, text: string): boolean {
  // Skip pure retweets (no original content)
  if (tweetType === "retweet") {
    return false;
  }

  // For quote tweets, only check if there's substantial added text
  if (tweetType === "quote") {
    // Remove the quoted tweet URL and check remaining length
    const withoutQuoteUrl = text.replace(/https:\/\/t\.co\/\w+$/, "").trim();
    return withoutQuoteUrl.length > 50; // At least 50 chars of original content
  }

  // Check replies and original tweets
  return true;
}

/**
 * Add or update a profile in the system and check eligibility
 */
export async function indexProfile(userData: TwitterUserData): Promise<IndexerResult> {
  const supabase = createServerClient();
  const startTime = Date.now();

  try {
    // Check eligibility
    const metrics: AccountMetrics = {
      followers_count: userData.public_metrics.followers_count,
      account_created_at: userData.created_at,
      tweet_count: userData.public_metrics.tweet_count,
      is_verified: userData.verified,
    };

    const eligibility = checkEligibility(metrics);

    // Upsert profile
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .upsert(
        {
          username: userData.username.toLowerCase(),
          twitter_id: userData.id,
          display_name: userData.name,
          avatar_url: userData.profile_image_url,
          bio: userData.description,
          followers_count: userData.public_metrics.followers_count,
          following_count: userData.public_metrics.following_count,
          tweet_count: userData.public_metrics.tweet_count,
          is_verified: userData.verified || false,
          account_created_at: userData.created_at,
          is_eligible: eligibility.eligible,
          eligibility_checked_at: new Date().toISOString(),
          index_status: eligibility.eligible ? "pending" : "ineligible",
        },
        { onConflict: "username" }
      )
      .select()
      .single();

    if (profileError) {
      throw profileError;
    }

    // Log the eligibility check
    await supabase.from("indexer_logs").insert({
      profile_id: profile.id,
      action: "check_eligibility",
      status: "completed",
      details: {
        eligible: eligibility.eligible,
        metrics: eligibility.metrics,
        reasons: eligibility.reasons,
      },
      duration_ms: Date.now() - startTime,
    });

    return {
      success: true,
      profileId: profile.id,
      eligible: eligibility.eligible,
    };
  } catch (error) {
    // Log error
    await supabase.from("indexer_logs").insert({
      action: "check_eligibility",
      status: "failed",
      error_message: error instanceof Error ? error.message : "Unknown error",
      duration_ms: Date.now() - startTime,
    });

    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to index profile",
    };
  }
}

/**
 * Add account to active indexing
 */
export async function addToIndex(
  profileId: string,
  priority: number = 5,
  checkIntervalHours: number = 24
): Promise<boolean> {
  const supabase = createServerClient();

  try {
    const { error } = await supabase.from("indexed_accounts").upsert(
      {
        profile_id: profileId,
        priority: Math.min(10, Math.max(1, priority)),
        check_interval_hours: checkIntervalHours,
        is_active: true,
        next_check_at: new Date().toISOString(),
      },
      { onConflict: "profile_id" }
    );

    if (error) {
      throw error;
    }

    // Update profile index status
    await supabase
      .from("profiles")
      .update({ index_status: "active" })
      .eq("id", profileId);

    return true;
  } catch (error) {
    console.error("Failed to add to index:", error);
    return false;
  }
}

/**
 * Process tweets for a profile
 */
export async function processTweets(
  profileId: string,
  tweets: TwitterTweetData[]
): Promise<{ processed: number; claims: number }> {
  const supabase = createServerClient();
  let processed = 0;
  let claimsCreated = 0;

  for (const tweet of tweets) {
    const tweetType = determineTweetType(tweet);

    // Check if we should fact-check this tweet
    if (!shouldFactCheckTweet(tweetType, tweet.text)) {
      continue;
    }

    // Check if tweet already exists
    const { data: existingTweet } = await supabase
      .from("tweets")
      .select("id")
      .eq("tweet_id", tweet.id)
      .single();

    if (existingTweet) {
      continue; // Already processed
    }

    // Store tweet
    const { data: tweetRecord, error: tweetError } = await supabase
      .from("tweets")
      .insert({
        tweet_id: tweet.id,
        profile_id: profileId,
        text: tweet.text,
        tweet_type: tweetType,
        quoted_tweet_id: tweet.referenced_tweets?.find((r) => r.type === "quoted")?.id || null,
        reply_to_tweet_id: tweet.referenced_tweets?.find((r) => r.type === "replied_to")?.id || null,
        reply_to_user_id: tweet.in_reply_to_user_id || null,
        likes_count: tweet.public_metrics?.like_count || 0,
        retweets_count: tweet.public_metrics?.retweet_count || 0,
        replies_count: tweet.public_metrics?.reply_count || 0,
        views_count: tweet.public_metrics?.impression_count || 0,
        tweet_created_at: tweet.created_at,
      })
      .select()
      .single();

    if (tweetError) {
      console.error("Error storing tweet:", tweetError);
      continue;
    }

    processed++;

    // Fact-check the tweet
    try {
      const factCheckResults = await factCheckTweet(tweet.text);

      for (const result of factCheckResults) {
        // Insert claim
        const { data: claim, error: claimError } = await supabase
          .from("claims")
          .insert({
            profile_id: profileId,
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

        claimsCreated++;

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

          await supabase.from("sources").insert(sourcesToInsert);
        }
      }
    } catch (error) {
      console.error("Error fact-checking tweet:", error);
    }
  }

  // Update indexed account stats
  await supabase.rpc("update_indexed_account_check", {
    p_profile_id: profileId,
    p_tweets_checked: processed,
    p_claims_found: claimsCreated,
  });

  return { processed, claims: claimsCreated };
}

/**
 * Get accounts that need to be checked
 */
export async function getAccountsToIndex(batchSize: number = 10): Promise<
  Array<{
    profile_id: string;
    username: string;
    priority: number;
  }>
> {
  const supabase = createServerClient();

  const { data, error } = await supabase.rpc("get_accounts_to_index", {
    batch_size: batchSize,
  });

  if (error) {
    console.error("Error getting accounts to index:", error);
    return [];
  }

  return data || [];
}

/**
 * Run a single indexer cycle
 */
export async function runIndexerCycle(batchSize: number = 5): Promise<{
  accountsProcessed: number;
  totalTweets: number;
  totalClaims: number;
}> {
  // TODO: implement data acquisition
  return { accountsProcessed: 0, totalTweets: 0, totalClaims: 0 };
}
