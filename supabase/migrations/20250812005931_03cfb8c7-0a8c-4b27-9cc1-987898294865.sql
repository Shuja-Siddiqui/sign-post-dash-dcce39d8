-- Fix notification timing: Premium immediate, Basic after 15 minutes

-- Update the get_installer_available_jobs function to use 15 minutes instead of 30 minutes for basic installers
DROP FUNCTION IF EXISTS public.get_installer_available_jobs(uuid, integer);

CREATE OR REPLACE FUNCTION public.get_installer_available_jobs(installer_user_id uuid, min_payment integer DEFAULT 0)
 RETURNS TABLE(id uuid, property_address text, estimated_time integer, payment_amount integer, priority text, sign_type text, coordinates jsonb, agent_name text, agent_company text, deadline timestamp with time zone, order_type text, special_instructions text, number_of_posts integer, sign_placements jsonb, territory_zip_codes text[], created_at timestamp with time zone, updated_at timestamp with time zone, riders jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT 
    aj.id,
    aj.property_address,
    aj.estimated_time,
    aj.payment_amount,
    aj.priority,
    aj.sign_type,
    aj.coordinates,
    aj.agent_name,
    aj.agent_company,
    aj.deadline,
    aj.order_type,
    aj.special_instructions,
    aj.number_of_posts,
    aj.sign_placements,
    aj.territory_zip_codes,
    aj.created_at,
    aj.updated_at,
    aj.riders
  FROM public.available_jobs aj
  JOIN public.profiles p ON p.user_id = installer_user_id
  WHERE aj.status = 'available'
    AND aj.payment_amount >= min_payment
    -- Updated timing: Premium installers get immediate access, basic installers wait 15 minutes
    AND (
      p.tier = 'premium' 
      OR (p.tier = 'basic' AND aj.created_at <= NOW() - INTERVAL '15 minutes')
      OR p.tier IS NULL -- fallback for installers without tier set
    )
    -- Only show jobs where installer has territory access
    AND EXISTS (
      SELECT 1 
      FROM public.installer_territories it
      JOIN public.territories t ON it.territory_id = t.id
      WHERE it.installer_id = installer_user_id
        AND t.is_active = true
        -- Check if any of the job's territory zip codes match installer's territory zip codes
        AND (
          aj.territory_zip_codes && t.zip_codes  -- Array overlap operator
          OR aj.territory_zip_codes IS NULL      -- Allow jobs without specific zip code requirements
          OR t.zip_codes IS NULL                 -- Allow territories without specific zip codes
        )
    )
  ORDER BY aj.created_at DESC;
$function$;