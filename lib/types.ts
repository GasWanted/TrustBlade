// Database types for TrustBlade

export type Verdict = "TRUE" | "FALSE" | "MISLEADING" | "UNVERIFIABLE";

export type TrustGrade = "A+" | "A" | "A-" | "B+" | "B" | "B-" | "C+" | "C" | "C-" | "D" | "F";

export type TweetType = "original" | "quote" | "retweet" | "reply";

export type IndexStatus = "pending" | "active" | "paused" | "ineligible";

export interface Profile {
  id: string;
  username: string;
  twitter_id: string | null;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  followers_count: number;
  following_count: number;
  tweet_count: number;
  is_verified: boolean;
  account_created_at: string | null;
  trust_score: number;
  trust_grade: TrustGrade;
  total_claims: number;
  true_count: number;
  false_count: number;
  misleading_count: number;
  unverifiable_count: number;
  // Eligibility & Indexing
  is_eligible: boolean;
  eligibility_checked_at: string | null;
  index_status: IndexStatus;
  last_indexed_at: string | null;
  last_analyzed_at: string | null;
  // Topic breakdown
  topic_stats?: TopicStats;
  created_at: string;
  updated_at: string;
}

export interface Tweet {
  id: string;
  tweet_id: string;
  profile_id: string;
  text: string;
  tweet_type: TweetType;
  // For quote tweets and replies
  quoted_tweet_id: string | null;
  reply_to_tweet_id: string | null;
  reply_to_user_id: string | null;
  // Original tweet author (for retweets/quotes)
  original_author_username: string | null;
  original_author_id: string | null;
  // Engagement
  likes_count: number;
  retweets_count: number;
  replies_count: number;
  views_count: number;
  tweet_created_at: string | null;
  analyzed_at: string;
  created_at: string;
}

export interface Claim {
  id: string;
  profile_id: string;
  tweet_id: string;
  claim_text: string;
  verdict: Verdict;
  confidence: number;
  explanation: string | null;
  category: string | null;
  created_at: string;
  updated_at: string;
  // Joined data
  tweet?: Tweet;
  sources?: Source[];
}

export interface Source {
  id: string;
  claim_id: string;
  url: string;
  title: string | null;
  snippet: string | null;
  domain: string | null;
  supports_claim: boolean | null;
  relevance_score: number;
  created_at: string;
}

// API Response types
export interface ProfileWithClaims extends Profile {
  claims: Claim[];
}

export interface SearchResult {
  profiles: Profile[];
  total: number;
}

export interface FactCheckRequest {
  tweet_text: string;
  tweet_id?: string;
  username: string;
}

export interface ExtractedClaim {
  claim_text: string;
  category?: string;
}

export interface FactCheckResult {
  claim_text: string;
  verdict: Verdict;
  confidence: number;
  explanation: string;
  sources: {
    url: string;
    title: string;
    snippet: string;
    supports_claim: boolean;
  }[];
  category?: string;
}

export interface FactCheckResponse {
  success: boolean;
  profile?: Profile;
  claims?: FactCheckResult[];
  error?: string;
}

// Indexed account tracking
export interface IndexedAccount {
  id: string;
  profile_id: string;
  priority: number; // 1-10, higher = more frequent checks
  check_interval_hours: number;
  last_check_at: string | null;
  next_check_at: string | null;
  tweets_checked: number;
  claims_found: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  // Joined
  profile?: Profile;
}

// Insert types for creating new records
export interface ProfileInsert {
  username: string;
  twitter_id?: string | null;
  display_name?: string | null;
  avatar_url?: string | null;
  bio?: string | null;
  followers_count?: number;
  following_count?: number;
  tweet_count?: number;
  is_verified?: boolean;
  account_created_at?: string | null;
  is_eligible?: boolean;
  index_status?: IndexStatus;
}

export interface TweetInsert {
  tweet_id: string;
  profile_id: string;
  text: string;
  tweet_type?: TweetType;
  quoted_tweet_id?: string | null;
  reply_to_tweet_id?: string | null;
  reply_to_user_id?: string | null;
  original_author_username?: string | null;
  original_author_id?: string | null;
  likes_count?: number;
  retweets_count?: number;
  replies_count?: number;
  views_count?: number;
  tweet_created_at?: string | null;
}

