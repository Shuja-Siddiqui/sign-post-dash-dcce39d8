-- Create function for Response Time Score
CREATE OR REPLACE FUNCTION public.get_installer_response_time_score(installer_user_id uuid)
RETURNS numeric
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
  WITH job_responses AS (
    SELECT 
      aj.priority,
      EXTRACT(EPOCH FROM (aj.accepted_at - avj.created_at)) / 3600 as claim_delay_hours
    FROM public.accepted_jobs aj
    JOIN public.available_jobs avj ON aj.available_job_id = avj.id
    WHERE aj.user_id = installer_user_id
      AND aj.accepted_at >= NOW() - INTERVAL '30 days'
  ),
  weighted_scores AS (
    SELECT 
      CASE 
        WHEN priority = 'high' THEN 1.5
        WHEN priority = 'normal' THEN 1.0
        ELSE 0.7
      END as priority_weight,
      GREATEST(0, 100 - (claim_delay_hours * 5)) as base_score
    FROM job_responses
  )
  SELECT COALESCE(
    SUM(base_score * priority_weight) / NULLIF(SUM(priority_weight), 0),
    0
  )
  FROM weighted_scores;
$function$;

-- Create function for Reliability Index
CREATE OR REPLACE FUNCTION public.get_installer_reliability_index(installer_user_id uuid)
RETURNS numeric
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
  WITH scheduling_scores AS (
    SELECT 
      CASE 
        WHEN scheduled_date IS NULL THEN 0
        WHEN EXTRACT(EPOCH FROM (scheduled_date - accepted_at)) / 3600 <= 3 THEN 100
        WHEN EXTRACT(EPOCH FROM (scheduled_date - accepted_at)) / 3600 <= 6 THEN 75
        WHEN EXTRACT(EPOCH FROM (scheduled_date - accepted_at)) / 3600 <= 12 THEN 50
        WHEN EXTRACT(EPOCH FROM (scheduled_date - accepted_at)) / 3600 <= 24 THEN 25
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

-- Create function for Territory Coverage Efficiency
CREATE OR REPLACE FUNCTION public.get_installer_territory_coverage(installer_user_id uuid)
RETURNS numeric
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $function$
  WITH installer_territory_jobs AS (
    SELECT COUNT(*) as available_count
    FROM public.available_jobs avj
    WHERE avj.created_at >= NOW() - INTERVAL '30 days'
      AND avj.status = 'available'
      AND EXISTS (
        SELECT 1 
        FROM public.installer_territories it
        JOIN public.territories t ON it.territory_id = t.id
        WHERE it.installer_id = installer_user_id
          AND t.is_active = true
          AND (
            avj.territory_zip_codes && t.zip_codes
            OR avj.territory_zip_codes IS NULL
            OR t.zip_codes IS NULL
          )
      )
  ),
  installer_claimed_jobs AS (
    SELECT COUNT(*) as claimed_count
    FROM public.accepted_jobs aj
    WHERE aj.user_id = installer_user_id
      AND aj.accepted_at >= NOW() - INTERVAL '30 days'
  )
  SELECT CASE 
    WHEN (SELECT available_count FROM installer_territory_jobs) = 0 THEN 0
    ELSE LEAST(100, 
      ((SELECT claimed_count FROM installer_claimed_jobs)::numeric / 
       (SELECT available_count FROM installer_territory_jobs)::numeric) * 125
    )
  END;
$function$;

-- Create function for Overall Performance Index
CREATE OR REPLACE FUNCTION public.get_installer_overall_performance(installer_user_id uuid)
RETURNS TABLE(
  response_time_score numeric,
  reliability_index numeric,
  territory_coverage numeric,
  overall_score numeric,
  trend_direction text
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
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
            WHEN EXTRACT(EPOCH FROM (aj.scheduled_date - aj.accepted_at)) / 3600 <= 3 THEN 100
            ELSE GREATEST(0, 100 - (EXTRACT(EPOCH FROM (aj.scheduled_date - aj.accepted_at)) / 3600 * 5))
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