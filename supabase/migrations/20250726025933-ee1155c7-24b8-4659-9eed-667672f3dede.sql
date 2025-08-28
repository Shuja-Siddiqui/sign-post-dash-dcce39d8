-- Fix security warnings: Set search_path for functions
-- =====================================================

-- Update existing functions to include proper search_path
CREATE OR REPLACE FUNCTION public.assign_zip_to_quadrant(
  zip_lat NUMERIC,
  zip_lng NUMERIC,
  county_lat NUMERIC,
  county_lng NUMERIC
) RETURNS TEXT AS $$
BEGIN
  -- Simple quadrant assignment based on relative position to county center
  IF zip_lat > county_lat AND zip_lng > county_lng THEN
    RETURN 'NORTH';
  ELSIF zip_lat > county_lat AND zip_lng <= county_lng THEN
    RETURN 'EAST';
  ELSIF zip_lat <= county_lat AND zip_lng > county_lng THEN
    RETURN 'WEST';
  ELSIF zip_lat <= county_lat AND zip_lng <= county_lng THEN
    RETURN 'SOUTH';
  ELSE
    RETURN 'CENTER';
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

-- Update the handle_new_user function to set proper search_path
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER 
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, name, company, phone, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'name', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'company', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'phone', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'role', 'agent')
  );
  RETURN NEW;
END;
$$;