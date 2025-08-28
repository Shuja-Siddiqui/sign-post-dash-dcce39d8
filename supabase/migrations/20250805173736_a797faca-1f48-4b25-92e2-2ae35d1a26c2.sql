-- Delete all data from installation_completions first (child table)
DELETE FROM public.installation_completions;

-- Delete all data from accepted_jobs
DELETE FROM public.accepted_jobs;

-- Delete all data from available_jobs
DELETE FROM public.available_jobs;