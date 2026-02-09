"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle, XCircle, AlertTriangle, Clock, ExternalLink } from "lucide-react";
import { timeAgo } from "@/lib/utils";
import { GRADE_COLORS, VERDICT_COLORS } from "@/lib/theme";
import type { Verdict } from "@/lib/types";

interface Claim {
  id: string;
  claim_text: string;
  verdict: Verdict;
  confidence: number;
  explanation: string;
  created_at: string;
  profiles: {
    username: string;
    display_name: string | null;
    avatar_url: string | null;
    trust_grade: string;
  };
}

const VERDICT_ICONS: Record<Verdict, typeof CheckCircle> = {
  TRUE: CheckCircle,
  FALSE: XCircle,
  MISLEADING: AlertTriangle,
  UNVERIFIABLE: AlertTriangle,
};

const VERDICT_LABELS: Record<Verdict, string> = {
  TRUE: "True",
  FALSE: "False",
  MISLEADING: "Misleading",
  UNVERIFIABLE: "Unverifiable",
};

export default function RecentChecks() {
  const [claims, setClaims] = useState<Claim[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchRecentChecks() {
      try {
        const res = await fetch("/api/recent-checks");
        if (res.ok) {
          const data = await res.json();
          setClaims(data);
        }
      } catch (error) {
        console.error("Failed to fetch recent checks:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchRecentChecks();
  }, []);

  if (loading) {
    return (
      <section className="py-24 bg-slate-50">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">
              Recent Fact Checks
            </h2>
            <p className="text-lg text-slate-600">Loading...</p>
          </div>
        </div>
      </section>
    );
  }

  if (claims.length === 0) {
    return null;
  }

  return (
    <section className="py-24 bg-slate-50">
      <div className="max-w-6xl mx-auto px-4">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">
            Recent Fact Checks
          </h2>
          <p className="text-lg text-slate-600 max-w-2xl mx-auto">
            See the latest claims verified by our AI system
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {claims.slice(0, 6).map((claim) => {
            const verdictColors = VERDICT_COLORS[claim.verdict] || VERDICT_COLORS.UNVERIFIABLE;
            const Icon = VERDICT_ICONS[claim.verdict] || AlertTriangle;
            const gradeColor = GRADE_COLORS[claim.profiles.trust_grade]?.bg || "bg-slate-500";

            return (
              <div
                key={claim.id}
                className={`p-5 rounded-xl bg-white border ${verdictColors.border} shadow-sm hover:shadow-md transition-shadow`}
              >
                {/* Header */}
                <div className="flex items-start justify-between mb-3">
                  <Link
                    href={`/profile/${claim.profiles.username}`}
                    className="flex items-center gap-3 group"
                  >
                    <div className="relative">
                      {claim.profiles.avatar_url ? (
                        <img
                          src={claim.profiles.avatar_url}
                          alt={claim.profiles.username}
                          className="w-10 h-10 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center">
                          <span className="text-slate-500 font-medium">
                            {claim.profiles.username[0].toUpperCase()}
                          </span>
                        </div>
                      )}
                      <span
                        className={`absolute -bottom-1 -right-1 w-5 h-5 ${gradeColor} rounded-full flex items-center justify-center text-[9px] font-bold text-white border-2 border-white`}
                      >
                        {claim.profiles.trust_grade}
                      </span>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900 group-hover:text-primary-600 transition-colors">
                        {claim.profiles.display_name || claim.profiles.username}
                      </p>
                      <p className="text-sm text-slate-500">@{claim.profiles.username}</p>
                    </div>
                  </Link>

                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Clock className="w-3 h-3" />
                    {timeAgo(claim.created_at)}
                  </div>
                </div>

                {/* Claim text */}
                <p className="text-slate-700 text-sm mb-3 line-clamp-2 italic">
                  &ldquo;{claim.claim_text}&rdquo;
                </p>

                {/* Verdict */}
                <div className={`flex items-center gap-2 p-2 rounded-lg ${verdictColors.bg}`}>
                  <Icon className={`w-4 h-4 ${verdictColors.iconColor}`} />
                  <span className={`text-sm font-semibold ${verdictColors.iconColor}`}>
                    {VERDICT_LABELS[claim.verdict]}
                  </span>
                  <span className="text-xs text-slate-500 ml-auto">
                    {Math.round(claim.confidence * 100)}% confidence
                  </span>
                </div>

                {/* Explanation preview */}
                {claim.explanation && (
                  <p className="text-xs text-slate-500 mt-2 line-clamp-2">
                    {claim.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="text-center mt-10">
          <Link
            href="/leaderboard"
            className="inline-flex items-center gap-2 px-6 py-3 bg-white border border-slate-200 text-slate-700 font-medium rounded-xl hover:bg-slate-50 hover:border-slate-300 transition-all"
          >
            View All Profiles
            <ExternalLink className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
