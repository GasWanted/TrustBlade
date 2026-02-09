-- Migration: Add eligibility checking and indexer support
-- Run this in Supabase SQL Editor

-- =====================================================
-- 1. UPDATE PROFILES TABLE
-- =====================================================

-- Add new columns to profiles
ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS twitter_id TEXT UNIQUE,
ADD COLUMN IF NOT EXISTS tweet_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS account_created_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS is_eligible BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS eligibility_checked_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS index_status TEXT DEFAULT 'pending' CHECK (index_status IN ('pending', 'active', 'paused', 'ineligible')),
ADD COLUMN IF NOT EXISTS last_indexed_at TIMESTAMPTZ;

-- Create index for eligibility queries
CREATE INDEX IF NOT EXISTS idx_profiles_eligibility ON profiles(is_eligible, index_status);
CREATE INDEX IF NOT EXISTS idx_profiles_twitter_id ON profiles(twitter_id);

-- =====================================================
-- 2. UPDATE TWEETS TABLE
-- =====================================================

-- Add tweet type and relationship columns
ALTER TABLE tweets
ADD COLUMN IF NOT EXISTS tweet_type TEXT DEFAULT 'original' CHECK (tweet_type IN ('original', 'quote', 'retweet', 'reply')),
ADD COLUMN IF NOT EXISTS quoted_tweet_id TEXT,
ADD COLUMN IF NOT EXISTS reply_to_tweet_id TEXT,
ADD COLUMN IF NOT EXISTS reply_to_user_id TEXT,
ADD COLUMN IF NOT EXISTS original_author_username TEXT,
ADD COLUMN IF NOT EXISTS original_author_id TEXT;

-- Create indexes for tweet relationships
CREATE INDEX IF NOT EXISTS idx_tweets_type ON tweets(tweet_type);
CREATE INDEX IF NOT EXISTS idx_tweets_quoted ON tweets(quoted_tweet_id) WHERE quoted_tweet_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tweets_reply_to ON tweets(reply_to_tweet_id) WHERE reply_to_tweet_id IS NOT NULL;

-- =====================================================
-- 3. CREATE INDEXED_ACCOUNTS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS indexed_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  priority INTEGER DEFAULT 5 CHECK (priority >= 1 AND priority <= 10),
  check_interval_hours INTEGER DEFAULT 24,
  last_check_at TIMESTAMPTZ,
  next_check_at TIMESTAMPTZ,
  tweets_checked INTEGER DEFAULT 0,
  claims_found INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(profile_id)
);

-- Indexes for indexer queries
CREATE INDEX IF NOT EXISTS idx_indexed_accounts_active ON indexed_accounts(is_active, next_check_at);
CREATE INDEX IF NOT EXISTS idx_indexed_accounts_priority ON indexed_accounts(priority DESC, next_check_at ASC);

-- =====================================================
-- 4. CREATE INDEXER_LOGS TABLE (for tracking runs)
-- =====================================================

