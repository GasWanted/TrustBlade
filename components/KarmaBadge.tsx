"use client";

interface KarmaBadgeProps {
  karmaScore: number;
  size?: "sm" | "md" | "lg";
}

function getKarmaColor(score: number) {
  if (score >= 75) return "bg-amber-100 text-amber-700 border-amber-200";
  if (score >= 50) return "bg-purple-100 text-purple-700 border-purple-200";
  if (score >= 25) return "bg-blue-100 text-blue-700 border-blue-200";
  return "bg-slate-100 text-slate-600 border-slate-200";
}

const sizeClasses = {
  sm: "px-1.5 py-0.5 text-[10px]",
  md: "px-2 py-0.5 text-xs",
  lg: "px-2.5 py-1 text-sm",
};

export default function KarmaBadge({ karmaScore, size = "md" }: KarmaBadgeProps) {
  const colorClass = getKarmaColor(karmaScore);
  const sizeClass = sizeClasses[size];

  return (
    <span
      className={`inline-flex items-center gap-1 font-semibold rounded-full border ${colorClass} ${sizeClass}`}
      title={`Karma: ${karmaScore.toFixed(1)}/100`}
    >
      <span className="inline-block w-1.5 h-1.5 rounded-full bg-current opacity-60" />
      {karmaScore.toFixed(1)}
    </span>
  );
}
