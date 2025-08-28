-- Drop existing functions first to avoid return type conflicts
DROP FUNCTION IF EXISTS public.get_installer_performance_metrics(uuid);
DROP FUNCTION IF EXISTS public.get_overdue_unscheduled_jobs(uuid);

-- Create updated get_installer_performance_metrics function with 5 minutes timing
CREATE OR REPLACE FUNCTION public.get_installer_performance_metrics(installer_user_id uuid)
 RETURNS TABLE(total_jobs bigint, jobs_scheduled_within_5min bigint, average_scheduling_time_minutes numeric, current_overdue_count bigint, performance_percentage numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH job_stats AS (
    SELECT 
      COUNT(*) as total,
      COUNT(CASE WHEN scheduled_date IS NOT NULL AND 
        (EXTRACT(EPOCH FROM (scheduled_date - accepted_at)) / 60) <= 5 THEN 1 END) as within_5min,
      AVG(CASE WHEN scheduled_date IS NOT NULL THEN 
        (EXTRACT(EPOCH FROM (scheduled_date - accepted_at)) / 60) END) as avg_time_minutes,
      COUNT(CASE WHEN scheduled_date IS NULL AND status = 'pending' AND
        (EXTRACT(EPOCH FROM (NOW() - accepted_at)) / 60) > 5 THEN 1 END) as current_overdue
    FROM public.accepted_jobs
    WHERE user_id = installer_user_id
      AND created_at >= NOW() - INTERVAL '30 days'
  )
  SELECT 
    total,
    within_5min,
    COALESCE(avg_time_minutes, 0),
    current_overdue,
    CASE WHEN total > 0 THEN (within_5min::numeric / total::numeric) * 100 ELSE 0 END
  FROM job_stats;
$function$;

-- Create updated get_overdue_unscheduled_jobs function with 5 minutes timing
CREATE OR REPLACE FUNCTION public.get_overdue_unscheduled_jobs(installer_user_id uuid)
 RETURNS TABLE(job_id uuid, property_address text, sign_type text, priority text, minutes_since_assignment numeric, accepted_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT 
    aj.id,
    aj.property_address,
    aj.sign_type,
    aj.priority,
    (EXTRACT(EPOCH FROM (NOW() - aj.accepted_at)) / 60) as minutes_since_assignment,
    aj.accepted_at
  FROM public.accepted_jobs aj
  WHERE aj.user_id = installer_user_id
    AND aj.status NOT IN ('completed', 'in_progress')
    AND (
      -- Jobs that are pending and not scheduled (5 minutes instead of 3 hours)
      (aj.status = 'pending' AND aj.scheduled_date IS NULL AND (EXTRACT(EPOCH FROM (NOW() - aj.accepted_at)) / 60) > 5)
      OR
      -- Jobs that are scheduled but past their deadline
      (aj.status = 'scheduled' AND aj.deadline < NOW())
    );
$function$;

-- Update get_installer_reliability_index function to use 5 minutes
CREATE OR REPLACE FUNCTION public.get_installer_reliability_index(installer_user_id uuid)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH scheduling_scores AS (
    SELECT 
      CASE 
        WHEN scheduled_date IS NULL THEN 0
        WHEN (EXTRACT(EPOCH FROM (scheduled_date - accepted_at)) / 60) <= 5 THEN 100
        WHEN (EXTRACT(EPOCH FROM (scheduled_date - accepted_at)) / 60) <= 15 THEN 75
        WHEN (EXTRACT(EPOCH FROM (scheduled_date - accepted_at)) / 60) <= 30 THEN 50
        WHEN (EXTRACT(EPOCH FROM (scheduled_date - accepted_at)) / 60) <= 60 THEN 25
        ELSE 0
      END as scheduling_score
    FROM public.accepted_jobs
    WHERE user_id = installer_user_id
      AND accepted_at >= NOW() - INTERVAL '30 days'
  ),
  completion_scores AS (
    SELECT 
      CASE 
        WHEN completed_at IS NULL THEN NULL
        WHEN completed_at <= deadline THEN 100
        WHEN EXTRACT(EPOCH FROM (completed_at - deadline)) / 3600 <= 6 THEN 80
        WHEN EXTRACT(EPOCH FROM (completed_at - deadline)) / 3600 <= 12 THEN 60
        ELSE 0
      END as completion_score
    FROM public.accepted_jobs
    WHERE user_id = installer_user_id
      AND completed_at IS NOT NULL
      AND accepted_at >= NOW() - INTERVAL '30 days'
  )
  SELECT COALESCE(
    (
      (SELECT AVG(scheduling_score) FROM scheduling_scores) * 0.5 +
      (SELECT AVG(completion_score) FROM completion_scores WHERE completion_score IS NOT NULL) * 0.5
    ),
    0
  );
$function$;

-- Update get_installer_overall_performance function to use 5 minutes
CREATE OR REPLACE FUNCTION public.get_installer_overall_performance(installer_user_id uuid)
 RETURNS TABLE(response_time_score numeric, reliability_index numeric, territory_coverage numeric, overall_score numeric, trend_direction text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH current_metrics AS (
    SELECT 
      public.get_installer_response_time_score(installer_user_id) as response_score,
      public.get_installer_reliability_index(installer_user_id) as reliability_score,
      public.get_installer_territory_coverage(installer_user_id) as coverage_score
  ),
  previous_metrics AS (
    SELECT 
      COALESCE(AVG(CASE 
        WHEN aj.accepted_at >= NOW() - INTERVAL '60 days' 
         AND aj.accepted_at < NOW() - INTERVAL '30 days' 
        THEN 
          CASE 
            WHEN aj.scheduled_date IS NULL THEN 0
            WHEN (EXTRACT(EPOCH FROM (aj.scheduled_date - aj.accepted_at)) / 60) <= 5 THEN 100
            ELSE GREATEST(0, 100 - ((EXTRACT(EPOCH FROM (aj.scheduled_date - aj.accepted_at)) / 60) * 2))
          END
      END), 0) as prev_performance
    FROM public.accepted_jobs aj
    WHERE aj.user_id = installer_user_id
  )
  SELECT 
    cm.response_score,
    cm.reliability_score,
    cm.coverage_score,
    (cm.response_score * 0.3 + cm.reliability_score * 0.4 + cm.coverage_score * 0.2 + 
     LEAST(cm.response_score, cm.reliability_score) * 0.1) as overall_score,
    CASE 
      WHEN cm.reliability_score > pm.prev_performance + 5 THEN 'improving'
      WHEN cm.reliability_score < pm.prev_performance - 5 THEN 'declining'
      ELSE 'stable'
    END as trend_direction
  FROM current_metrics cm, previous_metrics pm;
$function$;