export interface IndexedAccountInsert {
  profile_id: string;
  priority?: number;
  check_interval_hours?: number;
  is_active?: boolean;
}

export interface ClaimInsert {
  profile_id: string;
  tweet_id: string;
  claim_text: string;
  verdict: Verdict;
  confidence: number;
  explanation?: string | null;
  category?: string | null;
}

export interface SourceInsert {
  claim_id: string;
  url: string;
  title?: string | null;
  snippet?: string | null;
  domain?: string | null;
  supports_claim?: boolean | null;
  relevance_score?: number;
}

// Database types for Supabase
export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: ProfileInsert;
        Update: Partial<ProfileInsert>;
      };
      tweets: {
        Row: Tweet;
        Insert: TweetInsert;
        Update: Partial<TweetInsert>;
      };
      claims: {
        Row: Claim;
        Insert: ClaimInsert;
        Update: Partial<ClaimInsert>;
      };
      sources: {
        Row: Source;
        Insert: SourceInsert;
        Update: Partial<SourceInsert>;
      };
    };
  };
}

// ============================================
// Advanced Feature Types
// ============================================

export interface ScoreHistoryEntry {
  id: string;
  profile_id: string;
  trust_score: number;
  trust_grade: TrustGrade;
  total_claims: number;
  true_count: number;
  false_count: number;
  misleading_count: number;
  recorded_at: string;
}

export interface TopicStat {
  total: number;
  true: number;
  false: number;
  misleading: number;
  unverifiable: number;
  accuracy: number;
}

export type TopicStats = Record<string, TopicStat>;

export interface WatchlistEntry {
  id: string;
  user_id: string;
  profile_id: string;
  created_at: string;
  profile?: Profile;
}

export type NotificationType = "score_change" | "new_claim" | "watchlist_activity" | "achievement" | "system";

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  message: string;
  data: Record<string, unknown>;
  read: boolean;
  created_at: string;
}

export interface TrendingClaim {
  id: string;
  claim_id: string;
  profile_id: string;
  claim_text: string;
  verdict: Verdict;
  confidence: number;
  category: string | null;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  trust_grade: TrustGrade;
  upvotes: number;
  downvotes: number;
  comment_count: number;
  engagement_score: number;
  claim_created_at: string;
  refreshed_at: string;
}

export interface Correction {
  id: string;
  profile_id: string;
  original_claim_id: string;
  correction_tweet_id: string | null;
  correction_text: string | null;
  acknowledged_at: string;
  created_at: string;
}

export interface ApiKey {
  id: string;
  user_id: string;
  key_hash: string;
  name: string;
  is_active: boolean;
  daily_limit: number;
  daily_count: number;
  daily_reset_at: string;
  last_used_at: string | null;
  created_at: string;
}

export interface CompareResponse {
  profiles: Profile[];
  comparison: {
    highest_score: string;
    lowest_score: string;
    most_claims: string;
  };
}

export interface BatchResponse {
  profiles: Record<string, Profile | null>;
  found: number;
  not_found: string[];
}

export interface EmbedData {
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  trust_score: number;
  trust_grade: TrustGrade;
  total_claims: number;
  true_count: number;
  false_count: number;
  misleading_count: number;
}

export interface LeaderboardFilters {
  category?: string;
  minClaims?: number;
  sort?: "score" | "claims" | "karma";
  limit?: number;
  offset?: number;
}

// ============================================
// Karma & Community Verdict Types
// ============================================

export interface KarmaBreakdown {
  ai_alignment: number;
  community: number;
  streak: number;
  endorsements: number;
}

export interface FactCheckerProfile {
  id: string;
  user_id: string;
  email: string;
  display_name: string | null;
  avatar_url: string | null;
  total_points: number;
  claims_submitted: number;
  claims_verified: number;
  accuracy_rate: number;
  rank_position: number | null;
  rank_title: string;
  current_streak: number;
  longest_streak: number;
  last_activity_at: string | null;
  // Karma fields
  karma_score: number;
  karma_breakdown: KarmaBreakdown;
  ai_agreement_rate: number;
  ai_agreement_count: number;
  peer_endorsement_count: number;
  karma_last_decayed_at: string;
  is_eligible_for_review: boolean;
  created_at: string;
  updated_at: string;
}

