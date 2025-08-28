-- Fix RLS policy for job claiming - simplified approach

-- Drop the problematic policy
DROP POLICY IF EXISTS "Installers can claim jobs" ON public.available_jobs;

-- Create a security definer function to check if user is installer
CREATE OR REPLACE FUNCTION public.is_installer()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE user_id = auth.uid() 
    AND role = 'installer'
  );
$$;

-- Create new simplified policy for installers to claim jobs
CREATE POLICY "Installers can claim available jobs" 
ON public.available_jobs 
FOR UPDATE 
USING (
  status = 'available' 
  AND public.is_installer()
)
WITH CHECK (
  status = 'claimed'
  AND public.is_installer()
);