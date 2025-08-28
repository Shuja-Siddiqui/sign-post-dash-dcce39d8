-- Delete all records from job-related tables
-- This will clear all test data

-- First delete installation completions (has foreign key to accepted_jobs)
DELETE FROM public.installation_completions;

-- Then delete accepted jobs (has foreign key to available_jobs)
DELETE FROM public.accepted_jobs;

-- Finally delete available jobs
DELETE FROM public.available_jobs;