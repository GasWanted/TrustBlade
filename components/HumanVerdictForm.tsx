"use client";

import { useState } from "react";
import { CheckCircle, XCircle, AlertTriangle, HelpCircle, Loader2 } from "lucide-react";

interface HumanVerdictFormProps {
  claimId: string;
  aiVerdict: string;
  existingVerdict?: {
    verdict: string;
    confidence: number;
    reasoning: string | null;
  };
  onSubmit: (data: { verdict: string; confidence: number; reasoning: string }) => Promise<void>;
}

const VERDICTS = [
  { value: "TRUE", label: "True", icon: CheckCircle, color: "border-emerald-500 bg-emerald-50 text-emerald-700", activeColor: "ring-2 ring-emerald-500" },
  { value: "FALSE", label: "False", icon: XCircle, color: "border-red-500 bg-red-50 text-red-700", activeColor: "ring-2 ring-red-500" },
  { value: "MISLEADING", label: "Misleading", icon: AlertTriangle, color: "border-amber-500 bg-amber-50 text-amber-700", activeColor: "ring-2 ring-amber-500" },
  { value: "UNVERIFIABLE", label: "Unverifiable", icon: HelpCircle, color: "border-slate-400 bg-slate-50 text-slate-600", activeColor: "ring-2 ring-slate-400" },
];

export default function HumanVerdictForm({
  aiVerdict,
  existingVerdict,
  onSubmit,
}: HumanVerdictFormProps) {
  const [verdict, setVerdict] = useState(existingVerdict?.verdict || "");
  const [confidence, setConfidence] = useState(existingVerdict?.confidence || 0.8);
  const [reasoning, setReasoning] = useState(existingVerdict?.reasoning || "");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    if (!verdict) return;
    setSubmitting(true);
    try {
      await onSubmit({ verdict, confidence, reasoning });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4 p-4 bg-white rounded-lg border border-slate-200">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold text-slate-700">Your Verdict</h4>
        <span className="text-xs text-slate-400">AI says: {aiVerdict}</span>
      </div>

      {/* Verdict buttons */}
      <div className="grid grid-cols-4 gap-2">
        {VERDICTS.map((v) => {
          const Icon = v.icon;
          const isActive = verdict === v.value;
          return (
            <button
              key={v.value}
              onClick={() => setVerdict(v.value)}
              className={`flex flex-col items-center gap-1 p-2 rounded-lg border text-center transition-all ${
                isActive ? `${v.color} ${v.activeColor}` : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? "" : "text-slate-400"}`} />
              <span className={`text-[11px] font-medium ${isActive ? "" : "text-slate-500"}`}>
                {v.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Confidence slider */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-xs text-slate-500">Confidence</label>
          <span className="text-xs font-medium text-slate-700">{Math.round(confidence * 100)}%</span>
        </div>
        <input
          type="range"
          min="0.1"
          max="1"
          step="0.05"
          value={confidence}
          onChange={(e) => setConfidence(parseFloat(e.target.value))}
          className="w-full h-1.5 bg-slate-200 rounded-full appearance-none cursor-pointer accent-primary-600"
        />
      </div>

      {/* Reasoning */}
      <textarea
        value={reasoning}
        onChange={(e) => setReasoning(e.target.value)}
        placeholder="Why do you think this? (optional)"
        rows={2}
        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
      />

      {/* Submit */}
      <button
        onClick={handleSubmit}
        disabled={!verdict || submitting}
        className="w-full px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Submitting...
          </>
        ) : existingVerdict ? (
          "Update Verdict"
        ) : (
          "Submit Verdict"
        )}
      </button>
    </div>
  );
}
