"use client";

import { useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";

interface WatchlistButtonProps {
  profileId: string;
  userId?: string;
  initialWatching?: boolean;
}

export default function WatchlistButton({ profileId, userId, initialWatching = false }: WatchlistButtonProps) {
  const [watching, setWatching] = useState(initialWatching);
  const [loading, setLoading] = useState(false);

  if (!userId) return null;

  const toggleWatch = async () => {
    setLoading(true);
    const wasWatching = watching;
    setWatching(!wasWatching); // Optimistic UI

    try {
      if (wasWatching) {
        const res = await fetch(`/api/watchlist?userId=${userId}&profileId=${profileId}`, {
          method: "DELETE",
        });
        if (!res.ok) {
          setWatching(true); // Revert
        }
      } else {
        const res = await fetch("/api/watchlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId, profileId }),
        });
        if (!res.ok) {
          setWatching(false); // Revert
        }
      }
    } catch {
      setWatching(wasWatching); // Revert on error
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={toggleWatch}
      disabled={loading}
      className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
        watching
          ? "bg-primary-500/10 text-primary-400 border border-primary-500/30 hover:bg-primary-500/20"
          : "bg-slate-700 text-slate-400 border border-slate-600 hover:text-white hover:border-slate-500"
      }`}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : watching ? (
        <EyeOff className="w-4 h-4" />
      ) : (
        <Eye className="w-4 h-4" />
      )}
      {watching ? "Watching" : "Watch"}
    </button>
  );
}
