-- Check current foreign key constraints on accepted_jobs
SELECT
    tc.table_name, 
    kcu.column_name, 
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name,
    tc.constraint_name
FROM 
    information_schema.table_constraints AS tc 
    JOIN information_schema.key_column_usage AS kcu
      ON tc.constraint_name = kcu.constraint_name
    JOIN information_schema.constraint_column_usage AS ccu
      ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY' 
    AND tc.table_name='accepted_jobs';

-- Drop the incorrect foreign key constraint if it exists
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

-- Add correct foreign key constraint to profiles table instead
ALTER TABLE public.accepted_jobs 
ADD CONSTRAINT accepted_jobs_user_id_fkey 
FOREIGN KEY (user_id) REFERENCES public.profiles(user_id);

-- Also fix the assigned_installer column to reference profiles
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