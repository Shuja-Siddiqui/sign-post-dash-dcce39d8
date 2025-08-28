-- Delete all data from installation_completions first (has foreign key references)
DELETE FROM public.installation_completions;

-- Delete all data from accepted_jobs second (references available_jobs)
DELETE FROM public.accepted_jobs;

-- Delete all data from available_jobs last
DELETE FROM public.available_jobs;