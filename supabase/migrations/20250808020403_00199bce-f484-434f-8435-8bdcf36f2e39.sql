-- Add riders field to available_jobs table
ALTER TABLE public.available_jobs 
ADD COLUMN riders jsonb DEFAULT '[]'::jsonb;

-- Add riders field to accepted_jobs table  
ALTER TABLE public.accepted_jobs 
ADD COLUMN riders jsonb DEFAULT '[]'::jsonb;

-- Add comment for documentation
COMMENT ON COLUMN public.available_jobs.riders IS 'Array of rider text strings (e.g., ["Pool", "Garden", "For Rent"])';
COMMENT ON COLUMN public.accepted_jobs.riders IS 'Array of rider text strings copied from available_jobs when job is claimed';