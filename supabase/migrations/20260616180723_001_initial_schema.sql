-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Admins table
CREATE TABLE admins (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  wallet_address VARCHAR(255),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Voters table
CREATE TABLE voters (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(255),
  wallet_address VARCHAR(255),
  force_password_change BOOLEAN DEFAULT true,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_login TIMESTAMP WITH TIME ZONE
);

-- Elections table
CREATE TABLE elections (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  start_date TIMESTAMP WITH TIME ZONE,
  end_date TIMESTAMP WITH TIME ZONE,
  status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'ended')),
  contract_election_id BIGINT,
  created_by UUID REFERENCES admins(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Candidates table
CREATE TABLE candidates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  election_id UUID REFERENCES elections(id) ON DELETE CASCADE,
  candidate_id VARCHAR(255) NOT NULL,  -- bytes32 hash
  name VARCHAR(255) NOT NULL,
  party VARCHAR(255),
  description TEXT,
  image_url TEXT,
  vote_count BIGINT DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(election_id, candidate_id)
);

-- Add index for candidate lookups
CREATE INDEX idx_candidates_election ON candidates(election_id);

-- Votes table
CREATE TABLE votes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  election_id UUID REFERENCES elections(id) ON DELETE CASCADE,
  voter_id UUID REFERENCES voters(id),
  candidate_id VARCHAR(255) NOT NULL,
  transaction_hash VARCHAR(255) NOT NULL,
  block_number BIGINT,
  wallet_address VARCHAR(255),
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(election_id, voter_id)
);

-- Add indexes for vote lookups
CREATE INDEX idx_votes_election ON votes(election_id);
CREATE INDEX idx_votes_voter ON votes(voter_id);

-- Audit logs table
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID,
  user_type VARCHAR(50), -- 'admin' or 'voter'
  action VARCHAR(255) NOT NULL,
  entity_type VARCHAR(100),
  entity_id UUID,
  details JSONB,
  ip_address VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add index for audit log queries
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at);

-- Voter eligibility (optional, for restricting voters to specific elections)
CREATE TABLE voter_eligibility (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  election_id UUID REFERENCES elections(id) ON DELETE CASCADE,
  voter_id UUID REFERENCES voters(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(election_id, voter_id)
);

CREATE INDEX idx_voter_eligibility_election ON voter_eligibility(election_id);
CREATE INDEX idx_voter_eligibility_voter ON voter_eligibility(voter_id);

-- Enable RLS
ALTER TABLE admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE voters ENABLE ROW LEVEL SECURITY;
ALTER TABLE elections ENABLE ROW LEVEL SECURITY;
ALTER TABLE candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE voter_eligibility ENABLE ROW LEVEL SECURITY;

-- RLS Policies for admins (service role has full access, authenticated admins have limited access)
CREATE POLICY "select_admins_service" ON admins FOR SELECT TO service_role USING (true);
CREATE POLICY "insert_admins_service" ON admins FOR INSERT TO service_role WITH CHECK (true);
CREATE POLICY "update_admins_service" ON admins FOR UPDATE TO service_role USING (true) WITH CHECK (true);

-- RLS Policies for voters
CREATE POLICY "select_voters_service" ON voters FOR SELECT TO service_role USING (true);
CREATE POLICY "insert_voters_service" ON voters FOR INSERT TO service_role WITH CHECK (true);
CREATE POLICY "update_voters_service" ON voters FOR UPDATE TO service_role USING (true) WITH CHECK (true);

-- RLS Policies for elections
CREATE POLICY "select_elections_service" ON elections FOR SELECT TO service_role USING (true);
CREATE POLICY "insert_elections_service" ON elections FOR INSERT TO service_role WITH CHECK (true);
CREATE POLICY "update_elections_service" ON elections FOR UPDATE TO service_role USING (true) WITH CHECK (true);

-- RLS Policies for candidates
CREATE POLICY "select_candidates_service" ON candidates FOR SELECT TO service_role USING (true);
CREATE POLICY "insert_candidates_service" ON candidates FOR INSERT TO service_role WITH CHECK (true);
CREATE POLICY "update_candidates_service" ON candidates FOR UPDATE TO service_role USING (true) WITH CHECK (true);

-- RLS Policies for votes
CREATE POLICY "select_votes_service" ON votes FOR SELECT TO service_role USING (true);
CREATE POLICY "insert_votes_service" ON votes FOR INSERT TO service_role WITH CHECK (true);

-- RLS Policies for audit_logs
CREATE POLICY "select_audit_service" ON audit_logs FOR SELECT TO service_role USING (true);
CREATE POLICY "insert_audit_service" ON audit_logs FOR INSERT TO service_role WITH CHECK (true);

-- RLS Policies for voter_eligibility
CREATE POLICY "select_eligibility_service" ON voter_eligibility FOR SELECT TO service_role USING (true);
CREATE POLICY "insert_eligibility_service" ON voter_eligibility FOR INSERT TO service_role WITH CHECK (true);
CREATE POLICY "delete_eligibility_service" ON voter_eligibility FOR DELETE TO service_role USING (true);

-- Function to update timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
CREATE TRIGGER update_admins_updated_at BEFORE UPDATE ON admins FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_voters_updated_at BEFORE UPDATE ON voters FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_elections_updated_at BEFORE UPDATE ON elections FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();