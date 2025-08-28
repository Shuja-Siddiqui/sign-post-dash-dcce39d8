-- Delete all data from tables in correct order to respect foreign key constraints
DELETE FROM public.installation_completions;
DELETE FROM public.accepted_jobs;
DELETE FROM public.available_jobs;