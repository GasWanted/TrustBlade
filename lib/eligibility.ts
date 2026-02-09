// Eligibility criteria for fact-checking accounts

export interface EligibilityThresholds {
  minFollowers: number;
  minAccountAgeDays: number;
  minTweetCount: number;
}

export const DEFAULT_THRESHOLDS: EligibilityThresholds = {
  minFollowers: 10000,        // 10K+ followers
  minAccountAgeDays: 180,     // 6+ months old
  minTweetCount: 100,         // 100+ tweets
};

export interface AccountMetrics {
  followers_count: number;
  account_created_at: Date | string;
  tweet_count: number;
  is_verified?: boolean;
}

export interface EligibilityResult {
  eligible: boolean;
  reasons: string[];
  metrics: {
    followers: { value: number; required: number; passed: boolean };
    accountAge: { value: number; required: number; passed: boolean };
    tweetCount: { value: number; required: number; passed: boolean };
  };
}

/**
 * Check if an account meets the eligibility criteria for fact-checking
 */
export function checkEligibility(
  metrics: AccountMetrics,
  thresholds: EligibilityThresholds = DEFAULT_THRESHOLDS
): EligibilityResult {
  const reasons: string[] = [];

  // Calculate account age in days
  const createdAt = typeof metrics.account_created_at === 'string'
    ? new Date(metrics.account_created_at)
    : metrics.account_created_at;
  const accountAgeDays = Math.floor(
    (Date.now() - createdAt.getTime()) / (1000 * 60 * 60 * 24)
  );

  // Check each criterion
  const followersPass = metrics.followers_count >= thresholds.minFollowers;
  const accountAgePass = accountAgeDays >= thresholds.minAccountAgeDays;
  const tweetCountPass = metrics.tweet_count >= thresholds.minTweetCount;

  if (!followersPass) {
    reasons.push(
      `Insufficient followers: ${metrics.followers_count.toLocaleString()} (requires ${thresholds.minFollowers.toLocaleString()}+)`
    );
  }

  if (!accountAgePass) {
    reasons.push(
      `Account too new: ${accountAgeDays} days old (requires ${thresholds.minAccountAgeDays}+ days)`
    );
  }

  if (!tweetCountPass) {
    reasons.push(
      `Insufficient tweets: ${metrics.tweet_count.toLocaleString()} (requires ${thresholds.minTweetCount}+)`
    );
  }

  const eligible = followersPass && accountAgePass && tweetCountPass;

  return {
    eligible,
    reasons,
    metrics: {
      followers: {
        value: metrics.followers_count,
        required: thresholds.minFollowers,
        passed: followersPass,
      },
      accountAge: {
        value: accountAgeDays,
        required: thresholds.minAccountAgeDays,
        passed: accountAgePass,
      },
      tweetCount: {
        value: metrics.tweet_count,
        required: thresholds.minTweetCount,
        passed: tweetCountPass,
      },
    },
  };
}

/**
 * Format eligibility result for display
 */
export function formatEligibilityMessage(result: EligibilityResult): string {
  if (result.eligible) {
    return "Account meets eligibility criteria for fact-checking.";
  }

  return `Account does not meet eligibility criteria:\n${result.reasons.map(r => `• ${r}`).join('\n')}`;
}
