-- Create a security definer function to allow admins to assign territories to installers
CREATE OR REPLACE FUNCTION public.admin_assign_installer_territory(
  p_installer_id uuid,
  p_territory_id uuid,
  p_is_primary boolean DEFAULT false
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_user_role text;
  assignment_id uuid;
BEGIN
  -- Check if the current user is an admin
  SELECT role INTO current_user_role 
  FROM public.profiles 
  WHERE user_id = auth.uid();
  
  -- Only allow admins to use this function
  IF current_user_role != 'admin' THEN
    RAISE EXCEPTION 'Only admins can assign territories to installers';
  END IF;
  
  -- Insert the territory assignment
  INSERT INTO public.installer_territories (installer_id, territory_id, is_primary)
  VALUES (p_installer_id, p_territory_id, p_is_primary)
  RETURNING id INTO assignment_id;
  
  RETURN assignment_id;
END;
$$;

-- Also create a function to remove territory assignments
CREATE OR REPLACE FUNCTION public.admin_remove_installer_territory(
  p_installer_id uuid,
  p_territory_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_user_role text;
BEGIN
  -- Check if the current user is an admin
  SELECT role INTO current_user_role 
  FROM public.profiles 
  WHERE user_id = auth.uid();
  
  -- Only allow admins to use this function
  IF current_user_role != 'admin' THEN
    RAISE EXCEPTION 'Only admins can remove territory assignments';
  END IF;
  
  -- Remove the territory assignment
  DELETE FROM public.installer_territories 
  WHERE installer_id = p_installer_id AND territory_id = p_territory_id;
  
  RETURN FOUND;
END;
$$;