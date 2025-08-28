-- Fix RLS policies for available_jobs to allow installers to claim jobs properly

-- Drop existing problematic policies
DROP POLICY IF EXISTS "Installers can claim available jobs" ON public.available_jobs;
DROP POLICY IF EXISTS "Installers can update job status to claimed" ON public.available_jobs;

-- Create a simpler, working policy for installers to claim jobs
CREATE POLICY "Installers can claim jobs" 
ON public.available_jobs 
FOR UPDATE 
USING (
  status = 'available' 
  AND EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE user_id = auth.uid() 
    AND role = 'installer'
  )
)
WITH CHECK (
  status = 'claimed'
  AND EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE user_id = auth.uid() 
    AND role = 'installer'
  )
);