-- Add rate_per_job column to profiles table
ALTER TABLE public.profiles 
ADD COLUMN rate_per_job numeric DEFAULT 0;

-- Update the handle_new_user function to set rate_per_job for installers
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, name, company, phone, role, rate_per_job)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'name', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'company', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'phone', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'role', 'agent'),
    CASE 
      WHEN COALESCE(NEW.raw_user_meta_data ->> 'role', 'agent') = 'installer' THEN 0
      ELSE NULL
    END
  );
  RETURN NEW;
END;
$$;