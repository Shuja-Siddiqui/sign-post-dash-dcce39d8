-- Update the overdue function to exclude jobs that are already in progress
CREATE OR REPLACE FUNCTION public.get_overdue_unscheduled_jobs(installer_user_id uuid)
RETURNS TABLE(job_id uuid, property_address text, sign_type text, priority text, hours_since_assignment numeric, accepted_at timestamp with time zone)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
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
    AND aj.status NOT IN ('completed', 'in_progress') -- Exclude completed and in-progress jobs
    AND (
      -- Jobs that are pending and not scheduled (original logic)
      (aj.status = 'pending' AND aj.scheduled_date IS NULL AND public.get_hours_since_assignment(aj.accepted_at) > 3)
      OR
      -- Jobs that are scheduled but past their deadline (new logic)
      (aj.status = 'scheduled' AND aj.deadline < NOW())
    );
$$;