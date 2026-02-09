"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

interface SearchBarProps {
  size?: "default" | "large";
  variant?: "dark" | "light";
  placeholder?: string;
  className?: string;
}

export default function SearchBar({
  size = "default",
  variant = "dark",
  placeholder = "Search @username...",
  className = "",
}: SearchBarProps) {
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedQuery = query.trim().replace("@", "");

    if (!trimmedQuery) return;

    setIsLoading(true);
    router.push(`/profile/${trimmedQuery}`);
  };

  const isLarge = size === "large";
  const isLight = variant === "light";

  return (
    <form onSubmit={handleSubmit} className={cn("flex gap-2", className)}>
      <div className="relative flex-1">
        <Search
          className={cn(
            "absolute left-3 top-1/2 -translate-y-1/2",
            isLight ? "text-slate-400" : "text-slate-400",
            isLarge ? "w-5 h-5 left-4" : "w-4 h-4"
          )}
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          className={cn(
            "w-full rounded-xl border transition-all duration-200",
            "focus:outline-none focus:ring-2",
            isLight
              ? "bg-white border-slate-200 text-slate-900 placeholder-slate-400 focus:ring-primary-500/30 focus:border-primary-500 shadow-sm"
              : "bg-slate-800/50 border-slate-700 text-white placeholder-slate-500 focus:ring-primary-500/50 focus:border-primary-500/50",
            isLarge ? "pl-12 pr-4 py-4 text-lg" : "pl-10 pr-4 py-2.5 text-sm"
          )}
        />
      </div>
      <button
        type="submit"
        disabled={!query.trim() || isLoading}
        className={cn(
          "font-semibold rounded-xl transition-all duration-200",
          "disabled:opacity-50 disabled:cursor-not-allowed",
          "focus:outline-none focus:ring-2 focus:ring-offset-2",
          isLight
            ? "bg-primary-600 text-white hover:bg-primary-700 focus:ring-primary-500/50 focus:ring-offset-white shadow-lg shadow-primary-500/25"
            : "bg-primary-500 text-white hover:bg-primary-600 focus:ring-primary-500/50 focus:ring-offset-slate-900",
          isLarge ? "px-8 py-4 text-lg" : "px-5 py-2.5 text-sm"
        )}
      >
        {isLoading ? (
          <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
              fill="none"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        ) : (
          "Search"
        )}
      </button>
    </form>
  );
}
