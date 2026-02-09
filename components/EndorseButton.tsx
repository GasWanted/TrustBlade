"use client";

import { useState } from "react";
import { Heart, Loader2 } from "lucide-react";

interface EndorseButtonProps {
  endorseeId: string;
  endorseeRank: string;
  currentUserRank: string;
  endorsementCount: number;
  isEndorsed: boolean;
  onToggle: (endorseeId: string, endorse: boolean) => Promise<void>;
}

export default function EndorseButton({
  endorseeId,
  endorseeRank,
  currentUserRank,
  endorsementCount,
  isEndorsed,
  onToggle,
}: EndorseButtonProps) {
  const [loading, setLoading] = useState(false);
  const [endorsed, setEndorsed] = useState(isEndorsed);
  const [count, setCount] = useState(endorsementCount);

  // Import rank comparison logic inline to avoid SSR issues
  const RANKS: Record<string, number> = {
    Novice: 0, Contributor: 1, Verified: 2, Expert: 3, Master: 4,
  };

  const canEndorseTarget = (RANKS[currentUserRank] ?? 0) > (RANKS[endorseeRank] ?? 0);

  if (!canEndorseTarget) {
    if (count === 0) return null;
    return (
      <span className="flex items-center gap-1 text-xs text-slate-400">
        <Heart className="w-3.5 h-3.5" />
        {count}
      </span>
    );
  }

  async function handleToggle() {
    setLoading(true);
    try {
      await onToggle(endorseeId, !endorsed);
      setEndorsed(!endorsed);
      setCount(endorsed ? count - 1 : count + 1);
    } catch {
      // revert on error
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      onClick={handleToggle}
      disabled={loading}
      className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium transition-colors ${
        endorsed
          ? "bg-pink-100 text-pink-600 hover:bg-pink-200"
          : "bg-slate-100 text-slate-500 hover:bg-slate-200"
      }`}
      title={endorsed ? "Remove endorsement" : "Endorse this checker"}
    >
      {loading ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
      ) : (
        <Heart className={`w-3.5 h-3.5 ${endorsed ? "fill-current" : ""}`} />
      )}
      {count}
    </button>
  );
}
