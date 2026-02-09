-- Migration: Community Karma Scoring & B2B Credibility Infrastructure
-- Run this in Supabase SQL Editor

-- =====================================================
-- 1. EXTEND EXISTING TABLES
-- =====================================================

-- Add karma columns to fact_checkers
ALTER TABLE fact_checkers
  ADD COLUMN IF NOT EXISTS karma_score NUMERIC(10,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS karma_breakdown JSONB DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS ai_agreement_rate NUMERIC(5,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS ai_agreement_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS peer_endorsement_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS karma_last_decayed_at TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS is_eligible_for_review BOOLEAN DEFAULT FALSE;

-- Add community verdict columns to claims
ALTER TABLE claims
  ADD COLUMN IF NOT EXISTS community_verdict VARCHAR(20),
  ADD COLUMN IF NOT EXISTS community_confidence NUMERIC(3,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS community_verdict_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS needs_human_review BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS human_review_status VARCHAR(20);

-- Add premium tier to api_keys
ALTER TABLE api_keys
  ADD COLUMN IF NOT EXISTS tier TEXT DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS batch_limit INTEGER DEFAULT 10,
  ADD COLUMN IF NOT EXISTS can_access_reports BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS can_access_discovery BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS can_use_webhooks BOOLEAN DEFAULT FALSE;

-- Add score trend to profiles
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS score_trend TEXT DEFAULT 'stable';

-- =====================================================
-- 2. KARMA TABLES
-- =====================================================

-- Human verdicts from fact-checkers
CREATE TABLE IF NOT EXISTS human_verdicts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_id UUID NOT NULL REFERENCES claims(id) ON DELETE CASCADE,
  fact_checker_id UUID NOT NULL REFERENCES fact_checkers(id) ON DELETE CASCADE,
  verdict VARCHAR(20) NOT NULL CHECK (verdict IN ('TRUE', 'FALSE', 'MISLEADING', 'UNVERIFIABLE')),
  confidence NUMERIC(3,2) NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
  reasoning TEXT,
  agrees_with_ai BOOLEAN,
  karma_weight NUMERIC(5,2) DEFAULT 1.0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(claim_id, fact_checker_id)
);

CREATE INDEX IF NOT EXISTS idx_human_verdicts_claim ON human_verdicts(claim_id);
CREATE INDEX IF NOT EXISTS idx_human_verdicts_checker ON human_verdicts(fact_checker_id);

-- Recheck queue for low-confidence claims
CREATE TABLE IF NOT EXISTS recheck_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_id UUID NOT NULL UNIQUE REFERENCES claims(id) ON DELETE CASCADE,
  ai_verdict VARCHAR(20) NOT NULL,
  ai_confidence NUMERIC(3,2) NOT NULL,
  priority INTEGER NOT NULL DEFAULT 5 CHECK (priority >= 1 AND priority <= 10),
  status VARCHAR(20) NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'claimed', 'completed', 'escalated')),
  claimed_by UUID REFERENCES fact_checkers(id) ON DELETE SET NULL,
  claimed_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recheck_queue_status ON recheck_queue(status, priority DESC);
CREATE INDEX IF NOT EXISTS idx_recheck_queue_claimed_by ON recheck_queue(claimed_by);

-- Peer endorsements between fact-checkers
CREATE TABLE IF NOT EXISTS peer_endorsements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  endorser_id UUID NOT NULL REFERENCES fact_checkers(id) ON DELETE CASCADE,
  endorsee_id UUID NOT NULL REFERENCES fact_checkers(id) ON DELETE CASCADE,
  endorser_rank_title TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(endorser_id, endorsee_id),
  CHECK (endorser_id != endorsee_id)
);

CREATE INDEX IF NOT EXISTS idx_endorsements_endorsee ON peer_endorsements(endorsee_id);
CREATE INDEX IF NOT EXISTS idx_endorsements_endorser ON peer_endorsements(endorser_id);

