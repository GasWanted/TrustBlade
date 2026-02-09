"use client";

import type { KarmaBreakdown } from "@/lib/types";

interface KarmaBreakdownChartProps {
  breakdown: KarmaBreakdown;
}

const COMPONENTS = [
  { key: "ai_alignment" as const, label: "AI Alignment", max: 40, color: "bg-primary-500" },
  { key: "community" as const, label: "Community", max: 30, color: "bg-emerald-500" },
  { key: "streak" as const, label: "Streak", max: 15, color: "bg-amber-500" },
  { key: "endorsements" as const, label: "Endorsements", max: 15, color: "bg-purple-500" },
];

export default function KarmaBreakdownChart({ breakdown }: KarmaBreakdownChartProps) {
  return (
    <div className="space-y-2.5">
      {COMPONENTS.map(({ key, label, max, color }) => {
        const value = breakdown[key] || 0;
        const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;

        return (
          <div key={key}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-slate-500">{label}</span>
              <span className="text-xs font-medium text-slate-700">
                {value.toFixed(1)}/{max}
              </span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${color}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
