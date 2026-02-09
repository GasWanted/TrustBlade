-- ============================================
-- Migration 005: Advanced Features
-- Score history, watchlists, trending claims,
-- corrections, notifications, API keys
-- ============================================

-- 1. Score History (time-series snapshots)
CREATE TABLE IF NOT EXISTS score_history (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  trust_score NUMERIC(5,2) NOT NULL,
  trust_grade TEXT NOT NULL,
  total_claims INTEGER NOT NULL DEFAULT 0,
  true_count INTEGER NOT NULL DEFAULT 0,
  false_count INTEGER NOT NULL DEFAULT 0,
  misleading_count INTEGER NOT NULL DEFAULT 0,
  recorded_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_score_history_profile ON score_history(profile_id, recorded_at DESC);

-- 2. User Watchlists
CREATE TABLE IF NOT EXISTS user_watchlists (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, profile_id)
);

CREATE INDEX idx_watchlists_user ON user_watchlists(user_id);

-- 3. Trending Claims (denormalized)
CREATE TABLE IF NOT EXISTS trending_claims (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  claim_id UUID NOT NULL REFERENCES claims(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  claim_text TEXT NOT NULL,
  verdict TEXT NOT NULL,
  confidence NUMERIC(3,2) NOT NULL DEFAULT 0,
  category TEXT,
  username TEXT NOT NULL,
  display_name TEXT,
  avatar_url TEXT,
  trust_grade TEXT,
  upvotes INTEGER NOT NULL DEFAULT 0,
  downvotes INTEGER NOT NULL DEFAULT 0,
  comment_count INTEGER NOT NULL DEFAULT 0,
  engagement_score NUMERIC(10,2) NOT NULL DEFAULT 0,
  claim_created_at TIMESTAMPTZ NOT NULL,
  refreshed_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_trending_engagement ON trending_claims(engagement_score DESC);
CREATE INDEX idx_trending_created ON trending_claims(claim_created_at DESC);

-- 4. Corrections (self-corrections tracking)
CREATE TABLE IF NOT EXISTS corrections (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  original_claim_id UUID NOT NULL REFERENCES claims(id) ON DELETE CASCADE,
  correction_tweet_id TEXT,
  correction_text TEXT,
  acknowledged_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_corrections_profile ON corrections(profile_id);

-- 5. Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('score_change', 'new_claim', 'watchlist_activity', 'achievement', 'system')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  data JSONB DEFAULT '{}',
  read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON notifications(user_id, read, created_at DESC);

-- 6. API Keys
CREATE TABLE IF NOT EXISTS api_keys (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT 'Default',
  is_active BOOLEAN DEFAULT TRUE,
  daily_limit INTEGER NOT NULL DEFAULT 1000,
  daily_count INTEGER NOT NULL DEFAULT 0,
  daily_reset_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '1 day'),
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_api_keys_hash ON api_keys(key_hash);

-- 7. Add topic_stats column to profiles
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS topic_stats JSONB DEFAULT '{}';

-- ============================================
-- Functions & Triggers
-- ============================================

-- Record score history on trust_score change
CREATE OR REPLACE FUNCTION record_score_history()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.trust_score IS DISTINCT FROM NEW.trust_score THEN
    INSERT INTO score_history (profile_id, trust_score, trust_grade, total_claims, true_count, false_count, misleading_count)
    VALUES (NEW.id, NEW.trust_score, NEW.trust_grade, NEW.total_claims, NEW.true_count, NEW.false_count, NEW.misleading_count);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_record_score_history ON profiles;
CREATE TRIGGER trg_record_score_history
  AFTER UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION record_score_history();

-- Refresh trending claims
CREATE OR REPLACE FUNCTION refresh_trending_claims()
RETURNS void AS $$
BEGIN
  -- Clear existing trending data
  DELETE FROM trending_claims;

  -- Repopulate from claims + profiles
  INSERT INTO trending_claims (
    claim_id, profile_id, claim_text, verdict, confidence, category,
    username, display_name, avatar_url, trust_grade,
    upvotes, downvotes, comment_count, engagement_score, claim_created_at
  )
  SELECT
    c.id,
    c.profile_id,
    c.claim_text,
    c.verdict,
    c.confidence,
    c.category,
    p.username,
    p.display_name,
    p.avatar_url,
    p.trust_grade,
    COALESCE(c.upvotes, 0),
    COALESCE(c.downvotes, 0),
    COALESCE(c.comment_count, 0),
    -- engagement_score = (upvotes + downvotes + comments) * recency_factor
    (COALESCE(c.upvotes, 0) + COALESCE(c.downvotes, 0) + COALESCE(c.comment_count, 0))
      * GREATEST(1.0 - EXTRACT(EPOCH FROM (NOW() - c.created_at)) / (7 * 86400), 0.1),
    c.created_at
  FROM claims c
  JOIN profiles p ON p.id = c.profile_id
  WHERE c.created_at > NOW() - INTERVAL '30 days'
  ORDER BY engagement_score DESC
  LIMIT 200;
END;
$$ LANGUAGE plpgsql;

-- Refresh topic stats for a profile
CREATE OR REPLACE FUNCTION refresh_topic_stats(p_profile_id UUID)
RETURNS void AS $$
DECLARE
  stats JSONB;
BEGIN
  SELECT COALESCE(jsonb_object_agg(
    category,
    jsonb_build_object(
      'total', cnt,
      'true', true_cnt,
      'false', false_cnt,
      'misleading', misleading_cnt,
      'unverifiable', unverifiable_cnt,
      'accuracy', CASE WHEN cnt > 0 THEN ROUND((true_cnt::NUMERIC / cnt) * 100, 1) ELSE 0 END
    )
  ), '{}')
  INTO stats
  FROM (
    SELECT
      COALESCE(category, 'Uncategorized') AS category,
      COUNT(*) AS cnt,
      COUNT(*) FILTER (WHERE verdict = 'TRUE') AS true_cnt,
      COUNT(*) FILTER (WHERE verdict = 'FALSE') AS false_cnt,
      COUNT(*) FILTER (WHERE verdict = 'MISLEADING') AS misleading_cnt,
      COUNT(*) FILTER (WHERE verdict = 'UNVERIFIABLE') AS unverifiable_cnt
    FROM claims
    WHERE profile_id = p_profile_id
    GROUP BY COALESCE(category, 'Uncategorized')
  ) sub;

  UPDATE profiles SET topic_stats = stats WHERE id = p_profile_id;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- Row Level Security
-- ============================================

ALTER TABLE score_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_watchlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE trending_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE corrections ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;

-- Public read policies
CREATE POLICY "Public read score_history" ON score_history FOR SELECT USING (true);
CREATE POLICY "Public read trending_claims" ON trending_claims FOR SELECT USING (true);
CREATE POLICY "Public read corrections" ON corrections FOR SELECT USING (true);

-- Service role write (all tables)
CREATE POLICY "Service write score_history" ON score_history FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Service write trending_claims" ON trending_claims FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Service write corrections" ON corrections FOR ALL USING (true) WITH CHECK (true);

-- User-scoped policies for watchlists
CREATE POLICY "Users read own watchlists" ON user_watchlists FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users manage own watchlists" ON user_watchlists FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own watchlists" ON user_watchlists FOR DELETE USING (auth.uid() = user_id);

-- User-scoped policies for notifications
CREATE POLICY "Users read own notifications" ON notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users update own notifications" ON notifications FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Service write notifications" ON notifications FOR INSERT WITH CHECK (true);

-- User-scoped policies for API keys
CREATE POLICY "Users read own api_keys" ON api_keys FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users manage own api_keys" ON api_keys FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own api_keys" ON api_keys FOR DELETE USING (auth.uid() = user_id);
CREATE POLICY "Service write api_keys" ON api_keys FOR ALL USING (true) WITH CHECK (true);
