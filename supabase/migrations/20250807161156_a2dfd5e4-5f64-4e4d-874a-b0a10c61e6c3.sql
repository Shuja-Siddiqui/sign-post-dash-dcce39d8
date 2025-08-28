-- Fix territories with NULL zip_codes by copying from the working county territories
UPDATE territories 
SET zip_codes = (
  SELECT zip_codes 
  FROM territories 
  WHERE name = 'Miami-Dade County, FL' 
  AND zip_codes IS NOT NULL
  LIMIT 1
)
WHERE name = 'Miami-Dade County County Territory' 
AND zip_codes IS NULL;

UPDATE territories 
SET zip_codes = (
  SELECT zip_codes 
  FROM territories 
  WHERE name = 'Mohave County, AZ' 
  AND zip_codes IS NOT NULL
  LIMIT 1
)
WHERE name = 'Mohave County County Territory' 
AND zip_codes IS NULL;

-- Update the can_installer_claim_job function to handle NULL cases properly
CREATE OR REPLACE FUNCTION public.can_installer_claim_job(installer_user_id uuid, job_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT EXISTS (
    SELECT 1 
    FROM public.available_jobs aj
    JOIN public.installer_territories it ON true
    JOIN public.territories t ON it.territory_id = t.id
    WHERE aj.id = job_id
      AND aj.status = 'available'
      AND it.installer_id = installer_user_id
      AND t.is_active = true
      -- Improved territory access check that handles NULL cases
      AND (
        -- If both arrays exist, check overlap
        (aj.territory_zip_codes IS NOT NULL AND t.zip_codes IS NOT NULL AND aj.territory_zip_codes && t.zip_codes)
        -- If job has no specific zip requirements, allow access
        OR aj.territory_zip_codes IS NULL
        -- If territory has no zip restrictions, allow access (this handles legacy cases)
        OR t.zip_codes IS NULL
        -- If arrays are empty, allow access
        OR (array_length(aj.territory_zip_codes, 1) IS NULL AND array_length(t.zip_codes, 1) IS NULL)
      )
  );
$$;