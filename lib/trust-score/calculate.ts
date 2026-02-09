import type { TrustGrade, Verdict } from "@/lib/types";

export interface ClaimCounts {
  true_count: number;
  false_count: number;
  misleading_count: number;
  unverifiable_count: number;
}

export interface TrustScoreResult {
  score: number;
  grade: TrustGrade;
  confidence: number;
  rawScore: number;
}

// Weights for each verdict type
const VERDICT_WEIGHTS: Record<Verdict, number> = {
  TRUE: 1,
  FALSE: -2,
  MISLEADING: -1,
  UNVERIFIABLE: 0,
};

// Grade thresholds
const GRADE_THRESHOLDS: { min: number; grade: TrustGrade }[] = [
  { min: 95, grade: "A+" },
  { min: 90, grade: "A" },
  { min: 85, grade: "A-" },
  { min: 80, grade: "B+" },
  { min: 75, grade: "B" },
  { min: 70, grade: "B-" },
  { min: 65, grade: "C+" },
  { min: 60, grade: "C" },
  { min: 55, grade: "C-" },
  { min: 45, grade: "D" },
  { min: 0, grade: "F" },
];

/**
 * Calculate trust score from claim counts
 *
 * Formula:
 * Weighted Score = (true × 1) + (false × -2) + (misleading × -1) + (unverifiable × 0)
 * Raw Score = (Weighted Score + 2 × Total Claims) / (3 × Total Claims) × 100
 *
 * Confidence = min(Total Claims / 50, 1.0)
 * Final Score = (Raw Score × Confidence) + (50 × (1 - Confidence))
 */
export function calculateTrustScore(counts: ClaimCounts): TrustScoreResult {
  const total =
    counts.true_count +
    counts.false_count +
    counts.misleading_count +
    counts.unverifiable_count;

  // Default values for profiles with no claims
  if (total === 0) {
    return {
      score: 50,
      grade: "C",
      confidence: 0,
      rawScore: 50,
    };
  }

  // Calculate weighted score
  const weightedScore =
    counts.true_count * VERDICT_WEIGHTS.TRUE +
    counts.false_count * VERDICT_WEIGHTS.FALSE +
    counts.misleading_count * VERDICT_WEIGHTS.MISLEADING +
    counts.unverifiable_count * VERDICT_WEIGHTS.UNVERIFIABLE;

  // Normalize to 0-100 scale
  // Max possible: all TRUE = total * 1
  // Min possible: all FALSE = total * -2
  // Range: -2*total to 1*total = 3*total
  const rawScore = ((weightedScore + 2 * total) / (3 * total)) * 100;

  // Confidence adjustment (ramps up from 0 to 1 as claims approach 50)
  const confidence = Math.min(total / 50, 1.0);

  // Final score: blend with neutral 50 based on confidence
  const finalScore = rawScore * confidence + 50 * (1 - confidence);

  // Determine grade
  const grade = getGradeFromScore(finalScore);

  return {
    score: Math.round(finalScore * 100) / 100,
    grade,
    confidence: Math.round(confidence * 100) / 100,
    rawScore: Math.round(rawScore * 100) / 100,
  };
}

/**
 * Get the letter grade from a trust score
 */
export function getGradeFromScore(score: number): TrustGrade {
  for (const threshold of GRADE_THRESHOLDS) {
    if (score >= threshold.min) {
      return threshold.grade;
    }
  }
  return "F";
}

// Re-export color functions from centralized theme
export {
  getGradeColor,
  getGradeBgColor,
  getVerdictColor,
  getVerdictBgColor,
  getScoreStrokeColor,
} from "@/lib/theme";
