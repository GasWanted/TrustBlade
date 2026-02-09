"use client";

import { User, CheckCircle, XCircle, AlertTriangle } from "lucide-react";
import TrustScoreRing from "./TrustScoreRing";
import { formatNumber } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { getGradeGradient } from "@/lib/theme";
import type { Profile } from "@/lib/types";

interface ProfileHeaderProps {
  profile: Profile;
}

export default function ProfileHeader({ profile }: ProfileHeaderProps) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-b from-slate-800 to-slate-900 border border-slate-700">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-5">
        <div
          style={{
            backgroundImage: `radial-gradient(circle at 2px 2px, white 1px, transparent 0)`,
            backgroundSize: '32px 32px'
          }}
          className="w-full h-full"
        />
      </div>

      {/* Gradient Banner */}
      <div className={cn(
        "h-32 bg-gradient-to-r relative",
        getGradeGradient(profile.trust_grade)
      )}>
        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-slate-900/80" />
        <div className="absolute bottom-4 right-6 flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-sm border border-white/20">
          <span className="text-sm font-semibold text-white">Grade: {profile.trust_grade}</span>
        </div>
      </div>

      <div className="relative px-6 pb-6">
        {/* Avatar and Trust Ring */}
        <div className="flex flex-col md:flex-row md:items-end gap-6 -mt-16">
          {/* Avatar */}
          <div className="relative">
            <div className="w-32 h-32 rounded-2xl border-4 border-slate-900 bg-slate-800 flex items-center justify-center overflow-hidden shadow-2xl">
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.display_name || profile.username}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-16 h-16 text-slate-500" />
              )}
            </div>
          </div>

          {/* Name and Username */}
          <div className="flex-1 md:pb-2">
            <h1 className="text-2xl md:text-3xl font-bold text-white">
              {profile.display_name || profile.username}
            </h1>
            <p className="text-slate-400 text-lg">@{profile.username}</p>
          </div>

          {/* Trust Score Ring */}
          <div className="md:pb-2">
            <TrustScoreRing
              score={profile.trust_score}
              grade={profile.trust_grade}
              size="lg"
            />
          </div>
        </div>

        {/* Bio */}
        {profile.bio && (
          <p className="mt-6 text-slate-300 leading-relaxed max-w-2xl">
            {profile.bio}
          </p>
        )}

        {/* Stats Grid */}
        <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/50">
            <p className="text-3xl font-bold text-white">{profile.total_claims}</p>
            <p className="text-sm text-slate-400 mt-1">Claims Analyzed</p>
          </div>

          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-emerald-400" />
              <p className="text-3xl font-bold text-emerald-400">{profile.true_count}</p>
            </div>
            <p className="text-sm text-emerald-400/70 mt-1">Verified True</p>
          </div>

          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20">
            <div className="flex items-center gap-2">
              <XCircle className="w-5 h-5 text-red-400" />
              <p className="text-3xl font-bold text-red-400">{profile.false_count}</p>
            </div>
            <p className="text-sm text-red-400/70 mt-1">Proven False</p>
          </div>

          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-400" />
              <p className="text-3xl font-bold text-amber-400">{profile.misleading_count}</p>
            </div>
            <p className="text-sm text-amber-400/70 mt-1">Misleading</p>
          </div>
        </div>

        {/* Follower stats if available */}
        {(profile.followers_count > 0 || profile.following_count > 0) && (
          <div className="mt-6 flex gap-6 text-sm">
            <span className="text-slate-400">
              <strong className="text-white font-semibold">
                {formatNumber(profile.followers_count)}
              </strong>{" "}
              followers
            </span>
            <span className="text-slate-400">
              <strong className="text-white font-semibold">
                {formatNumber(profile.following_count)}
              </strong>{" "}
              following
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
