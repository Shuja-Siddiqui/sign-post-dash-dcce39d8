-- Delete all accepted jobs first (due to foreign key constraint)
DELETE FROM accepted_jobs;

-- Then delete all available jobs to start fresh for testing
DELETE FROM available_jobs;