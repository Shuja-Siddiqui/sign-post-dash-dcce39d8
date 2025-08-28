-- Create a security definer function to get the current user's role
CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS TEXT AS $$
  SELECT role FROM public.profiles WHERE user_id = auth.uid();
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

-- Drop the existing policy that doesn't check user role
DROP POLICY IF EXISTS "Installers can update job status to claimed" ON public.available_jobs;

-- Create a new policy that properly checks if the user is an installer
CREATE POLICY "Installers can update job status to claimed"
ON public.available_jobs
FOR UPDATE
USING (status = 'available'::text AND public.get_current_user_role() = 'installer')
WITH CHECK (status = 'claimed'::text AND public.get_current_user_role() = 'installer');