CREATE TABLE IF NOT EXISTS indexer_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL, -- 'check_eligibility', 'fetch_tweets', 'fact_check', 'error'
  status TEXT NOT NULL, -- 'started', 'completed', 'failed'
  details JSONB,
  tweets_processed INTEGER DEFAULT 0,
  claims_created INTEGER DEFAULT 0,
  duration_ms INTEGER,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_indexer_logs_profile ON indexer_logs(profile_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_indexer_logs_action ON indexer_logs(action, status, created_at DESC);

-- =====================================================
-- 5. ELIGIBILITY THRESHOLDS CONFIG TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS eligibility_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  min_followers INTEGER DEFAULT 10000,
  min_account_age_days INTEGER DEFAULT 180,
  min_tweet_count INTEGER DEFAULT 100,
  require_verified BOOLEAN DEFAULT FALSE,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default configuration
INSERT INTO eligibility_config (min_followers, min_account_age_days, min_tweet_count, require_verified)
VALUES (10000, 180, 100, FALSE)
ON CONFLICT DO NOTHING;

-- =====================================================
-- 6. FUNCTION: Check eligibility for a profile
-- =====================================================

CREATE OR REPLACE FUNCTION check_profile_eligibility(profile_uuid UUID)
RETURNS BOOLEAN AS $$
DECLARE
  config RECORD;
  prof RECORD;
  account_age_days INTEGER;
  is_eligible BOOLEAN;
BEGIN
  -- Get active config
  SELECT * INTO config FROM eligibility_config WHERE is_active = TRUE LIMIT 1;

  IF NOT FOUND THEN
    -- No config, allow all
    RETURN TRUE;
  END IF;

  -- Get profile
  SELECT * INTO prof FROM profiles WHERE id = profile_uuid;

  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  -- Calculate account age
  IF prof.account_created_at IS NOT NULL THEN
    account_age_days := EXTRACT(DAY FROM (NOW() - prof.account_created_at));
  ELSE
    account_age_days := 0;
  END IF;

  -- Check all criteria
  is_eligible := (
    prof.followers_count >= config.min_followers AND
    account_age_days >= config.min_account_age_days AND
    prof.tweet_count >= config.min_tweet_count AND
    (NOT config.require_verified OR prof.is_verified = TRUE)
  );

  -- Update profile eligibility
  UPDATE profiles
  SET
    is_eligible = is_eligible,
    eligibility_checked_at = NOW(),
    index_status = CASE
      WHEN is_eligible THEN 'pending'
      ELSE 'ineligible'
    END
  WHERE id = profile_uuid;

  RETURN is_eligible;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- 7. FUNCTION: Get next accounts to index
-- =====================================================

CREATE OR REPLACE FUNCTION get_accounts_to_index(batch_size INTEGER DEFAULT 10)
RETURNS TABLE(
  profile_id UUID,
  username TEXT,
  priority INTEGER,
  last_check_at TIMESTAMPTZ
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    ia.profile_id,
    p.username,
    ia.priority,
    ia.last_check_at
  FROM indexed_accounts ia
  JOIN profiles p ON p.id = ia.profile_id
  WHERE
    ia.is_active = TRUE AND
    p.is_eligible = TRUE AND
    (ia.next_check_at IS NULL OR ia.next_check_at <= NOW())
  ORDER BY
    ia.priority DESC,
    ia.next_check_at ASC NULLS FIRST
  LIMIT batch_size;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- 8. FUNCTION: Update indexer timestamps
-- =====================================================

CREATE OR REPLACE FUNCTION update_indexed_account_check(
  p_profile_id UUID,
  p_tweets_checked INTEGER DEFAULT 0,
  p_claims_found INTEGER DEFAULT 0
)
RETURNS VOID AS $$
BEGIN
  UPDATE indexed_accounts
  SET
    last_check_at = NOW(),
    next_check_at = NOW() + (check_interval_hours || ' hours')::INTERVAL,
    tweets_checked = tweets_checked + p_tweets_checked,
    claims_found = claims_found + p_claims_found,
    updated_at = NOW()
  WHERE profile_id = p_profile_id;

  UPDATE profiles
  SET last_indexed_at = NOW()
  WHERE id = p_profile_id;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- 9. RLS POLICIES
-- =====================================================

-- Enable RLS on new tables
ALTER TABLE indexed_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE indexer_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE eligibility_config ENABLE ROW LEVEL SECURITY;

-- Public read access
CREATE POLICY "Public read indexed_accounts" ON indexed_accounts FOR SELECT USING (true);
CREATE POLICY "Public read indexer_logs" ON indexer_logs FOR SELECT USING (true);
CREATE POLICY "Public read eligibility_config" ON eligibility_config FOR SELECT USING (true);

-- Service role write access (for API)
CREATE POLICY "Service write indexed_accounts" ON indexed_accounts FOR ALL USING (true);
CREATE POLICY "Service write indexer_logs" ON indexer_logs FOR ALL USING (true);

COMMENT ON TABLE indexed_accounts IS 'Tracks accounts that are actively being indexed for fact-checking';
COMMENT ON TABLE indexer_logs IS 'Audit log for indexer operations';
COMMENT ON TABLE eligibility_config IS 'Configuration for account eligibility thresholds';
