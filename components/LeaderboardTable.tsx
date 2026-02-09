"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronUp, ChevronDown, User, Trophy, Medal } from "lucide-react";
import TrustBadge from "./TrustBadge";
import Skeleton from "@/components/ui/Skeleton";
import { formatNumber, cn } from "@/lib/utils";
import type { Profile } from "@/lib/types";

interface LeaderboardTableProps {
  profiles: Profile[];
  isLoading?: boolean;
}

type SortKey = "trust_score" | "total_claims" | "true_count" | "false_count";
type SortDirection = "asc" | "desc";

export default function LeaderboardTable({
  profiles,
  isLoading = false,
}: LeaderboardTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>("trust_score");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDirection("desc");
    }
  };

  const sortedProfiles = [...profiles].sort((a, b) => {
    const aVal = a[sortKey];
    const bVal = b[sortKey];
    const multiplier = sortDirection === "asc" ? 1 : -1;
    return (aVal - bVal) * multiplier;
  });

  const getRankIcon = (index: number) => {
    if (index === 0) return <Trophy className="w-5 h-5 text-amber-400" />;
    if (index === 1) return <Medal className="w-5 h-5 text-slate-400" />;
    if (index === 2) return <Medal className="w-5 h-5 text-amber-600" />;
    return <span className="text-slate-500 font-medium">{index + 1}</span>;
  };

  const SortHeader = ({
    label,
    sortKeyName,
    className = "",
  }: {
    label: string;
    sortKeyName: SortKey;
    className?: string;
  }) => (
    <th
      className={cn(
        "px-4 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider cursor-pointer hover:text-slate-900 transition-colors",
        className
      )}
      onClick={() => handleSort(sortKeyName)}
    >
      <div className="flex items-center gap-1">
        {label}
        {sortKey === sortKeyName && (
          sortDirection === "desc" ? (
            <ChevronDown className="w-4 h-4 text-primary-600" />
          ) : (
            <ChevronUp className="w-4 h-4 text-primary-600" />
          )
        )}
      </div>
    </th>
  );

  if (isLoading) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <table className="w-full">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-4 text-left text-xs font-semibold text-slate-500">#</th>
              <th className="px-4 py-4 text-left text-xs font-semibold text-slate-500">User</th>
              <th className="px-4 py-4 text-left text-xs font-semibold text-slate-500">Score</th>
              <th className="px-4 py-4 text-left text-xs font-semibold text-slate-500">Claims</th>
              <th className="px-4 py-4 text-left text-xs font-semibold text-slate-500">True</th>
              <th className="px-4 py-4 text-left text-xs font-semibold text-slate-500">False</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {[1, 2, 3, 4, 5].map((i) => (
              <tr key={i}>
                <td className="px-4 py-4"><Skeleton className="w-6 h-6 rounded" /></td>
                <td className="px-4 py-4"><Skeleton className="w-32 h-6 rounded" /></td>
                <td className="px-4 py-4"><Skeleton className="w-16 h-6 rounded" /></td>
                <td className="px-4 py-4"><Skeleton className="w-12 h-6 rounded" /></td>
                <td className="px-4 py-4"><Skeleton className="w-12 h-6 rounded" /></td>
                <td className="px-4 py-4"><Skeleton className="w-12 h-6 rounded" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (profiles.length === 0) {
    return null;
  }

  return (
    <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider w-16">
                Rank
              </th>
              <th className="px-4 py-4 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                User
              </th>
              <SortHeader label="Score" sortKeyName="trust_score" />
              <SortHeader label="Claims" sortKeyName="total_claims" className="hidden sm:table-cell" />
              <SortHeader label="True" sortKeyName="true_count" className="hidden md:table-cell" />
              <SortHeader label="False" sortKeyName="false_count" className="hidden md:table-cell" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sortedProfiles.map((profile, index) => (
              <tr
                key={profile.id}
                className="hover:bg-slate-50 transition-colors"
              >
                <td className="px-4 py-4">
                  <div className="flex items-center justify-center w-8">
                    {getRankIcon(index)}
                  </div>
                </td>
                <td className="px-4 py-4">
                  <Link
                    href={`/profile/${profile.username}`}
                    className="flex items-center gap-3 group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center overflow-hidden border border-slate-200 group-hover:border-slate-300 transition-colors">
                      {profile.avatar_url ? (
                        <img
                          src={profile.avatar_url}
                          alt={profile.username}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-5 h-5 text-slate-400" />
                      )}
                    </div>
                    <div>
                      <p className="font-medium text-slate-900 group-hover:text-primary-600 transition-colors">
                        {profile.display_name || profile.username}
                      </p>
                      <p className="text-sm text-slate-500">@{profile.username}</p>
                    </div>
                  </Link>
                </td>
                <td className="px-4 py-4">
                  <TrustBadge
                    grade={profile.trust_grade}
                    score={profile.trust_score}
                    showScore
                    size="sm"
                  />
                </td>
                <td className="px-4 py-4 hidden sm:table-cell">
                  <span className="text-slate-700">{formatNumber(profile.total_claims)}</span>
                </td>
                <td className="px-4 py-4 hidden md:table-cell">
                  <span className="text-emerald-600">{formatNumber(profile.true_count)}</span>
                </td>
                <td className="px-4 py-4 hidden md:table-cell">
                  <span className="text-red-500">{formatNumber(profile.false_count)}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
