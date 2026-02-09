"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ThumbsUp,
  ThumbsDown,
  MessageCircle,
  Clock,
  TrendingUp,
  Flame,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Send,
  User,
  ChevronDown,
  ChevronUp,
  Shield,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import CommunityVerdictBadge from "@/components/CommunityVerdictBadge";
import HumanVerdictForm from "@/components/HumanVerdictForm";

interface Profile {
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  trust_grade: string;
  trust_score: number;
}

interface Tweet {
  tweet_id: string;
  text: string;
}

interface Claim {
  id: string;
  claim_text: string;
  verdict: "TRUE" | "FALSE" | "MISLEADING" | "UNVERIFIABLE";
  confidence: number;
  explanation: string;
  upvotes: number;
  downvotes: number;
  comment_count: number;
  community_verdict: string | null;
  community_confidence: number;
  community_verdict_count: number;
  needs_human_review: boolean;
  created_at: string;
  profiles: Profile;
  tweets: Tweet | null;
}

interface Comment {
  id: string;
  user_id: string;
  user_name: string;
  user_avatar: string | null;
  content: string;
  created_at: string;
}

interface AuthUser {
  id: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
}

const VERDICT_CONFIG = {
  TRUE: { icon: CheckCircle, color: "text-emerald-500", bg: "bg-emerald-100" },
  FALSE: { icon: XCircle, color: "text-red-500", bg: "bg-red-100" },
  MISLEADING: { icon: AlertTriangle, color: "text-amber-500", bg: "bg-amber-100" },
  UNVERIFIABLE: { icon: AlertTriangle, color: "text-slate-500", bg: "bg-slate-100" },
};

const GRADE_COLORS: Record<string, string> = {
  "A+": "bg-emerald-500", A: "bg-emerald-500", "A-": "bg-emerald-400",
  "B+": "bg-green-500", B: "bg-green-400", "B-": "bg-lime-500",
  "C+": "bg-yellow-500", C: "bg-amber-500", "C-": "bg-orange-500",
  D: "bg-orange-600", F: "bg-red-500",
};

function timeAgo(date: string): string {
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
  return new Date(date).toLocaleDateString();
}

