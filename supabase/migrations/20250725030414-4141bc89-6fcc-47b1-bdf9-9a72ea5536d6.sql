-- Check and fix the status constraint on accepted_jobs table
-- First, let's see what constraints exist and fix the status values

-- Drop the existing constraint if it's too restrictive
ALTER TABLE accepted_jobs DROP CONSTRAINT IF EXISTS accepted_jobs_status_check;

-- Add a proper constraint that allows pending, scheduled, completed
ALTER TABLE accepted_jobs ADD CONSTRAINT accepted_jobs_status_check 
CHECK (status IN ('pending', 'scheduled', 'completed'));

-- Update any existing jobs to have valid coordinates for Miami-Dade County
-- Update coordinates to Miami-Dade locations for testing
UPDATE accepted_jobs SET coordinates = jsonb_build_object(
  'lat', 25.7617 + (random() - 0.5) * 0.2,  -- Miami area with some spread
  'lng', -80.1918 + (random() - 0.5) * 0.2
) WHERE coordinates IS NOT NULL;