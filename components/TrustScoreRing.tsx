"use client";

import { useEffect, useState } from "react";
import { getScoreStrokeColor } from "@/lib/trust-score/calculate";
import type { TrustGrade } from "@/lib/types";

interface TrustScoreRingProps {
  score: number;
  grade: TrustGrade;
  size?: "sm" | "md" | "lg";
  showGrade?: boolean;
  animated?: boolean;
}

export default function TrustScoreRing({
  score,
  grade,
  size = "md",
  showGrade = true,
  animated = true,
}: TrustScoreRingProps) {
  const [animatedScore, setAnimatedScore] = useState(animated ? 0 : score);

  const sizes = {
    sm: { width: 80, strokeWidth: 6, fontSize: "text-lg", gradeSize: "text-xs" },
    md: { width: 120, strokeWidth: 8, fontSize: "text-2xl", gradeSize: "text-sm" },
    lg: { width: 160, strokeWidth: 10, fontSize: "text-4xl", gradeSize: "text-base" },
  };

  const { width, strokeWidth, fontSize, gradeSize } = sizes[size];
  const radius = (width - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = animatedScore / 100;
  const strokeDashoffset = circumference * (1 - progress);
  const strokeColor = getScoreStrokeColor(score);

  useEffect(() => {
    if (!animated) {
      setAnimatedScore(score);
      return;
    }

    const duration = 1500;
    const startTime = Date.now();
    const startScore = 0;

    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);

      // Ease out cubic
      const easeOut = 1 - Math.pow(1 - progress, 3);
      const currentScore = startScore + (score - startScore) * easeOut;

      setAnimatedScore(currentScore);

      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };

    requestAnimationFrame(animate);
  }, [score, animated]);

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg
        width={width}
        height={width}
        viewBox={`0 0 ${width} ${width}`}
        className="transform -rotate-90"
      >
        {/* Background circle */}
        <circle
          cx={width / 2}
          cy={width / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-gray-200 dark:text-gray-700"
        />
        {/* Progress circle */}
        <circle
          cx={width / 2}
          cy={width / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="transition-all duration-300"
        />
      </svg>
      {/* Center text */}
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`font-bold ${fontSize}`}>
          {Math.round(animatedScore)}
        </span>
        {showGrade && (
          <span
            className={`font-semibold ${gradeSize}`}
            style={{ color: strokeColor }}
          >
            {grade}
          </span>
        )}
      </div>
    </div>
  );
}
