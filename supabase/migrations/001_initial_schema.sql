-- TrustBlade Database Schema
-- Run this migration in Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Profiles table: stores Twitter/X user profiles and their trust scores
CREATE TABLE profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  username VARCHAR(50) UNIQUE NOT NULL,
  display_name VARCHAR(100),
  avatar_url TEXT,
  bio TEXT,
  followers_count INTEGER DEFAULT 0,
  following_count INTEGER DEFAULT 0,
  trust_score DECIMAL(5, 2) DEFAULT 50.00,
  trust_grade VARCHAR(2) DEFAULT 'C',
  total_claims INTEGER DEFAULT 0,
  true_count INTEGER DEFAULT 0,
  false_count INTEGER DEFAULT 0,
  misleading_count INTEGER DEFAULT 0,
  unverifiable_count INTEGER DEFAULT 0,
  last_analyzed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tweets table: stores analyzed tweets
CREATE TABLE tweets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tweet_id VARCHAR(50) UNIQUE NOT NULL,
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  likes_count INTEGER DEFAULT 0,
  retweets_count INTEGER DEFAULT 0,
  replies_count INTEGER DEFAULT 0,
  views_count INTEGER DEFAULT 0,
  tweet_created_at TIMESTAMPTZ,
  analyzed_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Claims table: stores extracted and verified claims from tweets
CREATE TABLE claims (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  tweet_id UUID NOT NULL REFERENCES tweets(id) ON DELETE CASCADE,
  claim_text TEXT NOT NULL,
  verdict VARCHAR(20) NOT NULL CHECK (verdict IN ('TRUE', 'FALSE', 'MISLEADING', 'UNVERIFIABLE')),
  confidence DECIMAL(3, 2) DEFAULT 0.00 CHECK (confidence >= 0 AND confidence <= 1),
  explanation TEXT,
  category VARCHAR(50),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Sources table: stores fact-check sources for claims
CREATE TABLE sources (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  claim_id UUID NOT NULL REFERENCES claims(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  title TEXT,
  snippet TEXT,
  domain VARCHAR(255),
  supports_claim BOOLEAN,
  relevance_score DECIMAL(3, 2) DEFAULT 0.00,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_profiles_username ON profiles(username);
CREATE INDEX idx_profiles_trust_score ON profiles(trust_score DESC);
CREATE INDEX idx_profiles_trust_grade ON profiles(trust_grade);
CREATE INDEX idx_tweets_profile_id ON tweets(profile_id);
CREATE INDEX idx_tweets_tweet_id ON tweets(tweet_id);
CREATE INDEX idx_claims_profile_id ON claims(profile_id);
CREATE INDEX idx_claims_tweet_id ON claims(tweet_id);
CREATE INDEX idx_claims_verdict ON claims(verdict);
CREATE INDEX idx_sources_claim_id ON sources(claim_id);

-- Updated at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply triggers
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_claims_updated_at
  BEFORE UPDATE ON claims
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Function to recalculate trust score for a profile
CREATE OR REPLACE FUNCTION recalculate_trust_score(profile_uuid UUID)
RETURNS void AS $$
DECLARE
  total INTEGER;
  true_cnt INTEGER;
  false_cnt INTEGER;
  misleading_cnt INTEGER;
  unverifiable_cnt INTEGER;
  weighted_score DECIMAL;
  raw_score DECIMAL;
  confidence DECIMAL;
  final_score DECIMAL;
  grade VARCHAR(2);
BEGIN
  -- Get claim counts
  SELECT
    COUNT(*) FILTER (WHERE verdict = 'TRUE'),
    COUNT(*) FILTER (WHERE verdict = 'FALSE'),
    COUNT(*) FILTER (WHERE verdict = 'MISLEADING'),
    COUNT(*) FILTER (WHERE verdict = 'UNVERIFIABLE'),
    COUNT(*)
  INTO true_cnt, false_cnt, misleading_cnt, unverifiable_cnt, total
  FROM claims
  WHERE profile_id = profile_uuid;

  -- Calculate scores
  IF total > 0 THEN
    -- Weighted score: TRUE (+1), FALSE (-2), MISLEADING (-1), UNVERIFIABLE (0)
    weighted_score := (true_cnt * 1) + (false_cnt * -2) + (misleading_cnt * -1);

    -- Normalize to 0-100 scale
    -- Max possible: all TRUE = total * 1
    -- Min possible: all FALSE = total * -2
    -- Range: -2*total to 1*total = 3*total
    raw_score := ((weighted_score + (2 * total)) / (3.0 * total)) * 100;

    -- Confidence adjustment (ramps up from 0 to 1 as claims approach 50)
    confidence := LEAST(total::DECIMAL / 50.0, 1.0);

    -- Final score: blend with neutral 50 based on confidence
    final_score := (raw_score * confidence) + (50 * (1 - confidence));
  ELSE
    final_score := 50;
  END IF;

  -- Determine grade
  grade := CASE
    WHEN final_score >= 95 THEN 'A+'
    WHEN final_score >= 90 THEN 'A'
    WHEN final_score >= 85 THEN 'A-'
    WHEN final_score >= 80 THEN 'B+'
    WHEN final_score >= 75 THEN 'B'
    WHEN final_score >= 70 THEN 'B-'
    WHEN final_score >= 65 THEN 'C+'
    WHEN final_score >= 60 THEN 'C'
    WHEN final_score >= 55 THEN 'C-'
    WHEN final_score >= 45 THEN 'D'
    ELSE 'F'
  END;

  -- Update profile
  UPDATE profiles
  SET
    trust_score = ROUND(final_score, 2),
    trust_grade = grade,
    total_claims = total,
    true_count = true_cnt,
    false_count = false_cnt,
    misleading_count = misleading_cnt,
    unverifiable_count = unverifiable_cnt,
    last_analyzed_at = NOW()
  WHERE id = profile_uuid;
END;
$$ LANGUAGE plpgsql;

-- Trigger to recalculate trust score when claims change
CREATE OR REPLACE FUNCTION trigger_recalculate_trust_score()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM recalculate_trust_score(OLD.profile_id);
    RETURN OLD;
  ELSE
    PERFORM recalculate_trust_score(NEW.profile_id);
    RETURN NEW;
  END IF;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER recalculate_score_on_claim_change
  AFTER INSERT OR UPDATE OR DELETE ON claims
  FOR EACH ROW
  EXECUTE FUNCTION trigger_recalculate_trust_score();

-- Row Level Security (RLS)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE tweets ENABLE ROW LEVEL SECURITY;
ALTER TABLE claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE sources ENABLE ROW LEVEL SECURITY;

-- Public read access policies
CREATE POLICY "Public profiles are viewable by everyone" ON profiles
  FOR SELECT USING (true);

CREATE POLICY "Public tweets are viewable by everyone" ON tweets
  FOR SELECT USING (true);

CREATE POLICY "Public claims are viewable by everyone" ON claims
  FOR SELECT USING (true);

CREATE POLICY "Public sources are viewable by everyone" ON sources
  FOR SELECT USING (true);

-- Service role can do everything (for API routes)
CREATE POLICY "Service role can manage profiles" ON profiles
  FOR ALL USING (true);

CREATE POLICY "Service role can manage tweets" ON tweets
  FOR ALL USING (true);

CREATE POLICY "Service role can manage claims" ON claims
  FOR ALL USING (true);

CREATE POLICY "Service role can manage sources" ON sources
  FOR ALL USING (true);
