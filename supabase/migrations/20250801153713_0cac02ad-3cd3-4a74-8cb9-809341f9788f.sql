-- Update the get_installer_dashboard_stats function to use payment_amount instead of installer_payment_rate
CREATE OR REPLACE FUNCTION public.get_installer_dashboard_stats(installer_user_id uuid)
 RETURNS TABLE(todays_jobs bigint, upcoming_jobs bigint, weekly_earnings numeric, total_distance numeric, total_jobs_this_month bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT 
    -- Today's jobs (scheduled for today)
    COUNT(CASE WHEN aj.scheduled_date::date = CURRENT_DATE THEN 1 END) as todays_jobs,
    
    -- Upcoming jobs (scheduled after today)
    COUNT(CASE WHEN aj.scheduled_date::date > CURRENT_DATE THEN 1 END) as upcoming_jobs,
    
    -- Weekly earnings (completed jobs this week) - using payment_amount instead of installer_payment_rate
    COALESCE(SUM(CASE WHEN aj.status = 'completed' 
      AND aj.completed_at >= date_trunc('week', CURRENT_DATE)
      AND aj.completed_at < date_trunc('week', CURRENT_DATE) + INTERVAL '7 days'
      THEN aj.payment_amount END), 0) as weekly_earnings,
    
    -- Total distance (all assigned jobs)
    COALESCE(SUM(aj.distance), 0) as total_distance,
    
    -- Total jobs this month (completed)
    COUNT(CASE WHEN aj.status = 'completed' 
      AND aj.completed_at >= date_trunc('month', CURRENT_DATE)
      AND aj.completed_at < date_trunc('month', CURRENT_DATE) + INTERVAL '1 month'
      THEN 1 END) as total_jobs_this_month
      
  FROM public.accepted_jobs aj
  WHERE aj.user_id = installer_user_id;
$function$