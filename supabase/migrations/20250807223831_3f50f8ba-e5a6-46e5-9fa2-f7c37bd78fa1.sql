-- Create a function for installers to manage their own territory assignments
CREATE OR REPLACE FUNCTION public.installer_assign_own_territory(
  p_territory_id uuid,
  p_is_primary boolean DEFAULT false
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  current_user_role text;
  assignment_id uuid;
  current_user_id uuid;
BEGIN
  -- Get the current user ID
  current_user_id := auth.uid();
  
  -- Check if user is authenticated
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User must be authenticated';
  END IF;
  
  -- Check if the current user is an installer
  SELECT role INTO current_user_role 
  FROM public.profiles 
  WHERE user_id = current_user_id;
  
  -- Only allow installers to use this function
  IF current_user_role != 'installer' THEN
    RAISE EXCEPTION 'Only installers can assign territories to themselves';
  END IF;
  
  -- Check if territory exists and is active
  IF NOT EXISTS (
    SELECT 1 FROM public.territories 
    WHERE id = p_territory_id AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Territory does not exist or is not active';
  END IF;
  
  -- Check if assignment already exists
  IF EXISTS (
    SELECT 1 FROM public.installer_territories 
    WHERE installer_id = current_user_id AND territory_id = p_territory_id
  ) THEN
    RAISE EXCEPTION 'Territory already assigned to installer';
  END IF;
  
  -- Insert the territory assignment for the current user only
  INSERT INTO public.installer_territories (installer_id, territory_id, is_primary)
  VALUES (current_user_id, p_territory_id, p_is_primary)
  RETURNING id INTO assignment_id;
  
  RETURN assignment_id;
END;
$$;

-- Create a function for installers to remove their own territory assignments
CREATE OR REPLACE FUNCTION public.installer_remove_own_territory(
  p_territory_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  current_user_role text;
  current_user_id uuid;
BEGIN
  -- Get the current user ID
  current_user_id := auth.uid();
  
  -- Check if user is authenticated
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User must be authenticated';
  END IF;
  
  -- Check if the current user is an installer
  SELECT role INTO current_user_role 
  FROM public.profiles 
  WHERE user_id = current_user_id;
  
  -- Only allow installers to use this function
  IF current_user_role != 'installer' THEN
    RAISE EXCEPTION 'Only installers can remove their own territory assignments';
  END IF;
  
  -- Remove the territory assignment for the current user only
  DELETE FROM public.installer_territories 
  WHERE installer_id = current_user_id AND territory_id = p_territory_id;
  
  RETURN FOUND;
END;
$$;

-- Create a function for installers to create/update their custom territory with specific zip codes
CREATE OR REPLACE FUNCTION public.installer_manage_custom_territory(
  p_county_fips text,
  p_zip_codes text[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  current_user_role text;
  current_user_id uuid;
  parent_territory_id uuid;
  custom_territory_id uuid;
  territory_name text;
  county_info record;
BEGIN
  -- Get the current user ID
  current_user_id := auth.uid();
  
  -- Check if user is authenticated
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'User must be authenticated';
  END IF;
  
  -- Check if the current user is an installer
  SELECT role INTO current_user_role 
  FROM public.profiles 
  WHERE user_id = current_user_id;
  
  -- Only allow installers to use this function
  IF current_user_role != 'installer' THEN
    RAISE EXCEPTION 'Only installers can manage their own territories';
  END IF;
  
  -- Get parent territory (county) information
  SELECT id, county_name, state_code INTO county_info
  FROM public.territories 
  WHERE county_fips = p_county_fips 
    AND territory_type = 'county' 
    AND is_active = true
  LIMIT 1;
  
  IF county_info.id IS NULL THEN
    RAISE EXCEPTION 'County territory not found or not active';
  END IF;
  
  parent_territory_id := county_info.id;
  territory_name := p_county_fips || '_installer_' || current_user_id;
  
  -- Check if custom territory already exists for this installer and county
  SELECT id INTO custom_territory_id
  FROM public.territories
  WHERE name = territory_name 
    AND territory_type = 'custom'
    AND county_fips = p_county_fips;
  
  IF custom_territory_id IS NOT NULL THEN
    -- Update existing custom territory
    UPDATE public.territories
    SET 
      zip_codes = p_zip_codes,
      updated_at = now()
    WHERE id = custom_territory_id;
  ELSE
    -- Create new custom territory
    INSERT INTO public.territories (
      name,
      territory_type,
      county_fips,
      county_name,
      state_code,
      zip_codes,
      parent_territory_id,
      is_active
    ) VALUES (
      territory_name,
      'custom',
      p_county_fips,
      county_info.county_name,
      county_info.state_code,
      p_zip_codes,
      parent_territory_id,
      true
    ) RETURNING id INTO custom_territory_id;
    
    -- Assign the new custom territory to the installer
    INSERT INTO public.installer_territories (installer_id, territory_id, is_primary)
    VALUES (current_user_id, custom_territory_id, false);
  END IF;
  
  RETURN custom_territory_id;
END;
$$;