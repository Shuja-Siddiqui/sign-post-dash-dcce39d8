-- Fix foreign key constraint issue for accepted_jobs.user_id
-- Drop the incorrect foreign key constraint that references non-existent users table
DO $$ 
BEGIN 
    IF EXISTS (
        SELECT 1 
        FROM information_schema.table_constraints 
        WHERE constraint_name = 'accepted_jobs_user_id_fkey' 
        AND table_name = 'accepted_jobs'
    ) THEN
        ALTER TABLE public.accepted_jobs DROP CONSTRAINT accepted_jobs_user_id_fkey;
    END IF;
END $$;

-- Add correct foreign key constraint to reference profiles.user_id instead
ALTER TABLE public.accepted_jobs 
ADD CONSTRAINT accepted_jobs_user_id_fkey 
FOREIGN KEY (user_id) REFERENCES public.profiles(user_id);

-- Also fix assigned_installer column to reference profiles.user_id
DO $$ 
BEGIN 
    IF EXISTS (
        SELECT 1 
        FROM information_schema.table_constraints 
        WHERE constraint_name = 'accepted_jobs_assigned_installer_fkey' 
        AND table_name = 'accepted_jobs'
    ) THEN
        ALTER TABLE public.accepted_jobs DROP CONSTRAINT accepted_jobs_assigned_installer_fkey;
    END IF;
END $$;

ALTER TABLE public.accepted_jobs 
ADD CONSTRAINT accepted_jobs_assigned_installer_fkey 
FOREIGN KEY (assigned_installer) REFERENCES public.profiles(user_id);