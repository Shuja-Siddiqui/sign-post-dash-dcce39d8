-- Add installer tier to profiles table
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS tier TEXT DEFAULT 'basic' CHECK (tier IN ('basic', 'premium'));

-- Add index for better performance on tier queries
CREATE INDEX IF NOT EXISTS idx_profiles_tier ON public.profiles(tier);
CREATE INDEX IF NOT EXISTS idx_profiles_role_active ON public.profiles(role, is_active);

-- Create function to get installer performance suggestions
CREATE OR REPLACE FUNCTION public.get_installer_tier_suggestions()
RETURNS TABLE(
  installer_id uuid,
  installer_name text,
  current_tier text,
  suggested_tier text,
  reason text,
  performance_percentage numeric,
  total_jobs bigint,
  current_overdue_count bigint
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT 
    p.user_id,
    p.name,
    p.tier,
    CASE 
      -- Suggest promotion to premium for basic installers with good performance
      WHEN p.tier = 'basic' 
           AND perf.performance_percentage >= 85 
           AND perf.total_jobs >= 20 
           AND perf.current_overdue_count = 0 
      THEN 'premium'
      
      -- Suggest demotion to basic for premium installers with poor performance
      WHEN p.tier = 'premium' 
           AND (perf.performance_percentage < 70 
                OR perf.current_overdue_count > 3)
      THEN 'basic'
      
      ELSE p.tier
    END as suggested_tier,
    
    CASE 
      WHEN p.tier = 'basic' 
           AND perf.performance_percentage >= 85 
           AND perf.total_jobs >= 20 
           AND perf.current_overdue_count = 0 
      THEN 'Excellent performance: ' || perf.performance_percentage::text || '% scheduling rate, ' || perf.total_jobs::text || ' total jobs, no overdue jobs'
      
      WHEN p.tier = 'premium' 
           AND perf.performance_percentage < 70 
      THEN 'Poor scheduling performance: ' || perf.performance_percentage::text || '% scheduling rate'
      
      WHEN p.tier = 'premium' 
           AND perf.current_overdue_count > 3
      THEN 'Too many overdue jobs: ' || perf.current_overdue_count::text || ' current overdue'
      
      ELSE 'No change recommended'
    END as reason,
    
    perf.performance_percentage,
    perf.total_jobs,
    perf.current_overdue_count
    
  FROM public.profiles p
  LEFT JOIN LATERAL public.get_installer_performance_metrics(p.user_id) perf ON true
  WHERE p.role = 'installer' 
    AND p.is_active = true;
$$;

-- Create function to get installer jobs overview for admin
CREATE OR REPLACE FUNCTION public.admin_get_installer_jobs_overview(p_installer_id uuid)
RETURNS TABLE(
  claimed_jobs_count bigint,
  claimed_jobs jsonb,
  available_jobs_count bigint,
  available_jobs jsonb,
  installer_territories text[]
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  WITH installer_territories AS (
    SELECT ARRAY_AGG(DISTINCT unnest(t.zip_codes)) as zip_codes
    FROM public.installer_territories it
    JOIN public.territories t ON it.territory_id = t.id
    WHERE it.installer_id = p_installer_id
  ),
  claimed_jobs AS (
    SELECT 
      COUNT(*) as count,
      COALESCE(json_agg(
        json_build_object(
          'id', aj.id,
          'property_address', aj.property_address,
          'sign_type', aj.sign_type,
          'status', aj.status,
          'priority', aj.priority,
          'payment_amount', aj.payment_amount,
          'accepted_at', aj.accepted_at,
          'scheduled_date', aj.scheduled_date,
          'completed_at', aj.completed_at
        ) ORDER BY aj.accepted_at DESC
      ), '[]'::json) as jobs
    FROM public.accepted_jobs aj
    WHERE aj.user_id = p_installer_id
  ),
  available_in_territory AS (
    SELECT 
      COUNT(*) as count,
      COALESCE(json_agg(
        json_build_object(
          'id', av.id,
          'property_address', av.property_address,
          'sign_type', av.sign_type,
          'status', av.status,
          'priority', av.priority,
          'payment_amount', av.payment_amount,
          'created_at', av.created_at,
          'deadline', av.deadline,
          'agent_name', av.agent_name,
          'agent_company', av.agent_company
        ) ORDER BY av.created_at DESC
      ), '[]'::json) as jobs
    FROM public.available_jobs av
    CROSS JOIN installer_territories it
    WHERE av.status = 'available'
      AND EXISTS (
        SELECT 1 FROM unnest(av.territory_zip_codes) as job_zip
        WHERE job_zip = ANY(it.zip_codes)
      )
  )
  SELECT 
    cj.count,
    cj.jobs::jsonb,
    avt.count,
    avt.jobs::jsonb,
    COALESCE(it.zip_codes, ARRAY[]::text[])
  FROM claimed_jobs cj
  CROSS JOIN available_in_territory avt
  CROSS JOIN installer_territories it;
$$;

-- Create function for admin to update installer status and tier
CREATE OR REPLACE FUNCTION public.admin_update_installer(
  p_installer_id uuid,
  p_is_active boolean DEFAULT NULL,
  p_tier text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  current_user_role text;
BEGIN
  -- Check if the current user is an admin
  SELECT role INTO current_user_role 
  FROM public.profiles 
  WHERE user_id = auth.uid();
  
  IF current_user_role != 'admin' THEN
    RAISE EXCEPTION 'Only admins can update installer status';
  END IF;
  
  -- Update the installer
  UPDATE public.profiles 
  SET 
    is_active = COALESCE(p_is_active, is_active),
    tier = COALESCE(p_tier, tier),
    updated_at = now()
  WHERE user_id = p_installer_id 
    AND role = 'installer';
  
  RETURN FOUND;
END;
$$;

-- Create function for admin to permanently delete installer
CREATE OR REPLACE FUNCTION public.admin_delete_installer(p_installer_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  current_user_role text;
BEGIN
  -- Check if the current user is an admin
  SELECT role INTO current_user_role 
  FROM public.profiles 
  WHERE user_id = auth.uid();
  
  IF current_user_role != 'admin' THEN
    RAISE EXCEPTION 'Only admins can delete installers';
  END IF;
  
  -- Delete related records first (CASCADE should handle this, but being explicit)
  DELETE FROM public.installer_territories WHERE installer_id = p_installer_id;
  DELETE FROM public.accepted_jobs WHERE user_id = p_installer_id;
  DELETE FROM public.installation_completions WHERE installer_id = p_installer_id;
  
  -- Delete the profile
  DELETE FROM public.profiles WHERE user_id = p_installer_id AND role = 'installer';
  
  RETURN FOUND;
END;
$$;