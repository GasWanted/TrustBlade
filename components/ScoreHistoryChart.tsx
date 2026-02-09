"use client";

import { useState, useEffect } from "react";
import { getScoreColor } from "@/lib/theme";
import type { ScoreHistoryEntry } from "@/lib/types";

interface ScoreHistoryChartProps {
  username: string;
  initialData?: ScoreHistoryEntry[];
}

type Period = "30d" | "90d" | "1y" | "all";

export default function ScoreHistoryChart({ username, initialData }: ScoreHistoryChartProps) {
  const [data, setData] = useState<ScoreHistoryEntry[]>(initialData || []);
  const [period, setPeriod] = useState<Period>("30d");
  const [loading, setLoading] = useState(!initialData);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  useEffect(() => {
    async function fetchHistory() {
      setLoading(true);
      try {
        const res = await fetch(`/api/profile/${username}/history?period=${period}`);
        if (res.ok) {
          const result = await res.json();
          setData(result);
        }
      } catch (e) {
        console.error("Failed to fetch score history:", e);
      } finally {
        setLoading(false);
      }
    }
    fetchHistory();
  }, [username, period]);

  if (loading) {
    return (
      <div className="rounded-2xl bg-slate-800/50 border border-slate-700 p-6">
        <div className="h-48 flex items-center justify-center text-slate-500">
          Loading score history...
        </div>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="rounded-2xl bg-slate-800/50 border border-slate-700 p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Score History</h3>
        <div className="h-32 flex items-center justify-center text-slate-500 text-sm">
          No score history available yet
        </div>
      </div>
    );
  }

  // SVG chart dimensions
  const W = 600;
  const H = 200;
  const PAD = { top: 20, right: 20, bottom: 30, left: 40 };
  const chartW = W - PAD.left - PAD.right;
  const chartH = H - PAD.top - PAD.bottom;

  const scores = data.map(d => Number(d.trust_score));
  const minScore = Math.max(0, Math.min(...scores) - 5);
  const maxScore = Math.min(100, Math.max(...scores) + 5);
  const range = maxScore - minScore || 1;

  const points = data.map((d, i) => ({
    x: PAD.left + (i / Math.max(data.length - 1, 1)) * chartW,
    y: PAD.top + chartH - ((Number(d.trust_score) - minScore) / range) * chartH,
    score: Number(d.trust_score),
    date: new Date(d.recorded_at).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    grade: d.trust_grade,
  }));

  const pathD = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");

  // Gradient fill area
  const areaD = `${pathD} L ${points[points.length - 1].x} ${PAD.top + chartH} L ${points[0].x} ${PAD.top + chartH} Z`;

  const lastPoint = points[points.length - 1];
  const lineColor = getScoreColor(lastPoint.score);

  const periods: { label: string; value: Period }[] = [
    { label: "30D", value: "30d" },
    { label: "90D", value: "90d" },
    { label: "1Y", value: "1y" },
    { label: "All", value: "all" },
  ];

  return (
    <div className="rounded-2xl bg-slate-800/50 border border-slate-700 p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-white">Score History</h3>
        <div className="flex gap-1">
          {periods.map(p => (
            <button
              key={p.value}
              onClick={() => setPeriod(p.value)}
              className={`px-3 py-1 text-xs rounded-lg transition-colors ${
                period === p.value
                  ? "bg-primary-500 text-white"
                  : "bg-slate-700 text-slate-400 hover:text-white"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
        <defs>
          <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={lineColor} stopOpacity="0.3" />
            <stop offset="100%" stopColor={lineColor} stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Y-axis labels */}
        {[0, 0.25, 0.5, 0.75, 1].map(pct => {
          const val = Math.round(minScore + range * (1 - pct));
          const y = PAD.top + chartH * pct;
          return (
            <g key={pct}>
              <line x1={PAD.left} y1={y} x2={W - PAD.right} y2={y} stroke="#334155" strokeWidth="0.5" />
              <text x={PAD.left - 8} y={y + 4} textAnchor="end" fill="#64748b" fontSize="10">
                {val}
              </text>
            </g>
          );
        })}

        {/* Area fill */}
        <path d={areaD} fill="url(#scoreGradient)" />

        {/* Line */}
        <path d={pathD} fill="none" stroke={lineColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

        {/* Data points */}
        {points.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={hoveredIndex === i ? 5 : 3}
            fill={lineColor}
            stroke="white"
            strokeWidth={hoveredIndex === i ? 2 : 0}
            onMouseEnter={() => setHoveredIndex(i)}
            onMouseLeave={() => setHoveredIndex(null)}
            className="cursor-pointer"
          />
        ))}

        {/* Hover tooltip */}
        {hoveredIndex !== null && points[hoveredIndex] && (
          <g>
            <rect
              x={points[hoveredIndex].x - 40}
              y={points[hoveredIndex].y - 36}
              width="80"
              height="28"
              rx="6"
              fill="#1e293b"
              stroke="#475569"
              strokeWidth="1"
            />
            <text
              x={points[hoveredIndex].x}
              y={points[hoveredIndex].y - 22}
              textAnchor="middle"
              fill="white"
              fontSize="10"
              fontWeight="600"
            >
              {Math.round(points[hoveredIndex].score)} ({points[hoveredIndex].grade})
            </text>
            <text
              x={points[hoveredIndex].x}
              y={points[hoveredIndex].y - 12}
              textAnchor="middle"
              fill="#94a3b8"
              fontSize="8"
            >
              {points[hoveredIndex].date}
            </text>
          </g>
        )}

        {/* X-axis labels (show first, middle, last) */}
        {[0, Math.floor(points.length / 2), points.length - 1].map(i => {
          if (!points[i]) return null;
          return (
            <text
              key={i}
              x={points[i].x}
              y={H - 5}
              textAnchor="middle"
              fill="#64748b"
              fontSize="10"
            >
              {points[i].date}
            </text>
          );
        })}
      </svg>
    </div>
  );
}
