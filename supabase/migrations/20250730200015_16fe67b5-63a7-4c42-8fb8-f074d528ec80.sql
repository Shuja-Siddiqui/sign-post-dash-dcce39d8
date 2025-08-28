-- Temporarily disable RLS on available_jobs to allow job claiming
ALTER TABLE public.available_jobs DISABLE ROW LEVEL SECURITY;

-- Keep RLS enabled on accepted_jobs for security
-- (this table should still be protected so users only see their own jobs)