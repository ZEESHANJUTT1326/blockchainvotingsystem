-- Drop existing service-role-only policies and add anon-accessible policies
-- for the frontend to work directly with Supabase

-- ==================== ADMINS ====================
-- Allow anon to select admins (needed for login verification)
DROP POLICY IF EXISTS "select_admins_service" ON admins;
CREATE POLICY "select_admins" ON admins FOR SELECT TO anon, service_role USING (true);

-- Allow anon to insert admins (registration)
DROP POLICY IF EXISTS "insert_admins_service" ON admins;
CREATE POLICY "insert_admins" ON admins FOR INSERT TO anon, service_role WITH CHECK (true);

-- Allow anon to update admins
DROP POLICY IF EXISTS "update_admins_service" ON admins;
CREATE POLICY "update_admins" ON admins FOR UPDATE TO anon, service_role USING (true) WITH CHECK (true);

-- ==================== VOTERS ====================
DROP POLICY IF EXISTS "select_voters_service" ON voters;
CREATE POLICY "select_voters" ON voters FOR SELECT TO anon, service_role USING (true);

DROP POLICY IF EXISTS "insert_voters_service" ON voters;
CREATE POLICY "insert_voters" ON voters FOR INSERT TO anon, service_role WITH CHECK (true);

DROP POLICY IF EXISTS "update_voters_service" ON voters;
CREATE POLICY "update_voters" ON voters FOR UPDATE TO anon, service_role USING (true) WITH CHECK (true);

-- ==================== ELECTIONS ====================
DROP POLICY IF EXISTS "select_elections_service" ON elections;
CREATE POLICY "select_elections" ON elections FOR SELECT TO anon, service_role USING (true);

DROP POLICY IF EXISTS "insert_elections_service" ON elections;
CREATE POLICY "insert_elections" ON elections FOR INSERT TO anon, service_role WITH CHECK (true);

DROP POLICY IF EXISTS "update_elections_service" ON elections;
CREATE POLICY "update_elections" ON elections FOR UPDATE TO anon, service_role USING (true) WITH CHECK (true);

-- ==================== CANDIDATES ====================
DROP POLICY IF EXISTS "select_candidates_service" ON candidates;
CREATE POLICY "select_candidates" ON candidates FOR SELECT TO anon, service_role USING (true);

DROP POLICY IF EXISTS "insert_candidates_service" ON candidates;
CREATE POLICY "insert_candidates" ON candidates FOR INSERT TO anon, service_role WITH CHECK (true);

DROP POLICY IF EXISTS "update_candidates_service" ON candidates;
CREATE POLICY "update_candidates" ON candidates FOR UPDATE TO anon, service_role USING (true) WITH CHECK (true);

-- ==================== VOTES ====================
DROP POLICY IF EXISTS "select_votes_service" ON votes;
CREATE POLICY "select_votes" ON votes FOR SELECT TO anon, service_role USING (true);

DROP POLICY IF EXISTS "insert_votes_service" ON votes;
CREATE POLICY "insert_votes" ON votes FOR INSERT TO anon, service_role WITH CHECK (true);

-- ==================== AUDIT LOGS ====================
DROP POLICY IF EXISTS "select_audit_service" ON audit_logs;
CREATE POLICY "select_audit" ON audit_logs FOR SELECT TO anon, service_role USING (true);

DROP POLICY IF EXISTS "insert_audit_service" ON audit_logs;
CREATE POLICY "insert_audit" ON audit_logs FOR INSERT TO anon, service_role WITH CHECK (true);

-- ==================== VOTER ELIGIBILITY ====================
DROP POLICY IF EXISTS "select_eligibility_service" ON voter_eligibility;
CREATE POLICY "select_eligibility" ON voter_eligibility FOR SELECT TO anon, service_role USING (true);

DROP POLICY IF EXISTS "insert_eligibility_service" ON voter_eligibility;
CREATE POLICY "insert_eligibility" ON voter_eligibility FOR INSERT TO anon, service_role WITH CHECK (true);

DROP POLICY IF EXISTS "delete_eligibility_service" ON voter_eligibility;
CREATE POLICY "delete_eligibility" ON voter_eligibility FOR DELETE TO anon, service_role USING (true);
