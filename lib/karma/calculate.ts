// Karma system constants and utilities

export const KARMA_WEIGHTS = {
  AI_ALIGNMENT: 40,
  COMMUNITY: 30,
  STREAK: 15,
  ENDORSEMENTS: 15,
} as const;

export const RANK_ORDER: Record<string, number> = {
  Novice: 0,
  Contributor: 1,
  Verified: 2,
  Expert: 3,
  Master: 4,
};

/**
 * Check if an endorser can endorse an endorsee based on rank hierarchy.
 * Endorser must outrank the endorsee.
 */
export function canEndorse(endorserRank: string, endorseeRank: string): boolean {
  const endorserLevel = RANK_ORDER[endorserRank] ?? 0;
  const endorseeLevel = RANK_ORDER[endorseeRank] ?? 0;
  return endorserLevel > endorseeLevel;
}

/**
 * Determine review eligibility based on rank.
 * Returns eligible flag and max priority tier the checker can review.
 */
export function getReviewEligibility(rankTitle: string): {
  eligible: boolean;
  maxPriority: number;
} {
  const level = RANK_ORDER[rankTitle] ?? 0;
  if (level >= RANK_ORDER.Expert) {
    return { eligible: true, maxPriority: 10 };
  }
  if (level >= RANK_ORDER.Verified) {
    return { eligible: true, maxPriority: 8 };
  }
  if (level >= RANK_ORDER.Contributor) {
    return { eligible: true, maxPriority: 6 };
  }
  return { eligible: false, maxPriority: 0 };
}

/**
 * Maps karma score (0-100) to verdict weight (1.0-5.0).
 * Higher karma = more weight in community consensus.
 */
export function calculateKarmaWeight(karmaScore: number): number {
  const clamped = Math.max(0, Math.min(100, karmaScore));
  return 1.0 + (clamped / 100) * 4.0;
}
