"use client";

import { useEffect, useState } from "react";
import { getVerdictHexColor } from "@/lib/theme";
import type { TopicStats } from "@/lib/types";

interface TopicBreakdownProps {
  username: string;
  initialData?: TopicStats;
}

export default function TopicBreakdown({ username, initialData }: TopicBreakdownProps) {
  const [data, setData] = useState<TopicStats | null>(initialData || null);
  const [loading, setLoading] = useState(!initialData);

  useEffect(() => {
    if (initialData) return;
    async function fetchTopics() {
      try {
        const res = await fetch(`/api/profile/${username}/topics`);
        if (res.ok) {
          const result = await res.json();
          setData(result);
        }
      } catch (e) {
        console.error("Failed to fetch topic stats:", e);
      } finally {
        setLoading(false);
      }
    }
    fetchTopics();
  }, [username, initialData]);

  if (loading) {
    return (
      <div className="rounded-2xl bg-slate-800/50 border border-slate-700 p-6">
        <div className="h-32 flex items-center justify-center text-slate-500">
          Loading topic breakdown...
        </div>
      </div>
    );
  }

  if (!data || Object.keys(data).length === 0) {
    return (
      <div className="rounded-2xl bg-slate-800/50 border border-slate-700 p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Topic Breakdown</h3>
        <div className="h-20 flex items-center justify-center text-slate-500 text-sm">
          No topic data available yet
        </div>
      </div>
    );
  }

  // Sort categories by total claims
  const categories = Object.entries(data)
    .sort(([, a], [, b]) => b.total - a.total);

  const maxTotal = Math.max(...categories.map(([, s]) => s.total));

  return (
    <div className="rounded-2xl bg-slate-800/50 border border-slate-700 p-6">
      <h3 className="text-lg font-semibold text-white mb-6">Topic Breakdown</h3>

      <div className="space-y-4">
        {categories.map(([category, stats]) => {
          const barWidth = (stats.total / maxTotal) * 100;
          const trueWidth = stats.total > 0 ? (stats.true / stats.total) * 100 : 0;
          const falseWidth = stats.total > 0 ? (stats.false / stats.total) * 100 : 0;
          const misleadingWidth = stats.total > 0 ? (stats.misleading / stats.total) * 100 : 0;
          const unverifiableWidth = stats.total > 0 ? (stats.unverifiable / stats.total) * 100 : 0;

          return (
            <div key={category}>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-sm text-slate-300 font-medium">{category}</span>
                <div className="flex items-center gap-3 text-xs text-slate-500">
                  <span>{stats.total} claims</span>
                  <span className="text-emerald-400">{stats.accuracy}% accurate</span>
                </div>
              </div>

              {/* Stacked bar */}
              <div className="relative h-5 rounded-full overflow-hidden bg-slate-700" style={{ width: `${barWidth}%`, minWidth: "60px" }}>
                <svg width="100%" height="100%" preserveAspectRatio="none">
                  {/* True */}
                  <rect
                    x="0%"
                    y="0"
                    width={`${trueWidth}%`}
                    height="100%"
                    fill={getVerdictHexColor("true")}
                  />
                  {/* False */}
                  <rect
                    x={`${trueWidth}%`}
                    y="0"
                    width={`${falseWidth}%`}
                    height="100%"
                    fill={getVerdictHexColor("false")}
                  />
                  {/* Misleading */}
                  <rect
                    x={`${trueWidth + falseWidth}%`}
                    y="0"
                    width={`${misleadingWidth}%`}
                    height="100%"
                    fill={getVerdictHexColor("misleading")}
                  />
                  {/* Unverifiable */}
                  <rect
                    x={`${trueWidth + falseWidth + misleadingWidth}%`}
                    y="0"
                    width={`${unverifiableWidth}%`}
                    height="100%"
                    fill={getVerdictHexColor("unverifiable")}
                  />
                </svg>
              </div>
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex gap-4 mt-6 text-xs text-slate-400">
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: getVerdictHexColor("true") }} />
          True
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: getVerdictHexColor("false") }} />
          False
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: getVerdictHexColor("misleading") }} />
          Misleading
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: getVerdictHexColor("unverifiable") }} />
          Unverifiable
        </div>
      </div>
    </div>
  );
}
