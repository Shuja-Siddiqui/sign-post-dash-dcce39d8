-- Delete all data from available_jobs and accepted_jobs tables but keep the table structure
DELETE FROM public.available_jobs;
DELETE FROM public.accepted_jobs;
DELETE FROM public.installation_completions;