export interface HumanVerdict {
  id: string;
  claim_id: string;
  fact_checker_id: string;
  verdict: Verdict;
  confidence: number;
  reasoning: string | null;
  agrees_with_ai: boolean | null;
  karma_weight: number;
  created_at: string;
  updated_at: string;
  // Joined
  fact_checker?: {
    display_name: string | null;
    avatar_url: string | null;
    rank_title: string;
    karma_score: number;
  };
}

export interface RecheckQueueItem {
  id: string;
  claim_id: string;
  ai_verdict: string;
  ai_confidence: number;
  priority: number;
  status: "queued" | "claimed" | "completed" | "escalated";
  claimed_by: string | null;
  claimed_at: string | null;
  completed_at: string | null;
  created_at: string;
  // Joined
  claim?: {
    claim_text: string;
    category: string | null;
    profiles?: {
      username: string;
      display_name: string | null;
    };
  };
}

export interface PeerEndorsement {
  id: string;
  endorser_id: string;
  endorsee_id: string;
  endorser_rank_title: string;
  created_at: string;
  // Joined
  endorser?: {
    display_name: string | null;
    avatar_url: string | null;
    rank_title: string;
  };
}

export interface KarmaHistoryEntry {
  id: string;
  fact_checker_id: string;
  karma_score: number;
  karma_breakdown: KarmaBreakdown;
  event_type: "verdict" | "endorsement" | "decay" | "recalculation" | "bonus";
  created_at: string;
}

export interface CommunityVerdictSummary {
  community_verdict: Verdict | null;
  community_confidence: number;
  community_verdict_count: number;
  needs_human_review: boolean;
  human_review_status: string | null;
}

// ============================================
// B2B & Premium Types
// ============================================

export type ApiTier = "free" | "premium" | "enterprise";

export type ScoreTrend = "improving" | "stable" | "declining";

export interface BusinessAccount {
  id: string;
  user_id: string;
  company_name: string;
  contact_email: string;
  is_premium: boolean;
  max_reports_per_month: number;
  reports_generated_this_month: number;
  month_reset_at: string;
  created_at: string;
  updated_at: string;
}

export interface BusinessWatchlist {
  id: string;
  business_id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
  // Joined
  items?: BusinessWatchlistItem[];
}

export interface BusinessWatchlistItem {
  id: string;
  watchlist_id: string;
  profile_id: string;
  notes: string | null;
  added_at: string;
  // Joined
  profile?: Profile;
}

export interface RedFlag {
  type: string;
  severity: "low" | "medium" | "high";
  description: string;
  data?: Record<string, unknown>;
}

export interface CredibilityReportData {
  profile: {
    username: string;
    display_name: string | null;
    trust_score: number;
    trust_grade: TrustGrade;
    total_claims: number;
    followers_count: number;
  };
  brand_safety_score: number;
  score_trend: ScoreTrend;
  topic_breakdown: Record<string, {
    total: number;
    accuracy: number;
    category_avg_accuracy: number;
  }>;
  verdict_distribution: {
    true_pct: number;
    false_pct: number;
    misleading_pct: number;
    unverifiable_pct: number;
  };
  score_history: { trust_score: number; recorded_at: string }[];
  red_flags: RedFlag[];
  generated_at: string;
}

export interface CredibilityReport {
  id: string;
  business_id: string;
  profile_id: string;
  report_data: CredibilityReportData;
  brand_safety_score: number;
  score_trend: string;
  red_flags: RedFlag[];
  created_at: string;
}

export interface Webhook {
  id: string;
  business_id: string;
  url: string;
  secret: string;
  events: string[];
  is_active: boolean;
  failure_count: number;
  last_triggered_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface InfluencerDiscoveryFilters {
  category?: string;
  minScore?: number;
  maxScore?: number;
  minFollowers?: number;
  maxFollowers?: number;
  grade?: TrustGrade;
  trend?: ScoreTrend;
  limit?: number;
  offset?: number;
}

export interface InfluencerDiscoveryResult {
  profiles: Profile[];
  total: number;
  filters: InfluencerDiscoveryFilters;
}

export interface ApiUsageStats {
  daily_count: number;
  daily_limit: number;
  monthly_reports: number;
  max_reports_per_month: number;
  tier: ApiTier;
  top_endpoints: { endpoint: string; count: number }[];
}
