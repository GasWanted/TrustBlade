import type { TrustGrade, Verdict } from "@/lib/types";

// ============================================
// Grade Colors — single source of truth
// ============================================

export const GRADE_COLORS: Record<string, { bg: string; text: string; gradient: string }> = {
  "A+": { bg: "bg-emerald-500", text: "text-emerald-500", gradient: "from-emerald-500 to-emerald-600" },
  A:    { bg: "bg-emerald-500", text: "text-emerald-500", gradient: "from-emerald-500 to-emerald-600" },
  "A-": { bg: "bg-emerald-400", text: "text-emerald-500", gradient: "from-emerald-400 to-emerald-500" },
  "B+": { bg: "bg-green-500",   text: "text-green-500",   gradient: "from-green-500 to-green-600" },
  B:    { bg: "bg-green-400",   text: "text-green-500",   gradient: "from-green-500 to-green-600" },
  "B-": { bg: "bg-lime-500",    text: "text-lime-600",    gradient: "from-lime-500 to-lime-600" },
  "C+": { bg: "bg-yellow-500",  text: "text-yellow-600",  gradient: "from-yellow-500 to-yellow-600" },
  C:    { bg: "bg-amber-500",   text: "text-amber-500",   gradient: "from-amber-500 to-amber-600" },
  "C-": { bg: "bg-orange-500",  text: "text-orange-500",  gradient: "from-orange-500 to-orange-600" },
  D:    { bg: "bg-orange-600",  text: "text-orange-600",  gradient: "from-orange-500 to-orange-600" },
  F:    { bg: "bg-red-500",     text: "text-red-500",     gradient: "from-red-500 to-red-600" },
};

// ============================================
// Verdict Colors — single source of truth
// ============================================

export const VERDICT_COLORS: Record<Verdict, {
  iconColor: string;
  badge: string;
  bg: string;
  border: string;
  bar: string;
}> = {
  TRUE: {
    iconColor: "text-emerald-500",
    badge: "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20",
    bg: "bg-emerald-50",
    border: "border-emerald-200",
    bar: "bg-emerald-500",
  },
  FALSE: {
    iconColor: "text-red-500",
    badge: "bg-red-500/10 text-red-600 border border-red-500/20",
    bg: "bg-red-50",
    border: "border-red-200",
    bar: "bg-red-500",
  },
  MISLEADING: {
    iconColor: "text-amber-500",
    badge: "bg-amber-500/10 text-amber-600 border border-amber-500/20",
    bg: "bg-amber-50",
    border: "border-amber-200",
    bar: "bg-amber-500",
  },
  UNVERIFIABLE: {
    iconColor: "text-slate-400",
    badge: "bg-slate-500/10 text-slate-600 border border-slate-500/20",
    bg: "bg-slate-50",
    border: "border-slate-200",
    bar: "bg-slate-400",
  },
};

// Dark-theme variant for components like TrendingClaimCard
export const VERDICT_COLORS_DARK: Record<Verdict, {
  iconColor: string;
  bg: string;
  label: string;
}> = {
  TRUE:         { iconColor: "text-emerald-400", bg: "bg-emerald-500/10", label: "True" },
  FALSE:        { iconColor: "text-red-400",     bg: "bg-red-500/10",     label: "False" },
  MISLEADING:   { iconColor: "text-amber-400",   bg: "bg-amber-500/10",   label: "Misleading" },
  UNVERIFIABLE: { iconColor: "text-slate-400",   bg: "bg-slate-500/10",   label: "Unverifiable" },
};

// ============================================
// Score hex colors for SVG usage
// ============================================

export const SCORE_COLORS = {
  success: "#22c55e",
  warning: "#f59e0b",
  danger: "#ef4444",
  neutral: "#94a3b8",
  primary: "#2563eb",
} as const;

/**
 * Get hex color based on score threshold — for SVG stroke/fill usage.
 * Replaces getScoreStrokeColor, getScoreColor, getBarColor.
 */
export function getScoreColor(score: number): string {
  if (score >= 75) return SCORE_COLORS.success;
  if (score >= 55) return SCORE_COLORS.warning;
  return SCORE_COLORS.danger;
}

/**
 * Get hex color for verdict type — for SVG bar usage.
 */
export function getVerdictHexColor(type: string): string {
  switch (type) {
    case "true":       return SCORE_COLORS.success;
    case "false":      return SCORE_COLORS.danger;
    case "misleading": return SCORE_COLORS.warning;
    default:           return SCORE_COLORS.neutral;
  }
}

// ============================================
// Tailwind class helpers (moved from calculate.ts)
// ============================================

/**
 * Get the text color class for a grade
 */
export function getGradeColor(grade: TrustGrade): string {
  if (grade.startsWith("A")) return "text-success-500";
  if (grade.startsWith("B")) return "text-success-600";
  if (grade.startsWith("C")) return "text-warning-500";
  if (grade === "D") return "text-warning-600";
  return "text-danger-500";
}

/**
 * Get the background color class for a grade
 */
export function getGradeBgColor(grade: TrustGrade): string {
  if (grade.startsWith("A")) return "bg-success-100 text-success-700";
  if (grade.startsWith("B")) return "bg-success-50 text-success-600";
  if (grade.startsWith("C")) return "bg-warning-100 text-warning-700";
  if (grade === "D") return "bg-warning-50 text-warning-600";
  return "bg-danger-100 text-danger-700";
}

/**
 * Get the text color for a verdict
 */
export function getVerdictColor(verdict: Verdict): string {
  switch (verdict) {
    case "TRUE":
      return "text-success-500";
    case "FALSE":
      return "text-danger-500";
    case "MISLEADING":
      return "text-warning-500";
    case "UNVERIFIABLE":
      return "text-gray-500";
  }
}

/**
 * Get the background color class for a verdict
 */
export function getVerdictBgColor(verdict: Verdict): string {
  switch (verdict) {
    case "TRUE":
      return "bg-success-100 text-success-700";
    case "FALSE":
      return "bg-danger-100 text-danger-700";
    case "MISLEADING":
      return "bg-warning-100 text-warning-700";
    case "UNVERIFIABLE":
      return "bg-gray-100 text-gray-700";
  }
}

/**
 * Get the stroke color for SVG ring (alias for getScoreColor)
 */
export function getScoreStrokeColor(score: number): string {
  return getScoreColor(score);
}

/**
 * Get the gradient classes for a grade (for ProfileHeader banner)
 */
export function getGradeGradient(grade: string): string {
  return GRADE_COLORS[grade]?.gradient || "from-red-500 to-red-600";
}
