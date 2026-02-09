"use client";

import { Users, CheckCircle, XCircle, AlertTriangle } from "lucide-react";
import { VERDICT_COLORS } from "@/lib/theme";
import type { Verdict } from "@/lib/types";

interface CommunityVerdictBadgeProps {
  communityVerdict: string | null;
  communityConfidence: number;
  reviewerCount: number;
  aiVerdict: string;
}

const VERDICT_ICONS: Record<string, typeof CheckCircle> = {
  TRUE: CheckCircle,
  FALSE: XCircle,
  MISLEADING: AlertTriangle,
  UNVERIFIABLE: AlertTriangle,
};

export default function CommunityVerdictBadge({
  communityVerdict,
  communityConfidence,
  reviewerCount,
  aiVerdict,
}: CommunityVerdictBadgeProps) {
  if (!communityVerdict || reviewerCount === 0) {
    return null;
  }

  const Icon = VERDICT_ICONS[communityVerdict] || AlertTriangle;
  const color = VERDICT_COLORS[communityVerdict as Verdict]?.iconColor || "text-slate-500";
  const agrees = communityVerdict === aiVerdict;

  return (
    <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200">
      <div className="flex items-center gap-1.5">
        <Users className="w-3.5 h-3.5 text-slate-400" />
        <span className="text-xs text-slate-500">{reviewerCount} reviewers</span>
      </div>
      <div className="flex items-center gap-1">
        <Icon className={`w-3.5 h-3.5 ${color}`} />
        <span className={`text-xs font-semibold ${color}`}>{communityVerdict}</span>
        <span className="text-[10px] text-slate-400">
          ({Math.round(communityConfidence * 100)}%)
        </span>
      </div>
      {agrees ? (
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-600 font-medium">
          Agrees with AI
        </span>
      ) : (
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-600 font-medium">
          Differs from AI
        </span>
      )}
    </div>
  );
}
