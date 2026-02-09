import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createServerClient } from "@/lib/supabase/server";
import ProfileHeader from "@/components/ProfileHeader";
import ClaimFeed from "@/components/ClaimFeed";
import SearchBar from "@/components/SearchBar";
import ScoreHistoryChart from "@/components/ScoreHistoryChart";
import TopicBreakdown from "@/components/TopicBreakdown";
import WatchlistButton from "@/components/WatchlistButton";
import ErrorBoundary from "@/components/ErrorBoundary";
import type { ProfileWithClaims, ScoreHistoryEntry, TopicStats } from "@/lib/types";

export const dynamic = "force-dynamic";

interface ProfilePageProps {
  params: Promise<{ username: string }>;
}

async function getProfile(username: string): Promise<ProfileWithClaims | null> {
  const supabase = createServerClient();

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("username", username.toLowerCase())
    .single();

  if (profileError || !profile) {
    return null;
  }

  const { data: claims } = await supabase
    .from("claims")
    .select(`
      *,
      tweet:tweets(*),
      sources(*)
    `)
    .eq("profile_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(50);

  return {
    ...profile,
    claims: claims || [],
  };
}

async function getScoreHistory(profileId: string): Promise<ScoreHistoryEntry[]> {
  const supabase = createServerClient();
  const { data } = await supabase
    .from("score_history")
    .select("*")
    .eq("profile_id", profileId)
    .gte("recorded_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
    .order("recorded_at", { ascending: true });
  return (data || []) as ScoreHistoryEntry[];
}

export async function generateMetadata({ params }: ProfilePageProps) {
  const { username } = await params;
  const profile = await getProfile(username);

  if (!profile) {
    return {
      title: "Profile Not Found - TrustBlade",
    };
  }

  return {
    title: `@${profile.username} - Trust Score: ${profile.trust_grade} - TrustBlade`,
    description: `View the credibility score and fact-checked claims for @${profile.username}. Trust Score: ${Math.round(profile.trust_score)} (${profile.trust_grade})`,
  };
}

export default async function ProfilePage({ params }: ProfilePageProps) {
  const { username } = await params;
  const profile = await getProfile(username);

  if (!profile) {
    notFound();
  }

  const scoreHistory = await getScoreHistory(profile.id);

  return (
    <main className="min-h-screen bg-slate-950">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-slate-900/80 backdrop-blur-lg border-b border-slate-800">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
              <span className="hidden sm:inline">Back</span>
            </Link>
            <div className="w-px h-6 bg-slate-700" />
            <Link href="/" className="flex items-center">
              <span className="font-bold text-white text-lg">TrustBlade</span>
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <WatchlistButton profileId={profile.id} />
            <div className="w-64 hidden md:block">
              <SearchBar />
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 py-8 space-y-8">
        {/* Profile Header */}
        <ErrorBoundary>
          <ProfileHeader profile={profile} />
        </ErrorBoundary>

        {/* Score History Chart */}
        <ErrorBoundary>
          <ScoreHistoryChart username={profile.username} initialData={scoreHistory} />
        </ErrorBoundary>

        {/* Topic Breakdown */}
        <ErrorBoundary>
          <TopicBreakdown
            username={profile.username}
            initialData={profile.topic_stats as TopicStats | undefined}
          />
        </ErrorBoundary>

        {/* Claims Section */}
        <ErrorBoundary>
          <div>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-white">
                Fact-Checked Claims
              </h2>
              <span className="px-3 py-1 rounded-full bg-slate-800 text-slate-400 text-sm">
                {profile.total_claims} total
              </span>
            </div>
            <ClaimFeed claims={profile.claims} showTweet />
          </div>
        </ErrorBoundary>
      </div>
    </main>
  );
}
