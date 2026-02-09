"use client";

import { useState } from "react";
import { Filter, RotateCcw } from "lucide-react";

interface AdvancedFiltersProps {
  onFilterChange: (filters: FilterValues) => void;
  categories?: string[];
}

export interface FilterValues {
  category: string;
  minClaims: number;
  sort: "score" | "claims";
}

const DEFAULT_FILTERS: FilterValues = {
  category: "",
  minClaims: 1,
  sort: "score",
};

export default function AdvancedFilters({ onFilterChange, categories = [] }: AdvancedFiltersProps) {
  const [filters, setFilters] = useState<FilterValues>(DEFAULT_FILTERS);
  const [isOpen, setIsOpen] = useState(false);

  const updateFilter = (key: keyof FilterValues, value: string | number) => {
    const updated = { ...filters, [key]: value };
    setFilters(updated);
    onFilterChange(updated);
  };

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    onFilterChange(DEFAULT_FILTERS);
  };

  const hasActiveFilters = filters.category !== "" || filters.minClaims > 1 || filters.sort !== "score";

  return (
    <div className="mb-6">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
          hasActiveFilters
            ? "bg-primary-50 text-primary-600 border border-primary-200"
            : "bg-slate-100 text-slate-600 border border-slate-200 hover:text-slate-900"
        }`}
      >
        <Filter className="w-4 h-4" />
        Filters
        {hasActiveFilters && (
          <span className="w-2 h-2 rounded-full bg-primary-600" />
        )}
      </button>

      {isOpen && (
        <div className="mt-3 p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-end gap-4">
          {/* Category Dropdown */}
          <div className="flex-1 min-w-[150px]">
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Category</label>
            <select
              value={filters.category}
              onChange={(e) => updateFilter("category", e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="">All Categories</option>
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          {/* Min Claims Slider */}
          <div className="flex-1 min-w-[150px]">
            <label className="block text-xs font-medium text-slate-500 mb-1.5">
              Min Claims: {filters.minClaims}
            </label>
            <input
              type="range"
              min="1"
              max="100"
              value={filters.minClaims}
              onChange={(e) => updateFilter("minClaims", parseInt(e.target.value))}
              className="w-full accent-primary-500"
            />
          </div>

          {/* Sort Dropdown */}
          <div className="flex-1 min-w-[130px]">
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Sort By</label>
            <select
              value={filters.sort}
              onChange={(e) => updateFilter("sort", e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="score">Trust Score</option>
              <option value="claims">Total Claims</option>
            </select>
          </div>

          {/* Reset Button */}
          <button
            onClick={resetFilters}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-600 hover:text-slate-900 text-sm transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      )}
    </div>
  );
}
