-- Create function to calculate hours since job assignment
CREATE OR REPLACE FUNCTION public.get_hours_since_assignment(assignment_time timestamp with time zone)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXTRACT(EPOCH FROM (now() - assignment_time)) / 3600;
$$;

-- Create function to get overdue unscheduled jobs for an installer
CREATE OR REPLACE FUNCTION public.get_overdue_unscheduled_jobs(installer_user_id uuid)
RETURNS TABLE (
  job_id uuid,
  property_address text,
  sign_type text,
  priority text,
  hours_since_assignment numeric,
  accepted_at timestamp with time zone
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT 
    aj.id,
    aj.property_address,
    aj.sign_type,
    aj.priority,
    public.get_hours_since_assignment(aj.accepted_at) as hours_since_assignment,
    aj.accepted_at
  FROM public.accepted_jobs aj
  WHERE aj.user_id = installer_user_id
    AND aj.status = 'pending'
    AND aj.scheduled_date IS NULL
    AND public.get_hours_since_assignment(aj.accepted_at) > 3;
$$;

-- Create function to get installer performance metrics
CREATE OR REPLACE FUNCTION public.get_installer_performance_metrics(installer_user_id uuid)
RETURNS TABLE (
  total_jobs bigint,
  jobs_scheduled_within_3h bigint,
  average_scheduling_time_hours numeric,
  current_overdue_count bigint,
  performance_percentage numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH job_stats AS (
    SELECT 
      COUNT(*) as total,
      COUNT(CASE WHEN scheduled_date IS NOT NULL AND 
        public.get_hours_since_assignment(accepted_at) <= 3 THEN 1 END) as within_3h,
      AVG(CASE WHEN scheduled_date IS NOT NULL THEN 
        public.get_hours_since_assignment(accepted_at) END) as avg_time,
      COUNT(CASE WHEN scheduled_date IS NULL AND status = 'pending' AND
        public.get_hours_since_assignment(accepted_at) > 3 THEN 1 END) as current_overdue
    FROM public.accepted_jobs
    WHERE user_id = installer_user_id
      AND created_at >= NOW() - INTERVAL '30 days'
  )
  SELECT 
    total,
    within_3h,
    COALESCE(avg_time, 0),
    current_overdue,
    CASE WHEN total > 0 THEN (within_3h::numeric / total::numeric) * 100 ELSE 0 END
  FROM job_stats;
$$;

-- Create function to get all installers with their current overdue status
CREATE OR REPLACE FUNCTION public.get_all_installer_status()
RETURNS TABLE (
  installer_id uuid,
  installer_name text,
  installer_company text,
  current_overdue_count bigint,
  total_pending_count bigint,
  performance_percentage numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT 
    p.user_id,
    p.name,
    p.company,
    COUNT(CASE WHEN aj.scheduled_date IS NULL AND aj.status = 'pending' AND
      public.get_hours_since_assignment(aj.accepted_at) > 3 THEN 1 END) as current_overdue,
    COUNT(CASE WHEN aj.status = 'pending' THEN 1 END) as total_pending,
    COALESCE(
      (SELECT performance_percentage FROM public.get_installer_performance_metrics(p.user_id)),
      0
    ) as performance_percentage
  FROM public.profiles p
  LEFT JOIN public.accepted_jobs aj ON p.user_id = aj.user_id
  WHERE p.role = 'installer'
  GROUP BY p.user_id, p.name, p.company;
$$;