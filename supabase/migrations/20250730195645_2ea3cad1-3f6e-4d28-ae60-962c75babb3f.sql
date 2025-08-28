-- Fix the search path security warning
CREATE OR REPLACE FUNCTION public.is_installer()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE user_id = auth.uid() 
    AND role = 'installer'
  );
$$;