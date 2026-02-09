import { Trophy } from "lucide-react";
import { createServerClient } from "@/lib/supabase/server";
import LeaderboardClient from "./LeaderboardClient";
import type { Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Leaderboard - Most Credible Profiles - TrustBlade",
  description: "See the most credible Twitter/X profiles ranked by trust score. Top 100 fact-checked accounts.",
};

async function getTopProfiles(): Promise<Profile[]> {
  const supabase = createServerClient();

  const { data: profiles } = await supabase
    .from("profiles")
    .select("*")
    .gte("total_claims", 1)
    .order("trust_score", { ascending: false })
    .limit(100);

  return profiles || [];
}

export default async function LeaderboardPage() {
  const profiles = await getTopProfiles();

  return (
    <main className="min-h-screen bg-white">
      <div className="max-w-6xl mx-auto px-4 py-12">
        {/* Title */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center gap-3 mb-4">
            <div className="p-3 rounded-xl bg-amber-100 border border-amber-200">
              <Trophy className="w-8 h-8 text-amber-500" />
            </div>
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-slate-900 mb-3">
            Credibility Leaderboard
          </h1>
          <p className="text-slate-600 max-w-md mx-auto">
            Top profiles ranked by trust score based on fact-checked claims
          </p>
        </div>

        {/* Client component handles filters + table */}
        <LeaderboardClient initialProfiles={profiles} />

        {/* Empty State */}
        {profiles.length === 0 && (
          <div className="text-center py-16 rounded-2xl bg-slate-50 border border-slate-200">
            <Trophy className="w-12 h-12 text-slate-400 mx-auto mb-4" />
            <p className="text-slate-500">No profiles have been fact-checked yet.</p>
          </div>
        )}
      </div>
    </main>
  );
}
