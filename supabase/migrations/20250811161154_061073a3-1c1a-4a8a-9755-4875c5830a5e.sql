-- Create admin function to update installer rate per job
CREATE OR REPLACE FUNCTION public.admin_update_installer_rate(p_installer_id uuid, p_rate numeric)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  current_user_role text;
BEGIN
  -- Check if the current user is an admin
  SELECT role INTO current_user_role 
  FROM public.profiles 
  WHERE user_id = auth.uid();
  
  -- Only allow admins to use this function
  IF current_user_role != 'admin' THEN
    RAISE EXCEPTION 'Only admins can update installer rates';
  END IF;
  
  -- Validate rate is not negative
  IF p_rate < 0 THEN
    RAISE EXCEPTION 'Rate per job cannot be negative';
  END IF;
  
  -- Update the installer's rate per job
  UPDATE public.profiles 
  SET 
    rate_per_job = p_rate,
    updated_at = now()
  WHERE user_id = p_installer_id 
    AND role = 'installer';
  
  RETURN FOUND;
END;
$function$;