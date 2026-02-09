"use client";

import { cn } from "@/lib/utils";
import { getGradeBgColor } from "@/lib/trust-score/calculate";
import type { TrustGrade } from "@/lib/types";

interface TrustBadgeProps {
  grade: TrustGrade;
  score?: number;
  size?: "sm" | "md" | "lg";
  showScore?: boolean;
  className?: string;
}

export default function TrustBadge({
  grade,
  score,
  size = "md",
  showScore = false,
  className,
}: TrustBadgeProps) {
  const sizes = {
    sm: "px-2 py-0.5 text-xs",
    md: "px-3 py-1 text-sm",
    lg: "px-4 py-1.5 text-base",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center font-bold rounded-lg",
        getGradeBgColor(grade),
        sizes[size],
        className
      )}
    >
      {grade}
      {showScore && score !== undefined && (
        <span className="ml-1 font-normal opacity-75">
          ({Math.round(score)})
        </span>
      )}
    </span>
  );
}
