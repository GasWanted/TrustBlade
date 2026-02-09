-- Migration: Fact-Checker Users & Points System
-- Run this in Supabase SQL Editor

-- =====================================================
-- 1. FACT CHECKERS TABLE (linked to Supabase Auth)
-- =====================================================

CREATE TABLE IF NOT EXISTS fact_checkers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  display_name TEXT,
  avatar_url TEXT,
  -- Points & Stats
  total_points INTEGER DEFAULT 0,
  claims_submitted INTEGER DEFAULT 0,
  claims_verified INTEGER DEFAULT 0, -- Claims that were later confirmed accurate
  accuracy_rate NUMERIC(5,2) DEFAULT 0,
  -- Ranking
  rank_position INTEGER,
  rank_title TEXT DEFAULT 'Novice', -- Novice, Contributor, Verified, Expert, Master
  -- Streak & Activity
  current_streak INTEGER DEFAULT 0,
  longest_streak INTEGER DEFAULT 0,
  last_activity_at TIMESTAMPTZ,
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_fact_checkers_user_id ON fact_checkers(user_id);
CREATE INDEX IF NOT EXISTS idx_fact_checkers_points ON fact_checkers(total_points DESC);
CREATE INDEX IF NOT EXISTS idx_fact_checkers_rank ON fact_checkers(rank_position ASC);

