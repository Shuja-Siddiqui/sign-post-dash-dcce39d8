-- Fix existing removal jobs by assigning them to original installers
UPDATE public.accepted_jobs 
SET assigned_installer = public.get_original_installer_for_property(property_address, sign_type)
WHERE order_type = 'removal' 
  AND assigned_installer IS NULL
  AND public.get_original_installer_for_property(property_address, sign_type) IS NOT NULL;

-- Create function to auto-assign removal jobs to original installer
CREATE OR REPLACE FUNCTION public.auto_assign_removal_job()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  original_installer_id UUID;
BEGIN
  -- Only process removal jobs
  IF NEW.order_type = 'removal' THEN
    -- Get the original installer for this property and sign type
    SELECT public.get_original_installer_for_property(NEW.property_address, NEW.sign_type) 
    INTO original_installer_id;
    
    -- If we found an original installer, assign the removal job to them
    IF original_installer_id IS NOT NULL THEN
      NEW.assigned_installer := original_installer_id;
      
      -- Log the assignment
      RAISE LOG 'Auto-assigned removal job % at % to installer %', 
        NEW.id, NEW.property_address, original_installer_id;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger to auto-assign removal jobs on insert/update
DROP TRIGGER IF EXISTS auto_assign_removal_trigger ON public.accepted_jobs;
CREATE TRIGGER auto_assign_removal_trigger
  BEFORE INSERT OR UPDATE ON public.accepted_jobs
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_assign_removal_job();