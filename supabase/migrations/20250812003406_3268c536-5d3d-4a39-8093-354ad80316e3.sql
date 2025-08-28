-- Update the get_installer_dashboard_stats function to calculate weekly earnings based on installer rate per job
DROP FUNCTION IF EXISTS public.get_installer_dashboard_stats(uuid);

CREATE OR REPLACE FUNCTION public.get_installer_dashboard_stats(installer_user_id uuid)
 RETURNS TABLE(todays_jobs bigint, upcoming_jobs bigint, weekly_earnings numeric, total_distance numeric, total_jobs_this_month bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH job_stats AS (
    SELECT 
      -- Today's jobs (scheduled for today)
      COUNT(CASE WHEN aj.scheduled_date::date = CURRENT_DATE THEN 1 END) as todays_jobs,
      
      -- Upcoming jobs (scheduled after today)
      COUNT(CASE WHEN aj.scheduled_date::date > CURRENT_DATE THEN 1 END) as upcoming_jobs,
      
      -- Count of completed jobs this week for rate calculation
      COUNT(CASE WHEN aj.status = 'completed' 
        AND aj.completed_at >= date_trunc('week', CURRENT_DATE)
        AND aj.completed_at < date_trunc('week', CURRENT_DATE) + INTERVAL '7 days'
        THEN 1 END) as weekly_completed_jobs,
      
      -- Total distance (all assigned jobs)
      COALESCE(SUM(aj.distance), 0) as total_distance,
      
      -- Total jobs this month (completed)
      COUNT(CASE WHEN aj.status = 'completed' 
        AND aj.completed_at >= date_trunc('month', CURRENT_DATE)
        AND aj.completed_at < date_trunc('month', CURRENT_DATE) + INTERVAL '1 month'
        THEN 1 END) as total_jobs_this_month
        
    FROM public.accepted_jobs aj
    WHERE aj.user_id = installer_user_id
  ),
  installer_rate AS (
    SELECT COALESCE(p.rate_per_job, 0) as rate_per_job
    FROM public.profiles p
    WHERE p.user_id = installer_user_id
  )
  SELECT 
    js.todays_jobs,
    js.upcoming_jobs,
    -- Weekly earnings = completed jobs this week × installer's rate per job
    (js.weekly_completed_jobs * ir.rate_per_job) as weekly_earnings,
    js.total_distance,
    js.total_jobs_this_month
  FROM job_stats js
  CROSS JOIN installer_rate ir;
$function$;