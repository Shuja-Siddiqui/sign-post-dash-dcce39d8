-- Fix the installer job claiming policy
-- Drop the problematic policy
DROP POLICY IF EXISTS "Installers can claim available jobs" ON public.available_jobs;

-- Create a simpler, working policy for installers to claim jobs
CREATE POLICY "Installers can claim available jobs" 
ON public.available_jobs 
FOR UPDATE 
USING (
  -- Allow if current status is available AND user is installer
  status = 'available' AND is_installer()
)
WITH CHECK (
  -- Allow if new status is claimed AND user is installer  
  status = 'claimed' AND is_installer()
);

-- Also add a policy for installers to view available jobs (needed for claiming)
CREATE POLICY "Installers can view available jobs for claiming" 
ON public.available_jobs 
FOR SELECT 
USING (
  status = 'available' AND is_installer()
);