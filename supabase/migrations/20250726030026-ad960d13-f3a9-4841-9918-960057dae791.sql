-- Fix remaining function search path warning
-- =====================================================

-- Update the auto_reschedule_missed_jobs function to set proper search_path
CREATE OR REPLACE FUNCTION public.auto_reschedule_missed_jobs()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Update jobs that are scheduled for yesterday or earlier but still in 'scheduled' status
  -- Reschedule them for today and unassign them
  UPDATE public.accepted_jobs 
  SET 
    scheduled_date = CURRENT_DATE,
    assigned_installer = NULL,
    updated_at = NOW()
  WHERE 
    status = 'scheduled' 
    AND scheduled_date::date < CURRENT_DATE;
    
  -- Log the number of jobs rescheduled (optional)
  RAISE NOTICE 'Auto-rescheduled % missed jobs to today and unassigned them', 
    (SELECT COUNT(*) FROM public.accepted_jobs 
     WHERE status = 'scheduled' 
     AND scheduled_date::date = CURRENT_DATE 
     AND updated_at::date = CURRENT_DATE);
END;
$$;