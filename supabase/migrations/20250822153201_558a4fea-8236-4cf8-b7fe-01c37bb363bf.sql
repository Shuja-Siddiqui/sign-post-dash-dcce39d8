-- Update the handle_new_user function to set installers as inactive by default
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, name, company, phone, role, rate_per_job, is_active)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'name', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'company', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'phone', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'role', 'agent'),
    CASE 
      WHEN COALESCE(NEW.raw_user_meta_data ->> 'role', 'agent') = 'installer' THEN 0
      ELSE NULL
    END,
    -- Set installers as inactive by default, others as active
    CASE 
      WHEN COALESCE(NEW.raw_user_meta_data ->> 'role', 'agent') = 'installer' THEN false
      ELSE true
    END
  );
  RETURN NEW;
END;
$$;