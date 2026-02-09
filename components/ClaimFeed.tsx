"use client";

import ClaimCard from "./ClaimCard";
import Skeleton from "@/components/ui/Skeleton";
import type { Claim } from "@/lib/types";

interface ClaimFeedProps {
  claims: Claim[];
  isLoading?: boolean;
  showTweet?: boolean;
}

export default function ClaimFeed({
  claims,
  isLoading = false,
  showTweet = true,
}: ClaimFeedProps) {
  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="p-6 rounded-xl border border-gray-200 dark:border-gray-800">
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Skeleton className="w-5 h-5 rounded-full" />
                <Skeleton className="w-20 h-6 rounded-full" />
              </div>
              <Skeleton className="w-full h-12" />
              <Skeleton className="w-3/4 h-8" />
              <Skeleton className="w-full h-2" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (claims.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500 dark:text-gray-400">
          No claims have been fact-checked yet.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {claims.map((claim) => (
        <ClaimCard key={claim.id} claim={claim} showTweet={showTweet} />
      ))}
    </div>
  );
}
