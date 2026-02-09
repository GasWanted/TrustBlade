import { createServerClient } from "@/lib/supabase/server";
import type { CredibilityReportData, RedFlag, ScoreTrend } from "@/lib/types";

/**
 * Generate a credibility report for a profile.
 */
export async function generateCredibilityReport(
  profileId: string,
  businessId: string
): Promise<CredibilityReportData | null> {
  const supabase = createServerClient();

  // Fetch profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", profileId)
    .single();

  if (!profile) return null;

  // Fetch claims
  const { data: claims } = await supabase
    .from("claims")
    .select("*")
    .eq("profile_id", profileId)
    .order("created_at", { ascending: false })
    .limit(200);

  // Fetch score history
  const { data: scoreHistory } = await supabase
    .from("score_history")
    .select("trust_score, recorded_at")
    .eq("profile_id", profileId)
    .order("recorded_at", { ascending: true });

  const allClaims = claims || [];
  const history = scoreHistory || [];

  const brandSafetyScore = computeBrandSafetyScore(profile, allClaims, history);
  const scoreTrend = computeScoreTrend(history);
  const redFlags = detectRedFlags(profile, allClaims, history);

  // Build topic breakdown
  const topicMap: Record<string, { total: number; accurate: number }> = {};
  for (const claim of allClaims) {
    const cat = claim.category || "Uncategorized";
    if (!topicMap[cat]) topicMap[cat] = { total: 0, accurate: 0 };
    topicMap[cat].total++;
    if (claim.verdict === "TRUE") topicMap[cat].accurate++;
  }

  const topicBreakdown: Record<string, { total: number; accuracy: number; category_avg_accuracy: number }> = {};
  const keys = Object.keys(topicMap);
  for (const cat of keys) {
    const t = topicMap[cat];
    topicBreakdown[cat] = {
      total: t.total,
      accuracy: t.total > 0 ? Math.round((t.accurate / t.total) * 1000) / 10 : 0,
      category_avg_accuracy: 50, // Placeholder - would need aggregate query
    };
  }

  // Verdict distribution
  const total = allClaims.length || 1;
  const verdictDist = {
    true_pct: Math.round((allClaims.filter(c => c.verdict === "TRUE").length / total) * 1000) / 10,
    false_pct: Math.round((allClaims.filter(c => c.verdict === "FALSE").length / total) * 1000) / 10,
    misleading_pct: Math.round((allClaims.filter(c => c.verdict === "MISLEADING").length / total) * 1000) / 10,
    unverifiable_pct: Math.round((allClaims.filter(c => c.verdict === "UNVERIFIABLE").length / total) * 1000) / 10,
  };

  const reportData: CredibilityReportData = {
    profile: {
      username: profile.username,
      display_name: profile.display_name,
      trust_score: profile.trust_score,
      trust_grade: profile.trust_grade,
      total_claims: profile.total_claims,
      followers_count: profile.followers_count,
    },
    brand_safety_score: brandSafetyScore,
    score_trend: scoreTrend,
    topic_breakdown: topicBreakdown,
    verdict_distribution: verdictDist,
    score_history: history.map(h => ({ trust_score: h.trust_score, recorded_at: h.recorded_at })),
    red_flags: redFlags,
    generated_at: new Date().toISOString(),
  };

  // Store the report
  await supabase.from("credibility_reports").insert({
    business_id: businessId,
    profile_id: profileId,
    report_data: reportData,
    brand_safety_score: brandSafetyScore,
    score_trend: scoreTrend,
    red_flags: redFlags,
  });

  // Note: report count increment is handled by the calling API route

  return reportData;
}

/**
 * Compute brand safety score (0-100).
 * Formula: trust_score (40%) + false_rate_inverse (25%) + stability (15%) + volume (10%) + correction_behavior (10%)
 */
