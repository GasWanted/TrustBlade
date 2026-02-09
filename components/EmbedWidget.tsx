"use client";

import { useEffect, useState } from "react";
import TrustScoreRing from "./TrustScoreRing";
import type { EmbedData } from "@/lib/types";

interface EmbedWidgetProps {
  username: string;
  initialData?: EmbedData;
}

export default function EmbedWidget({ username, initialData }: EmbedWidgetProps) {
  const [data, setData] = useState<EmbedData | null>(initialData || null);
  const [loading, setLoading] = useState(!initialData);

  useEffect(() => {
    if (initialData) return;
    async function fetchEmbed() {
      try {
        const res = await fetch(`/api/embed/${username}`);
        if (res.ok) {
          setData(await res.json());
        }
      } catch (e) {
        console.error("Failed to fetch embed data:", e);
      } finally {
        setLoading(false);
      }
    }
    fetchEmbed();
  }, [username, initialData]);

  if (loading) {
    return (
      <div className="w-[350px] p-6 rounded-2xl border border-slate-200 bg-white text-center">
        <p className="text-sm text-slate-400">Loading...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="w-[350px] p-6 rounded-2xl border border-slate-200 bg-white text-center">
        <p className="text-sm text-slate-500">Profile not found</p>
      </div>
    );
  }

  return (
    <div className="w-[350px] rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
      {/* Header */}
      <div className="p-5 pb-4">
        <div className="flex items-center gap-4">
          {/* Avatar */}
          <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center overflow-hidden flex-shrink-0">
            {data.avatar_url ? (
              <img src={data.avatar_url} alt={data.username} className="w-full h-full object-cover" />
            ) : (
              <span className="text-xl font-bold text-slate-400">{data.username[0].toUpperCase()}</span>
            )}
          </div>

          {/* Name + Score */}
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-slate-900 truncate">
              {data.display_name || data.username}
            </p>
            <p className="text-sm text-slate-500">@{data.username}</p>
          </div>

          {/* Score Ring */}
          <TrustScoreRing score={data.trust_score} grade={data.trust_grade} size="sm" animated={false} />
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-0 border-t border-slate-100">
        <div className="p-3 text-center">
          <p className="text-lg font-bold text-slate-900">{data.total_claims}</p>
          <p className="text-xs text-slate-500">Claims</p>
        </div>
        <div className="p-3 text-center border-l border-slate-100">
          <p className="text-lg font-bold text-emerald-600">{data.true_count}</p>
          <p className="text-xs text-slate-500">True</p>
        </div>
        <div className="p-3 text-center border-l border-slate-100">
          <p className="text-lg font-bold text-red-600">{data.false_count}</p>
          <p className="text-xs text-slate-500">False</p>
        </div>
        <div className="p-3 text-center border-l border-slate-100">
          <p className="text-lg font-bold text-amber-600">{data.misleading_count}</p>
          <p className="text-xs text-slate-500">Misleading</p>
        </div>
      </div>

      {/* Footer */}
      <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-center gap-2">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
        </svg>
        <span className="text-xs text-slate-500">
          Powered by{" "}
          <a href="http://localhost:3000" target="_blank" rel="noopener noreferrer" className="font-medium text-primary-600 hover:text-primary-700">
            TrustBlade
          </a>
        </span>
      </div>
    </div>
  );
}
