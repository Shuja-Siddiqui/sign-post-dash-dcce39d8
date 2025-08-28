-- Update accepted_jobs status constraint to include all necessary statuses
ALTER TABLE accepted_jobs DROP CONSTRAINT IF EXISTS accepted_jobs_status_check;
ALTER TABLE accepted_jobs ADD CONSTRAINT accepted_jobs_status_check 
CHECK (status IN ('pending', 'scheduled', 'claimed', 'in_progress', 'completed'));

-- Update available_jobs status constraint to include all necessary statuses
ALTER TABLE available_jobs DROP CONSTRAINT IF EXISTS available_jobs_status_check;
ALTER TABLE available_jobs ADD CONSTRAINT available_jobs_status_check 
CHECK (status IN ('available', 'claimed', 'in_progress', 'completed'));