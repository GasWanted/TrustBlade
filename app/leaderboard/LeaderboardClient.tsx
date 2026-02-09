"use client";

import { useState } from "react";
import LeaderboardTable from "@/components/LeaderboardTable";
import AdvancedFilters, { type FilterValues } from "@/components/AdvancedFilters";
import ErrorBoundary from "@/components/ErrorBoundary";
import type { Profile } from "@/lib/types";

interface LeaderboardClientProps {
  initialProfiles: Profile[];
}

export default function LeaderboardClient({ initialProfiles }: LeaderboardClientProps) {
  const [profiles, setProfiles] = useState(initialProfiles);
  const [loading, setLoading] = useState(false);
  const [usingFilters, setUsingFilters] = useState(false);

  const handleFilterChange = async (filters: FilterValues) => {
    const isDefault = !filters.category && filters.minClaims <= 1 && filters.sort === "score";

    if (isDefault) {
      setProfiles(initialProfiles);
      setUsingFilters(false);
      return;
    }

    setLoading(true);
    setUsingFilters(true);

    try {
      const params = new URLSearchParams();
      if (filters.category) params.set("category", filters.category);
      if (filters.minClaims > 1) params.set("minClaims", String(filters.minClaims));
      params.set("sort", filters.sort);
      params.set("limit", "100");

      const res = await fetch(`/api/leaderboard?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setProfiles(data.profiles || []);
      }
    } catch (e) {
      console.error("Failed to fetch filtered leaderboard:", e);
    } finally {
      setLoading(false);
    }
  };

  // Extract unique categories from profiles
  const categories = Array.from(
    new Set(
      initialProfiles
        .filter(p => p.topic_stats)
        .flatMap(p => Object.keys(p.topic_stats || {}))
    )
  ).sort();

  return (
    <ErrorBoundary>
      <AdvancedFilters onFilterChange={handleFilterChange} categories={categories} />

      {usingFilters && (
        <p className="text-sm text-slate-500 mb-4">
          Showing {profiles.length} filtered results
        </p>
      )}

      <LeaderboardTable profiles={profiles} isLoading={loading} />
    </ErrorBoundary>
  );
}
