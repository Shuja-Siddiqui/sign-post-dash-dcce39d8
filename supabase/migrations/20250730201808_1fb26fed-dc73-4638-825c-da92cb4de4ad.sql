-- TEMPORARY: Create permissive policy for debugging job claiming
-- This removes security temporarily to test the flow
-- We'll fix this properly after confirming the claim logic works

-- Drop the current installer claiming policy
DROP POLICY IF EXISTS "Installers can claim available jobs" ON public.available_jobs;

-- Create a temporary permissive policy that allows any authenticated user to claim jobs
CREATE POLICY "TEMP: Anyone can claim available jobs" 
ON public.available_jobs 
FOR UPDATE 
USING (
  -- Allow if current status is available AND user is authenticated
  status = 'available' AND auth.uid() IS NOT NULL
)
WITH CHECK (
  -- Allow if new status is claimed AND user is authenticated
  status = 'claimed' AND auth.uid() IS NOT NULL
);

-- Also ensure authenticated users can view available jobs
DROP POLICY IF EXISTS "Installers can view available jobs for claiming" ON public.available_jobs;

CREATE POLICY "TEMP: Anyone can view available jobs" 
ON public.available_jobs 
FOR SELECT 
USING (
  status = 'available' AND auth.uid() IS NOT NULL
);