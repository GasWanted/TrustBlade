-- Community Features: Votes and Comments on Fact Checks

-- Votes table (upvote/downvote on claims)
CREATE TABLE IF NOT EXISTS claim_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_id UUID NOT NULL REFERENCES claims(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  vote_type VARCHAR(10) NOT NULL CHECK (vote_type IN ('upvote', 'downvote')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(claim_id, user_id)
);

-- Comments table
CREATE TABLE IF NOT EXISTS claim_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_id UUID NOT NULL REFERENCES claims(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  user_name VARCHAR(255),
  user_avatar VARCHAR(500),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add vote counts to claims table
ALTER TABLE claims
ADD COLUMN IF NOT EXISTS upvotes INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS downvotes INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS comment_count INTEGER DEFAULT 0;

-- Function to update vote counts
CREATE OR REPLACE FUNCTION update_claim_vote_counts()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.vote_type = 'upvote' THEN
      UPDATE claims SET upvotes = upvotes + 1 WHERE id = NEW.claim_id;
    ELSE
      UPDATE claims SET downvotes = downvotes + 1 WHERE id = NEW.claim_id;
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.vote_type = 'upvote' THEN
      UPDATE claims SET upvotes = GREATEST(0, upvotes - 1) WHERE id = OLD.claim_id;
    ELSE
      UPDATE claims SET downvotes = GREATEST(0, downvotes - 1) WHERE id = OLD.claim_id;
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    -- Handle vote change
    IF OLD.vote_type = 'upvote' AND NEW.vote_type = 'downvote' THEN
      UPDATE claims SET upvotes = GREATEST(0, upvotes - 1), downvotes = downvotes + 1 WHERE id = NEW.claim_id;
    ELSIF OLD.vote_type = 'downvote' AND NEW.vote_type = 'upvote' THEN
      UPDATE claims SET downvotes = GREATEST(0, downvotes - 1), upvotes = upvotes + 1 WHERE id = NEW.claim_id;
    END IF;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Trigger for vote counts
DROP TRIGGER IF EXISTS claim_votes_trigger ON claim_votes;
CREATE TRIGGER claim_votes_trigger
AFTER INSERT OR UPDATE OR DELETE ON claim_votes
FOR EACH ROW EXECUTE FUNCTION update_claim_vote_counts();

-- Function to update comment counts
CREATE OR REPLACE FUNCTION update_claim_comment_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE claims SET comment_count = comment_count + 1 WHERE id = NEW.claim_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE claims SET comment_count = GREATEST(0, comment_count - 1) WHERE id = OLD.claim_id;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Trigger for comment counts
DROP TRIGGER IF EXISTS claim_comments_trigger ON claim_comments;
CREATE TRIGGER claim_comments_trigger
AFTER INSERT OR DELETE ON claim_comments
FOR EACH ROW EXECUTE FUNCTION update_claim_comment_count();

-- Indexes
CREATE INDEX IF NOT EXISTS idx_claim_votes_claim_id ON claim_votes(claim_id);
CREATE INDEX IF NOT EXISTS idx_claim_votes_user_id ON claim_votes(user_id);
CREATE INDEX IF NOT EXISTS idx_claim_comments_claim_id ON claim_comments(claim_id);
CREATE INDEX IF NOT EXISTS idx_claims_created_at ON claims(created_at DESC);

-- Enable RLS
ALTER TABLE claim_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE claim_comments ENABLE ROW LEVEL SECURITY;

-- RLS Policies for votes
CREATE POLICY "Anyone can view votes" ON claim_votes FOR SELECT USING (true);
CREATE POLICY "Authenticated users can vote" ON claim_votes FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own votes" ON claim_votes FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own votes" ON claim_votes FOR DELETE USING (auth.uid() = user_id);

-- RLS Policies for comments
CREATE POLICY "Anyone can view comments" ON claim_comments FOR SELECT USING (true);
CREATE POLICY "Authenticated users can comment" ON claim_comments FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own comments" ON claim_comments FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own comments" ON claim_comments FOR DELETE USING (auth.uid() = user_id);