-- Karma history tracking
CREATE TABLE IF NOT EXISTS karma_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fact_checker_id UUID NOT NULL REFERENCES fact_checkers(id) ON DELETE CASCADE,
  karma_score NUMERIC(10,4) NOT NULL,
  karma_breakdown JSONB DEFAULT '{}',
  event_type TEXT NOT NULL CHECK (event_type IN ('verdict', 'endorsement', 'decay', 'recalculation', 'bonus')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_karma_history_checker ON karma_history(fact_checker_id, created_at DESC);

-- =====================================================
-- 3. B2B TABLES
-- =====================================================

-- Business accounts
CREATE TABLE IF NOT EXISTS business_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  is_premium BOOLEAN DEFAULT FALSE,
  max_reports_per_month INTEGER DEFAULT 5,
  reports_generated_this_month INTEGER DEFAULT 0,
  month_reset_at TIMESTAMPTZ DEFAULT (date_trunc('month', NOW()) + INTERVAL '1 month'),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Business watchlists
CREATE TABLE IF NOT EXISTS business_watchlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES business_accounts(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_biz_watchlists_business ON business_watchlists(business_id);

-- Business watchlist items
CREATE TABLE IF NOT EXISTS business_watchlist_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  watchlist_id UUID NOT NULL REFERENCES business_watchlists(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  notes TEXT,
  added_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(watchlist_id, profile_id)
);

CREATE INDEX IF NOT EXISTS idx_biz_watchlist_items_watchlist ON business_watchlist_items(watchlist_id);

-- Credibility reports
CREATE TABLE IF NOT EXISTS credibility_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES business_accounts(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  report_data JSONB NOT NULL DEFAULT '{}',
  brand_safety_score NUMERIC(5,2) DEFAULT 0,
  score_trend TEXT DEFAULT 'stable',
  red_flags JSONB DEFAULT '[]',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cred_reports_business ON credibility_reports(business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cred_reports_profile ON credibility_reports(profile_id);

-- Webhooks
CREATE TABLE IF NOT EXISTS webhooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES business_accounts(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  secret TEXT NOT NULL,
  events TEXT[] NOT NULL DEFAULT '{}',
  is_active BOOLEAN DEFAULT TRUE,
  failure_count INTEGER DEFAULT 0,
  last_triggered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_webhooks_business ON webhooks(business_id);

-- =====================================================
-- 4. NEW POINTS CONFIG ENTRIES
-- =====================================================

INSERT INTO points_config (action, points, description) VALUES
  ('human_verdict', 8, 'Points for submitting a human verdict on a claim'),
  ('human_verdict_agree_ai', 3, 'Bonus when human verdict agrees with AI verdict'),
  ('human_verdict_disagree_ai', 5, 'Bonus when human verdict disagrees with AI (valuable signal)'),
  ('recheck_review', 15, 'Points for completing a recheck queue review'),
  ('peer_endorsement_given', 2, 'Points for endorsing another fact-checker'),
  ('peer_endorsement_received', 10, 'Points for receiving an endorsement')
ON CONFLICT (action) DO NOTHING;

-- =====================================================
-- 5. DB FUNCTIONS
-- =====================================================

-- Calculate karma score for a fact-checker
CREATE OR REPLACE FUNCTION calculate_karma_score(p_fact_checker_id UUID)
RETURNS NUMERIC AS $$
DECLARE
  v_ai_component NUMERIC;
  v_community_component NUMERIC;
  v_streak_component NUMERIC;
  v_endorsement_component NUMERIC;
  v_total_karma NUMERIC;
  v_agreement_rate NUMERIC;
  v_agreement_count INTEGER;
  v_total_verdicts INTEGER;
  v_agree_count INTEGER;
  v_current_streak INTEGER;
  v_endorsement_count INTEGER;
  v_breakdown JSONB;
BEGIN
  -- AI Alignment (0-40): based on agreement rate with AI verdicts
  SELECT COUNT(*), COUNT(*) FILTER (WHERE agrees_with_ai = TRUE)
  INTO v_total_verdicts, v_agree_count
  FROM human_verdicts WHERE fact_checker_id = p_fact_checker_id;

  IF v_total_verdicts > 0 THEN
    v_agreement_rate := v_agree_count::NUMERIC / v_total_verdicts;
    v_ai_component := v_agreement_rate * 40;
  ELSE
    v_agreement_rate := 0;
    v_ai_component := 0;
  END IF;

  -- Community Agreement (0-30): how often other checkers agree with this checker
  SELECT COALESCE(AVG(
    CASE WHEN hv2.verdict = hv1.verdict THEN 1.0 ELSE 0.0 END
  ), 0) * 30
  INTO v_community_component
  FROM human_verdicts hv1
  JOIN human_verdicts hv2 ON hv1.claim_id = hv2.claim_id AND hv1.fact_checker_id != hv2.fact_checker_id
  WHERE hv1.fact_checker_id = p_fact_checker_id;

  -- Streak (0-15): based on current_streak from fact_checkers
  SELECT COALESCE(current_streak, 0) INTO v_current_streak
  FROM fact_checkers WHERE id = p_fact_checker_id;

  v_streak_component := LEAST(v_current_streak::NUMERIC / 30 * 15, 15);

  -- Endorsements (0-15): based on endorsement count
  SELECT COUNT(*) INTO v_endorsement_count
  FROM peer_endorsements WHERE endorsee_id = p_fact_checker_id;

  v_endorsement_component := LEAST(v_endorsement_count::NUMERIC / 10 * 15, 15);

  -- Total
  v_total_karma := LEAST(v_ai_component + v_community_component + v_streak_component + v_endorsement_component, 100);

  -- Build breakdown
  v_breakdown := jsonb_build_object(
    'ai_alignment', ROUND(v_ai_component, 2),
    'community', ROUND(v_community_component, 2),
    'streak', ROUND(v_streak_component, 2),
    'endorsements', ROUND(v_endorsement_component, 2)
  );

  -- Update fact_checker record
  UPDATE fact_checkers
  SET
    karma_score = ROUND(v_total_karma, 4),
    karma_breakdown = v_breakdown,
    ai_agreement_rate = ROUND(v_agreement_rate, 4),
    ai_agreement_count = v_agree_count,
    peer_endorsement_count = v_endorsement_count,
    updated_at = NOW()
  WHERE id = p_fact_checker_id;

  -- Log karma history
  INSERT INTO karma_history (fact_checker_id, karma_score, karma_breakdown, event_type)
  VALUES (p_fact_checker_id, ROUND(v_total_karma, 4), v_breakdown, 'recalculation');

  RETURN ROUND(v_total_karma, 4);
END;
$$ LANGUAGE plpgsql;

-- Calculate community verdict for a claim
CREATE OR REPLACE FUNCTION calculate_community_verdict(p_claim_id UUID)
RETURNS VOID AS $$
DECLARE
  v_verdict_counts JSONB;
  v_top_verdict VARCHAR(20);
  v_total_weight NUMERIC;
  v_top_weight NUMERIC;
  v_confidence NUMERIC;
  v_count INTEGER;
BEGIN
  -- Get weighted verdict counts
  SELECT
    COUNT(*),
    SUM(karma_weight)
  INTO v_count, v_total_weight
  FROM human_verdicts WHERE claim_id = p_claim_id;

  IF v_count < 1 THEN
    RETURN;
  END IF;

  -- Find top verdict by weighted sum
  SELECT verdict, SUM(karma_weight)
  INTO v_top_verdict, v_top_weight
  FROM human_verdicts
  WHERE claim_id = p_claim_id
  GROUP BY verdict
  ORDER BY SUM(karma_weight) DESC
  LIMIT 1;

  -- Confidence is proportion of weight for top verdict
  IF v_total_weight > 0 THEN
    v_confidence := v_top_weight / v_total_weight;
  ELSE
    v_confidence := 0;
  END IF;

  -- Update claim
  UPDATE claims
  SET
    community_verdict = v_top_verdict,
    community_confidence = ROUND(v_confidence, 2),
    community_verdict_count = v_count,
    updated_at = NOW()
  WHERE id = p_claim_id;
END;
$$ LANGUAGE plpgsql;

-- Apply karma decay (2% per week after 14 days inactive)
CREATE OR REPLACE FUNCTION apply_karma_decay()
RETURNS INTEGER AS $$
DECLARE
  v_decayed_count INTEGER := 0;
BEGIN
  UPDATE fact_checkers
  SET
    karma_score = GREATEST(karma_score * 0.98, 0),
    karma_last_decayed_at = NOW(),
    updated_at = NOW()
  WHERE
    karma_score > 0
    AND last_activity_at < NOW() - INTERVAL '14 days'
    AND karma_last_decayed_at < NOW() - INTERVAL '7 days';

  GET DIAGNOSTICS v_decayed_count = ROW_COUNT;

  RETURN v_decayed_count;
END;
$$ LANGUAGE plpgsql;

-- Auto-enqueue low-confidence claims
CREATE OR REPLACE FUNCTION enqueue_low_confidence_claims()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.confidence < 0.6 THEN
    INSERT INTO recheck_queue (claim_id, ai_verdict, ai_confidence, priority)
    VALUES (
      NEW.id,
      NEW.verdict,
      NEW.confidence,
      CASE
        WHEN NEW.confidence < 0.3 THEN 10
        WHEN NEW.confidence < 0.4 THEN 8
        WHEN NEW.confidence < 0.5 THEN 6
        ELSE 4
      END
    )
    ON CONFLICT (claim_id) DO NOTHING;

    UPDATE claims SET needs_human_review = TRUE, human_review_status = 'queued'
    WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS auto_enqueue_low_confidence ON claims;
CREATE TRIGGER auto_enqueue_low_confidence
  AFTER INSERT ON claims
  FOR EACH ROW
  EXECUTE FUNCTION enqueue_low_confidence_claims();

-- =====================================================
-- 6. RLS POLICIES
-- =====================================================

ALTER TABLE human_verdicts ENABLE ROW LEVEL SECURITY;
ALTER TABLE recheck_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE peer_endorsements ENABLE ROW LEVEL SECURITY;
ALTER TABLE karma_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_watchlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_watchlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE credibility_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhooks ENABLE ROW LEVEL SECURITY;

-- Public read policies
CREATE POLICY "Public read human_verdicts" ON human_verdicts FOR SELECT USING (true);
CREATE POLICY "Public read recheck_queue" ON recheck_queue FOR SELECT USING (true);
CREATE POLICY "Public read peer_endorsements" ON peer_endorsements FOR SELECT USING (true);
CREATE POLICY "Public read karma_history" ON karma_history FOR SELECT USING (true);
CREATE POLICY "Public read business_accounts" ON business_accounts FOR SELECT USING (true);
CREATE POLICY "Public read business_watchlists" ON business_watchlists FOR SELECT USING (true);
CREATE POLICY "Public read business_watchlist_items" ON business_watchlist_items FOR SELECT USING (true);
CREATE POLICY "Public read credibility_reports" ON credibility_reports FOR SELECT USING (true);
CREATE POLICY "Public read webhooks" ON webhooks FOR SELECT USING (true);

-- Service write policies
CREATE POLICY "Service write human_verdicts" ON human_verdicts FOR ALL USING (true);
CREATE POLICY "Service write recheck_queue" ON recheck_queue FOR ALL USING (true);
CREATE POLICY "Service write peer_endorsements" ON peer_endorsements FOR ALL USING (true);
CREATE POLICY "Service write karma_history" ON karma_history FOR ALL USING (true);
CREATE POLICY "Service write business_accounts" ON business_accounts FOR ALL USING (true);
CREATE POLICY "Service write business_watchlists" ON business_watchlists FOR ALL USING (true);
CREATE POLICY "Service write business_watchlist_items" ON business_watchlist_items FOR ALL USING (true);
CREATE POLICY "Service write credibility_reports" ON credibility_reports FOR ALL USING (true);
CREATE POLICY "Service write webhooks" ON webhooks FOR ALL USING (true);

COMMENT ON TABLE human_verdicts IS 'Manual fact-checker assessments of claims';
COMMENT ON TABLE recheck_queue IS 'Low-confidence claims queued for human review';
COMMENT ON TABLE peer_endorsements IS 'Higher-ranked checkers endorsing lower-ranked ones';
COMMENT ON TABLE karma_history IS 'Karma score changes over time';
COMMENT ON TABLE business_accounts IS 'Business profiles for B2B credibility features';
COMMENT ON TABLE business_watchlists IS 'Named influencer collections for businesses';
COMMENT ON TABLE business_watchlist_items IS 'Items in business watchlists';
COMMENT ON TABLE credibility_reports IS 'Snapshot credibility reports for influencers';
COMMENT ON TABLE webhooks IS 'Webhook configurations for score change alerts';