-- =====================================================
-- 2. FACT CHECK SUBMISSIONS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS fact_check_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fact_checker_id UUID NOT NULL REFERENCES fact_checkers(id) ON DELETE CASCADE,
  claim_id UUID REFERENCES claims(id) ON DELETE SET NULL,
  tweet_id UUID REFERENCES tweets(id) ON DELETE SET NULL,
  profile_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  -- Submission details
  tweet_text TEXT NOT NULL,
  tweet_url TEXT,
  twitter_username TEXT NOT NULL,
  -- Points awarded
  points_earned INTEGER DEFAULT 0,
  -- Status
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'rejected', 'duplicate')),
  rejection_reason TEXT,
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  processed_at TIMESTAMPTZ
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_submissions_checker ON fact_check_submissions(fact_checker_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_submissions_status ON fact_check_submissions(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_submissions_tweet ON fact_check_submissions(tweet_url);

-- =====================================================
-- 3. POINTS CONFIGURATION
-- =====================================================

CREATE TABLE IF NOT EXISTS points_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action TEXT UNIQUE NOT NULL,
  points INTEGER NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default point values
INSERT INTO points_config (action, points, description) VALUES
  ('submit_tweet', 5, 'Points for submitting a tweet for fact-checking'),
  ('claim_true', 10, 'Bonus points when claim is verified TRUE'),
  ('claim_false', 15, 'Bonus points when claim is verified FALSE (harder to find)'),
  ('claim_misleading', 12, 'Bonus points when claim is verified MISLEADING'),
  ('first_submission', 20, 'First-time submission bonus'),
  ('daily_streak', 5, 'Bonus for maintaining daily activity streak'),
  ('weekly_bonus', 25, 'Weekly activity bonus (7+ submissions)'),
  ('accuracy_bonus', 50, 'Bonus for 90%+ accuracy rate (min 10 submissions)')
ON CONFLICT (action) DO NOTHING;

-- =====================================================
-- 4. RANK THRESHOLDS
-- =====================================================

CREATE TABLE IF NOT EXISTS rank_thresholds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rank_title TEXT UNIQUE NOT NULL,
  min_points INTEGER NOT NULL,
  badge_color TEXT,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO rank_thresholds (rank_title, min_points, badge_color, description) VALUES
  ('Novice', 0, '#94a3b8', 'Just getting started'),
  ('Contributor', 100, '#3b82f6', 'Active fact-checker'),
  ('Verified', 500, '#22c55e', 'Trusted contributor'),
  ('Expert', 2000, '#a855f7', 'Highly skilled fact-checker'),
  ('Master', 10000, '#f59e0b', 'Elite truth-seeker')
ON CONFLICT (rank_title) DO NOTHING;

-- =====================================================
-- 5. ACHIEVEMENTS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  points_reward INTEGER DEFAULT 0,
  requirement_type TEXT, -- 'submissions', 'points', 'streak', 'accuracy'
  requirement_value INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO achievements (code, name, description, icon, points_reward, requirement_type, requirement_value) VALUES
  ('first_check', 'First Steps', 'Submit your first fact-check', '🎯', 10, 'submissions', 1),
  ('ten_checks', 'Getting Serious', 'Submit 10 fact-checks', '🔟', 25, 'submissions', 10),
  ('fifty_checks', 'Dedicated', 'Submit 50 fact-checks', '⭐', 50, 'submissions', 50),
  ('hundred_checks', 'Centurion', 'Submit 100 fact-checks', '💯', 100, 'submissions', 100),
  ('week_streak', 'Week Warrior', 'Maintain a 7-day streak', '🔥', 30, 'streak', 7),
  ('month_streak', 'Monthly Master', 'Maintain a 30-day streak', '🏆', 100, 'streak', 30),
  ('sharp_eye', 'Sharp Eye', 'Achieve 90% accuracy', '👁️', 75, 'accuracy', 90),
  ('truth_seeker', 'Truth Seeker', 'Find 10 FALSE claims', '🔍', 50, 'false_claims', 10)
ON CONFLICT (code) DO NOTHING;

-- =====================================================
-- 6. USER ACHIEVEMENTS (junction table)
-- =====================================================

CREATE TABLE IF NOT EXISTS user_achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fact_checker_id UUID NOT NULL REFERENCES fact_checkers(id) ON DELETE CASCADE,
  achievement_id UUID NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
  earned_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(fact_checker_id, achievement_id)
);

-- =====================================================
-- 7. FUNCTION: Award points to a fact-checker
-- =====================================================

CREATE OR REPLACE FUNCTION award_points(
  p_fact_checker_id UUID,
  p_action TEXT,
  p_submission_id UUID DEFAULT NULL
)
RETURNS INTEGER AS $$
DECLARE
  v_points INTEGER;
  v_new_total INTEGER;
  v_new_rank TEXT;
BEGIN
  -- Get points for action
  SELECT points INTO v_points FROM points_config WHERE action = p_action AND is_active = TRUE;

  IF v_points IS NULL THEN
    RETURN 0;
  END IF;

  -- Update fact-checker points
  UPDATE fact_checkers
  SET
    total_points = total_points + v_points,
    updated_at = NOW()
  WHERE id = p_fact_checker_id
  RETURNING total_points INTO v_new_total;

  -- Update submission if provided
  IF p_submission_id IS NOT NULL THEN
    UPDATE fact_check_submissions
    SET points_earned = points_earned + v_points
    WHERE id = p_submission_id;
  END IF;

  -- Update rank if needed
  SELECT rank_title INTO v_new_rank
  FROM rank_thresholds
  WHERE min_points <= v_new_total
  ORDER BY min_points DESC
  LIMIT 1;

  IF v_new_rank IS NOT NULL THEN
    UPDATE fact_checkers
    SET rank_title = v_new_rank
    WHERE id = p_fact_checker_id AND rank_title != v_new_rank;
  END IF;

  RETURN v_points;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- 8. FUNCTION: Update fact-checker rankings
-- =====================================================

CREATE OR REPLACE FUNCTION update_fact_checker_rankings()
RETURNS VOID AS $$
BEGIN
  WITH ranked AS (
    SELECT
      id,
      ROW_NUMBER() OVER (ORDER BY total_points DESC, claims_submitted DESC, created_at ASC) as new_rank
    FROM fact_checkers
    WHERE total_points > 0
  )
  UPDATE fact_checkers fc
  SET rank_position = r.new_rank
  FROM ranked r
  WHERE fc.id = r.id;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- 9. FUNCTION: Get or create fact-checker from auth user
-- =====================================================

CREATE OR REPLACE FUNCTION get_or_create_fact_checker(
  p_user_id UUID,
  p_email TEXT,
  p_display_name TEXT DEFAULT NULL,
  p_avatar_url TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  v_fact_checker_id UUID;
BEGIN
  -- Check if exists
  SELECT id INTO v_fact_checker_id
  FROM fact_checkers
  WHERE user_id = p_user_id;

  IF v_fact_checker_id IS NULL THEN
    -- Create new fact-checker
    INSERT INTO fact_checkers (user_id, email, display_name, avatar_url)
    VALUES (p_user_id, p_email, COALESCE(p_display_name, split_part(p_email, '@', 1)), p_avatar_url)
    RETURNING id INTO v_fact_checker_id;
  ELSE
    -- Update existing
    UPDATE fact_checkers
    SET
      email = p_email,
      display_name = COALESCE(p_display_name, display_name),
      avatar_url = COALESCE(p_avatar_url, avatar_url),
      updated_at = NOW()
    WHERE id = v_fact_checker_id;
  END IF;

  RETURN v_fact_checker_id;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- 10. RLS POLICIES
-- =====================================================

ALTER TABLE fact_checkers ENABLE ROW LEVEL SECURITY;
ALTER TABLE fact_check_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE points_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE rank_thresholds ENABLE ROW LEVEL SECURITY;
ALTER TABLE achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_achievements ENABLE ROW LEVEL SECURITY;

-- Public read for leaderboards
CREATE POLICY "Public read fact_checkers" ON fact_checkers FOR SELECT USING (true);
CREATE POLICY "Public read points_config" ON points_config FOR SELECT USING (true);
CREATE POLICY "Public read rank_thresholds" ON rank_thresholds FOR SELECT USING (true);
CREATE POLICY "Public read achievements" ON achievements FOR SELECT USING (true);

-- Users can read their own submissions
CREATE POLICY "Users read own submissions" ON fact_check_submissions
  FOR SELECT USING (
    fact_checker_id IN (SELECT id FROM fact_checkers WHERE user_id = auth.uid())
  );

-- Users can read their own achievements
CREATE POLICY "Users read own achievements" ON user_achievements
  FOR SELECT USING (
    fact_checker_id IN (SELECT id FROM fact_checkers WHERE user_id = auth.uid())
  );

-- Service role can do everything
CREATE POLICY "Service write fact_checkers" ON fact_checkers FOR ALL USING (true);
CREATE POLICY "Service write submissions" ON fact_check_submissions FOR ALL USING (true);
CREATE POLICY "Service write user_achievements" ON user_achievements FOR ALL USING (true);

-- =====================================================
-- 11. TRIGGER: Update rankings periodically
-- =====================================================

CREATE OR REPLACE FUNCTION trigger_update_rankings()
RETURNS TRIGGER AS $$
BEGIN
  -- Only update rankings when points change significantly
  IF TG_OP = 'UPDATE' AND NEW.total_points != OLD.total_points THEN
    PERFORM update_fact_checker_rankings();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_rankings_on_points ON fact_checkers;
CREATE TRIGGER update_rankings_on_points
  AFTER UPDATE ON fact_checkers
  FOR EACH ROW
  EXECUTE FUNCTION trigger_update_rankings();

COMMENT ON TABLE fact_checkers IS 'Users who submit tweets for fact-checking and earn points';
COMMENT ON TABLE fact_check_submissions IS 'Individual fact-check submissions from users';
COMMENT ON TABLE achievements IS 'Unlockable achievements for fact-checkers';
