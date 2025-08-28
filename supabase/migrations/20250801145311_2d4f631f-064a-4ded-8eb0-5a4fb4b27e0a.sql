-- Delete in correct order to avoid foreign key constraint violations

-- First delete installation_completions (references accepted_jobs)
DELETE FROM public.installation_completions;

-- Then delete accepted_jobs (references available_jobs)
DELETE FROM public.accepted_jobs;

-- Finally delete available_jobs
DELETE FROM public.available_jobs;