export default function FeedPage() {
  const [claims, setClaims] = useState<Claim[]>([]);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState<"newest" | "top" | "controversial">("newest");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [userVotes, setUserVotes] = useState<Record<string, string | null>>({});
  const [expandedComments, setExpandedComments] = useState<Set<string>>(new Set());
  const [comments, setComments] = useState<Record<string, Comment[]>>({});
  const [newComment, setNewComment] = useState<Record<string, string>>({});
  const [submittingComment, setSubmittingComment] = useState<string | null>(null);
  const [expandedVerdictForm, setExpandedVerdictForm] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Check auth
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setUser({
          id: session.user.id,
          email: session.user.email || "",
          displayName: session.user.user_metadata?.full_name || null,
          avatarUrl: session.user.user_metadata?.avatar_url || null,
        });
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      if (session?.user) {
        setUser({
          id: session.user.id,
          email: session.user.email || "",
          displayName: session.user.user_metadata?.full_name || null,
          avatarUrl: session.user.user_metadata?.avatar_url || null,
        });
      } else {
        setUser(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    fetchFeed();
  }, [sort]);

  async function fetchFeed() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/feed?sort=${sort}`);
      const data = await res.json();
      if (!res.ok) {
        console.error("Feed API error:", data);
        setError(data.error || `API returned ${res.status}`);
        setClaims([]);
        return;
      }
      setClaims(data.claims || []);
    } catch (error) {
      console.error("Failed to fetch feed:", error);
      setError(error instanceof Error ? error.message : "Failed to fetch feed");
    } finally {
      setLoading(false);
    }
  }

  async function handleVote(claimId: string, voteType: "upvote" | "downvote") {
    if (!user) {
      // Prompt to sign in
      await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/feed` },
      });
      return;
    }

    try {
      const res = await fetch(`/api/claims/${claimId}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, voteType }),
      });
      const data = await res.json();

      // Update local state
      setUserVotes((prev) => ({ ...prev, [claimId]: data.voteType }));

      // Update claim vote counts
      setClaims((prev) =>
        prev.map((claim) => {
          if (claim.id !== claimId) return claim;

          let { upvotes, downvotes } = claim;
          const prevVote = userVotes[claimId];

          if (data.action === "added") {
            if (voteType === "upvote") upvotes++;
            else downvotes++;
          } else if (data.action === "removed") {
            if (prevVote === "upvote") upvotes--;
            else if (prevVote === "downvote") downvotes--;
          } else if (data.action === "changed") {
            if (voteType === "upvote") {
              upvotes++;
              downvotes--;
            } else {
              downvotes++;
              upvotes--;
            }
          }

          return { ...claim, upvotes: Math.max(0, upvotes), downvotes: Math.max(0, downvotes) };
        })
      );
    } catch (error) {
      console.error("Vote failed:", error);
    }
  }

  async function toggleComments(claimId: string) {
    const newExpanded = new Set(expandedComments);
    if (newExpanded.has(claimId)) {
      newExpanded.delete(claimId);
    } else {
      newExpanded.add(claimId);
      // Fetch comments if not already loaded
      if (!comments[claimId]) {
        try {
          const res = await fetch(`/api/claims/${claimId}/comments`);
          const data = await res.json();
          setComments((prev) => ({ ...prev, [claimId]: data }));
        } catch (error) {
          console.error("Failed to fetch comments:", error);
        }
      }
    }
    setExpandedComments(newExpanded);
  }

  async function submitComment(claimId: string) {
    if (!user || !newComment[claimId]?.trim()) return;

    setSubmittingComment(claimId);
    try {
      const res = await fetch(`/api/claims/${claimId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          userName: user.displayName || user.email,
          userAvatar: user.avatarUrl,
          content: newComment[claimId],
        }),
      });
      const comment = await res.json();

      setComments((prev) => ({
        ...prev,
        [claimId]: [...(prev[claimId] || []), comment],
      }));
      setNewComment((prev) => ({ ...prev, [claimId]: "" }));

      // Update comment count
      setClaims((prev) =>
        prev.map((claim) =>
          claim.id === claimId
            ? { ...claim, comment_count: claim.comment_count + 1 }
            : claim
        )
      );
    } catch (error) {
      console.error("Failed to submit comment:", error);
    } finally {
      setSubmittingComment(null);
    }
  }

  return (
    <main className="min-h-screen bg-white">
      {/* Sort Tabs */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-4">
          <div className="flex gap-1">
            {[
              { key: "newest", label: "Newest", icon: Clock },
              { key: "top", label: "Top", icon: TrendingUp },
              { key: "controversial", label: "Hot", icon: Flame },
            ].map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setSort(key as typeof sort)}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                  sort === key
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Feed */}
      <div className="max-w-3xl mx-auto px-4 py-6">
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-xl p-6 animate-pulse">
                <div className="h-4 bg-slate-200 rounded w-1/4 mb-4" />
                <div className="h-20 bg-slate-200 rounded mb-4" />
                <div className="h-4 bg-slate-200 rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="text-center py-12">
            <p className="text-red-500 font-medium mb-2">Failed to load feed</p>
            <p className="text-sm text-slate-500">{error}</p>
          </div>
        ) : claims.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-slate-500">No fact checks yet. Be the first!</p>
          </div>
        ) : (
          <div className="space-y-4">
            {claims.map((claim) => {
              const config = VERDICT_CONFIG[claim.verdict] || VERDICT_CONFIG.UNVERIFIABLE;
              const Icon = config.icon;
              const gradeColor = GRADE_COLORS[claim.profiles?.trust_grade] || "bg-slate-500";
              const isExpanded = expandedComments.has(claim.id);
              const claimComments = comments[claim.id] || [];

              return (
                <div key={claim.id} className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                  {/* Header */}
                  <div className="p-4 border-b border-slate-100">
                    <div className="flex items-center justify-between">
                      <Link
                        href={`/profile/${claim.profiles?.username}`}
                        className="flex items-center gap-3 group"
                      >
                        <div className="relative">
                          {claim.profiles?.avatar_url ? (
                            <img
                              src={claim.profiles.avatar_url}
                              alt=""
                              className="w-10 h-10 rounded-full"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center">
                              <span className="text-slate-500 font-medium">
                                {claim.profiles?.username?.[0]?.toUpperCase()}
                              </span>
                            </div>
                          )}
                          <span
                            className={`absolute -bottom-1 -right-1 w-5 h-5 ${gradeColor} rounded-full flex items-center justify-center text-[9px] font-bold text-white border-2 border-white`}
                          >
                            {claim.profiles?.trust_grade}
                          </span>
                        </div>
                        <div>
                          <p className="font-medium text-slate-900 group-hover:text-blue-600">
                            {claim.profiles?.display_name || claim.profiles?.username}
                          </p>
                          <p className="text-sm text-slate-500">
                            @{claim.profiles?.username} · {timeAgo(claim.created_at)}
                          </p>
                        </div>
                      </Link>

                      <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full ${config.bg}`}>
                        <Icon className={`w-4 h-4 ${config.color}`} />
                        <span className={`text-xs font-semibold ${config.color}`}>
                          {claim.verdict}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Claim Content */}
                  <div className="p-4">
                    <p className="text-slate-700 italic mb-3">&ldquo;{claim.claim_text}&rdquo;</p>
                    <p className="text-sm text-slate-600">{claim.explanation}</p>

                    {/* Community Verdict */}
                    {claim.community_verdict_count > 0 && (
                      <div className="mt-3">
                        <CommunityVerdictBadge
                          communityVerdict={claim.community_verdict}
                          communityConfidence={claim.community_confidence}
                          reviewerCount={claim.community_verdict_count}
                          aiVerdict={claim.verdict}
                        />
                      </div>
                    )}

                    {/* Needs Review Badge */}
                    {claim.needs_human_review && (
                      <div className="mt-2 flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5 text-amber-500" />
                        <span className="text-xs text-amber-600 font-medium">Needs human review</span>
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 flex items-center gap-4">
                    <button
                      onClick={() => handleVote(claim.id, "upvote")}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
                        userVotes[claim.id] === "upvote"
                          ? "bg-emerald-100 text-emerald-600"
                          : "hover:bg-slate-200 text-slate-600"
                      }`}
                    >
                      <ThumbsUp className="w-4 h-4" />
                      <span className="text-sm font-medium">{claim.upvotes}</span>
                    </button>

                    <button
                      onClick={() => handleVote(claim.id, "downvote")}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
                        userVotes[claim.id] === "downvote"
                          ? "bg-red-100 text-red-600"
                          : "hover:bg-slate-200 text-slate-600"
                      }`}
                    >
                      <ThumbsDown className="w-4 h-4" />
                      <span className="text-sm font-medium">{claim.downvotes}</span>
                    </button>

                    {user && (
                      <button
                        onClick={() => {
                          const newSet = new Set(expandedVerdictForm);
                          if (newSet.has(claim.id)) newSet.delete(claim.id);
                          else newSet.add(claim.id);
                          setExpandedVerdictForm(newSet);
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-slate-200 text-slate-600 transition-colors"
                      >
                        <Shield className="w-4 h-4" />
                        <span className="text-sm font-medium">Verdict</span>
                      </button>
                    )}

                    <button
                      onClick={() => toggleComments(claim.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-slate-200 text-slate-600 transition-colors ml-auto"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span className="text-sm font-medium">{claim.comment_count}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  {/* Human Verdict Form */}
                  {expandedVerdictForm.has(claim.id) && user && (
                    <div className="px-4 py-3 border-t border-slate-200">
                      <HumanVerdictForm
                        claimId={claim.id}
                        aiVerdict={claim.verdict}
                        onSubmit={async (data) => {
                          await fetch(`/api/claims/${claim.id}/human-verdict`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ userId: user.id, ...data }),
                          });
                          const newSet = new Set(expandedVerdictForm);
                          newSet.delete(claim.id);
                          setExpandedVerdictForm(newSet);
                          fetchFeed();
                        }}
                      />
                    </div>
                  )}

                  {/* Comments Section */}
                  {isExpanded && (
                    <div className="border-t border-slate-200 bg-slate-50">
                      {/* Comment List */}
                      {claimComments.length > 0 && (
                        <div className="p-4 space-y-3">
                          {claimComments.map((comment) => (
                            <div key={comment.id} className="flex gap-3">
                              {comment.user_avatar ? (
                                <img
                                  src={comment.user_avatar}
                                  alt=""
                                  className="w-8 h-8 rounded-full"
                                />
                              ) : (
                                <div className="w-8 h-8 rounded-full bg-slate-300 flex items-center justify-center">
                                  <User className="w-4 h-4 text-slate-500" />
                                </div>
                              )}
                              <div className="flex-1">
                                <div className="bg-white rounded-lg px-3 py-2 border border-slate-200">
                                  <p className="text-sm font-medium text-slate-900">
                                    {comment.user_name}
                                  </p>
                                  <p className="text-sm text-slate-700">{comment.content}</p>
                                </div>
                                <p className="text-xs text-slate-400 mt-1">
                                  {timeAgo(comment.created_at)}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Add Comment */}
                      {user ? (
                        <div className="p-4 border-t border-slate-200">
                          <div className="flex gap-3">
                            {user.avatarUrl ? (
                              <img src={user.avatarUrl} alt="" className="w-8 h-8 rounded-full" />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-slate-300 flex items-center justify-center">
                                <User className="w-4 h-4 text-slate-500" />
                              </div>
                            )}
                            <div className="flex-1 flex gap-2">
                              <input
                                type="text"
                                value={newComment[claim.id] || ""}
                                onChange={(e) =>
                                  setNewComment((prev) => ({
                                    ...prev,
                                    [claim.id]: e.target.value,
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" && !e.shiftKey) {
                                    e.preventDefault();
                                    submitComment(claim.id);
                                  }
                                }}
                                placeholder="Add a comment..."
                                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                              />
                              <button
                                onClick={() => submitComment(claim.id)}
                                disabled={!newComment[claim.id]?.trim() || submittingComment === claim.id}
                                className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                <Send className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="p-4 border-t border-slate-200 text-center">
                          <button
                            onClick={() =>
                              supabase.auth.signInWithOAuth({
                                provider: "google",
                                options: { redirectTo: `${window.location.origin}/feed` },
                              })
                            }
                            className="text-sm text-blue-600 hover:text-blue-700 font-medium"
                          >
                            Sign in to comment
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
