-- Re-enable RLS on available_jobs with proper policies for the job flow
ALTER TABLE public.available_jobs ENABLE ROW LEVEL SECURITY;

-- Drop existing policies to recreate them properly
DROP POLICY IF EXISTS "Anyone can view available jobs" ON public.available_jobs;
DROP POLICY IF EXISTS "Agents can create their own jobs" ON public.available_jobs;
DROP POLICY IF EXISTS "Agents can update their own jobs" ON public.available_jobs;
DROP POLICY IF EXISTS "Installers can claim available jobs" ON public.available_jobs;

-- Policy 1: Anyone can view jobs that are available (for job opportunities map)
CREATE POLICY "Anyone can view available jobs" 
ON public.available_jobs 
FOR SELECT 
USING (status = 'available');

-- Policy 2: Agents can create their own jobs
CREATE POLICY "Agents can create their own jobs" 
ON public.available_jobs 
FOR INSERT 
WITH CHECK (auth.uid() = agent_id);

-- Policy 3: Agents can update their own jobs (for job management)
CREATE POLICY "Agents can update their own jobs" 
ON public.available_jobs 
FOR UPDATE 
USING (auth.uid() = agent_id AND status != 'claimed')
WITH CHECK (auth.uid() = agent_id);

-- Policy 4: Installers can claim available jobs (separate from agent updates)
CREATE POLICY "Installers can claim available jobs" 
ON public.available_jobs 
FOR UPDATE 
USING (
  status = 'available' 
  AND is_installer()
)
WITH CHECK (
  status = 'claimed' 
  AND is_installer()
);

-- Policy 5: Allow agents to view their own jobs regardless of status
CREATE POLICY "Agents can view their own jobs" 
ON public.available_jobs 
FOR SELECT 
USING (auth.uid() = agent_id);