"use client";

import { useState } from "react";
import { ExternalLink, CheckCircle, XCircle, AlertTriangle, HelpCircle, ChevronDown, Twitter } from "lucide-react";
import { timeAgo } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { VERDICT_COLORS } from "@/lib/theme";
import type { Claim, Verdict } from "@/lib/types";

interface ClaimCardProps {
  claim: Claim;
  showTweet?: boolean;
}

const VERDICT_ICONS: Record<Verdict, typeof CheckCircle> = {
  TRUE: CheckCircle,
  FALSE: XCircle,
  MISLEADING: AlertTriangle,
  UNVERIFIABLE: HelpCircle,
};

const VerdictIcon = ({ verdict }: { verdict: Verdict }) => {
  const Icon = VERDICT_ICONS[verdict];
  const color = VERDICT_COLORS[verdict].iconColor;
  return <Icon className={`w-5 h-5 ${color}`} />;
};

// Derive card-level styles from VERDICT_COLORS
const getVerdictStyles = (verdict: Verdict) => {
  const vc = VERDICT_COLORS[verdict];
  // Map border color to gradient bg tint
  const bgMap: Record<Verdict, string> = {
    TRUE: "from-emerald-500/5 to-transparent",
    FALSE: "from-red-500/5 to-transparent",
    MISLEADING: "from-amber-500/5 to-transparent",
    UNVERIFIABLE: "from-slate-500/5 to-transparent",
  };
  const borderMap: Record<Verdict, string> = {
    TRUE: "border-emerald-500/20",
    FALSE: "border-red-500/20",
    MISLEADING: "border-amber-500/20",
    UNVERIFIABLE: "border-slate-500/20",
  };
  return {
    badge: vc.badge,
    bar: vc.bar,
    bg: bgMap[verdict],
    border: borderMap[verdict],
  };
};

export default function ClaimCard({ claim, showTweet = false }: ClaimCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const styles = getVerdictStyles(claim.verdict);

  // Extract unique domains from sources
  const sourceDomains = claim.sources
    ? Array.from(new Set(claim.sources.map((s) => s.domain?.replace("www.", "") || new URL(s.url).hostname.replace("www.", ""))))
    : [];

  return (
    <div className={cn(
      "rounded-xl border bg-gradient-to-b overflow-hidden transition-all duration-200",
      styles.border,
      styles.bg,
      "bg-white dark:bg-slate-900"
    )}>
      {/* Accordion Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full p-5 text-left"
      >
        <div className="flex items-start gap-4">
          {/* Verdict Icon */}
          <div className="mt-0.5">
            <VerdictIcon verdict={claim.verdict} />
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            {/* Verdict Badge & Time */}
            <div className="flex items-center gap-2 mb-2">
              <span className={cn("px-2.5 py-0.5 text-xs font-semibold rounded-full", styles.badge)}>
                {claim.verdict}
              </span>
              {claim.category && (
                <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                  {claim.category}
                </span>
              )}
              <span className="text-xs text-slate-400 ml-auto">
                {timeAgo(claim.created_at)}
              </span>
            </div>

            {/* Claim Text */}
            <p className="text-slate-800 dark:text-slate-200 font-medium leading-relaxed">
              &ldquo;{claim.claim_text}&rdquo;
            </p>

            {/* Source Tags */}
            {sourceDomains.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                {sourceDomains.map((domain) => (
                  <span
                    key={domain}
                    className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                  >
                    {domain}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Expand Icon */}
          <ChevronDown
            className={cn(
              "w-5 h-5 text-slate-400 transition-transform duration-200 flex-shrink-0",
              isExpanded && "rotate-180"
            )}
          />
        </div>
      </button>

      {/* Accordion Content */}
      <div
        className={cn(
          "overflow-hidden transition-all duration-300",
          isExpanded ? "max-h-[1000px] opacity-100" : "max-h-0 opacity-0"
        )}
      >
        <div className="px-5 pb-5 space-y-4 border-t border-slate-200 dark:border-slate-700/50 pt-4">
          {/* Confidence Bar */}
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-slate-500 w-20">Confidence</span>
            <div className="flex-1 h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className={cn("h-full rounded-full transition-all duration-500", styles.bar)}
                style={{ width: `${claim.confidence * 100}%` }}
              />
            </div>
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 w-10 text-right">
              {Math.round(claim.confidence * 100)}%
            </span>
          </div>

          {/* Explanation */}
          {claim.explanation && (
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50">
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {claim.explanation}
              </p>
            </div>
          )}

          {/* Original Tweet */}
          {showTweet && claim.tweet && (
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <div className="flex items-start gap-3">
                <Twitter className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {claim.tweet.text}
                  </p>
                  {claim.tweet.tweet_id && !claim.tweet.tweet_id.startsWith("temp_") && (
                    <a
                      href={`https://twitter.com/i/status/${claim.tweet.tweet_id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 mt-2 text-xs text-primary-500 hover:text-primary-600"
                    >
                      View on Twitter
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Sources */}
          {claim.sources && claim.sources.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Sources
              </h4>
              <div className="space-y-2">
                {claim.sources.map((source) => (
                  <a
                    key={source.id}
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors group"
                  >
                    <ExternalLink className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0 group-hover:text-primary-500" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-300 group-hover:text-primary-600 dark:group-hover:text-primary-400">
                        {source.title || source.domain}
                      </p>
                      {source.snippet && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                          {source.snippet}
                        </p>
                      )}
                    </div>
                    {source.supports_claim !== null && (
                      <span
                        className={cn(
                          "text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0",
                          source.supports_claim
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                            : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                        )}
                      >
                        {source.supports_claim ? "Supports" : "Contradicts"}
                      </span>
                    )}
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
