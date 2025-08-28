-- Add original_installer_id to available_jobs table to track who should handle removals
ALTER TABLE public.available_jobs 
ADD COLUMN original_installer_id UUID DEFAULT NULL;

-- Add comment to explain the column
COMMENT ON COLUMN public.available_jobs.original_installer_id IS 'The installer who completed the original installation (for removal jobs)';

-- Create function to find original installer for a property
CREATE OR REPLACE FUNCTION public.get_original_installer_for_property(p_property_address text, p_sign_type text)
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT DISTINCT aj.user_id
  FROM public.accepted_jobs aj
  WHERE aj.property_address = p_property_address
    AND aj.sign_type = p_sign_type
    AND aj.order_type = 'installation'
    AND aj.status = 'completed'
  ORDER BY aj.completed_at DESC
  LIMIT 1;
$function$;