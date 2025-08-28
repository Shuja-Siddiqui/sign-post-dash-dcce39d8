-- Add urgent rates to job_rate_schedules table
ALTER TABLE public.job_rate_schedules 
ADD COLUMN urgent_installation_rate integer NOT NULL DEFAULT 25,
ADD COLUMN urgent_removal_rate integer NOT NULL DEFAULT 15;

-- Drop and recreate the get_current_job_rates function with urgent rates
DROP FUNCTION IF EXISTS public.get_current_job_rates();

CREATE OR REPLACE FUNCTION public.get_current_job_rates()
 RETURNS TABLE(
   installation_rate integer, 
   removal_rate integer,
   urgent_installation_rate integer,
   urgent_removal_rate integer
 )
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT 
    installation_rate, 
    removal_rate,
    urgent_installation_rate,
    urgent_removal_rate
  FROM public.job_rate_schedules
  WHERE effective_from <= now()
  ORDER BY effective_from DESC
  LIMIT 1;
$function$;