export function computeBrandSafetyScore(
  profile: { trust_score: number; total_claims: number },
  claims: { verdict: string; created_at: string }[],
  scoreHistory: { trust_score: number; recorded_at: string }[]
): number {
  // Trust score component (40%)
  const trustComponent = (profile.trust_score / 100) * 40;

  // False rate inverse (25%) - lower false rate = higher score
  const last30d = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const recentClaims = claims.filter(c => new Date(c.created_at).getTime() > last30d);
  const recentFalse = recentClaims.filter(c => c.verdict === "FALSE").length;
  const falseRate = recentClaims.length > 0 ? recentFalse / recentClaims.length : 0;
  const falseComponent = (1 - falseRate) * 25;

  // Score stability (15%) - lower variance = higher score
  let stabilityComponent = 15;
  if (scoreHistory.length >= 2) {
    const scores = scoreHistory.map(h => h.trust_score);
    const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
    const variance = scores.reduce((sum, s) => sum + (s - mean) ** 2, 0) / scores.length;
    const stdDev = Math.sqrt(variance);
    stabilityComponent = Math.max(0, 15 - stdDev / 2);
  }

  // Claim volume (10%) - more data = more reliable
  const volumeComponent = Math.min(profile.total_claims / 50, 1) * 10;

  // Correction behavior (10%) - placeholder
  const correctionComponent = 5; // Default middle score

  const total = trustComponent + falseComponent + stabilityComponent + volumeComponent + correctionComponent;
  return Math.round(Math.max(0, Math.min(100, total)) * 100) / 100;
}

/**
 * Detect red flags in a profile.
 */
export function detectRedFlags(
  profile: { trust_score: number; trust_grade: string; total_claims: number },
  claims: { verdict: string; created_at: string }[],
  scoreHistory: { trust_score: number; recorded_at: string }[]
): RedFlag[] {
  const flags: RedFlag[] = [];

  // Sudden drop: >10pts in 7 days
  if (scoreHistory.length >= 2) {
    const recent = scoreHistory.slice(-7);
    if (recent.length >= 2) {
      const drop = recent[0].trust_score - recent[recent.length - 1].trust_score;
      if (drop > 10) {
        flags.push({
          type: "sudden_drop",
          severity: "high",
          description: `Trust score dropped ${Math.round(drop)} points in the last 7 days`,
          data: { drop: Math.round(drop) },
        });
      }
    }
  }

  // High false rate in any topic (>50%)
  const topicFalse: Record<string, { total: number; false_count: number }> = {};
  for (const claim of claims) {
    const cat = (claim as { category?: string }).category || "Uncategorized";
    if (!topicFalse[cat]) topicFalse[cat] = { total: 0, false_count: 0 };
    topicFalse[cat].total++;
    if (claim.verdict === "FALSE") topicFalse[cat].false_count++;
  }
  const topicKeys = Object.keys(topicFalse);
  for (const cat of topicKeys) {
    const t = topicFalse[cat];
    if (t.total >= 5 && t.false_count / t.total > 0.5) {
      flags.push({
        type: "high_topic_false_rate",
        severity: "medium",
        description: `${Math.round((t.false_count / t.total) * 100)}% false rate in "${cat}" (${t.false_count}/${t.total})`,
        data: { category: cat, rate: t.false_count / t.total },
      });
    }
  }

  // F grade
  if (profile.trust_grade === "F") {
    flags.push({
      type: "failing_grade",
      severity: "high",
      description: "Profile has an F trust grade",
    });
  }

  // Low data (<10 claims)
  if (profile.total_claims < 10) {
    flags.push({
      type: "low_data",
      severity: "low",
      description: `Only ${profile.total_claims} claims analyzed - limited reliability`,
      data: { count: profile.total_claims },
    });
  }

  // Recent controversy: 3+ FALSE in 7 days
  const last7d = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recentFalse = claims.filter(
    c => c.verdict === "FALSE" && new Date(c.created_at).getTime() > last7d
  ).length;
  if (recentFalse >= 3) {
    flags.push({
      type: "recent_controversy",
      severity: "high",
      description: `${recentFalse} false claims in the last 7 days`,
      data: { count: recentFalse },
    });
  }

  return flags;
}

/**
 * Compute score trend from history.
 */
export function computeScoreTrend(
  scoreHistory: { trust_score: number }[]
): ScoreTrend {
  if (scoreHistory.length < 10) return "stable";

  const first10 = scoreHistory.slice(0, 10);
  const last10 = scoreHistory.slice(-10);

  const avgFirst = first10.reduce((a, b) => a + b.trust_score, 0) / first10.length;
  const avgLast = last10.reduce((a, b) => a + b.trust_score, 0) / last10.length;

  const delta = avgLast - avgFirst;

  if (delta > 3) return "improving";
  if (delta < -3) return "declining";
  return "stable";
}
