-- Drop the problematic policy
DROP POLICY IF EXISTS "Installers can update job status to claimed" ON public.available_jobs;

-- Create a simpler policy that just checks if the user has an installer profile
CREATE POLICY "Installers can update job status to claimed"
ON public.available_jobs
FOR UPDATE
USING (
  status = 'available'::text 
  AND EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE user_id = auth.uid() 
    AND role = 'installer'
  )
)
WITH CHECK (
  status = 'claimed'::text 
  AND EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE user_id = auth.uid() 
    AND role = 'installer'
  )
);