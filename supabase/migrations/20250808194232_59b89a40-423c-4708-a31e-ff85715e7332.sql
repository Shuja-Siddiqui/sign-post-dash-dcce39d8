-- Update the database trigger to exclude test data from immediate notifications
CREATE OR REPLACE FUNCTION public.notify_premium_installers_immediately()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
DECLARE
  installer_record RECORD;
  has_territory_access BOOLEAN;
BEGIN
  -- Only process available jobs that are not test data
  IF NEW.status != 'available' THEN
    RETURN NEW;
  END IF;

  -- Skip test data (prevent test notifications)
  IF NEW.property_address ILIKE '%test%' OR NEW.agent_name ILIKE '%test%' THEN
    RETURN NEW;
  END IF;

  -- Get all premium installers
  FOR installer_record IN 
    SELECT user_id, name, tier
    FROM public.profiles 
    WHERE role = 'installer' 
      AND tier = 'premium' 
      AND is_active = true
  LOOP
    -- Check if installer has territory access to this job
    SELECT public.can_installer_claim_job(installer_record.user_id, NEW.id) INTO has_territory_access;
    
    -- Skip if no territory access
    IF NOT has_territory_access THEN
      CONTINUE;
    END IF;

    -- Check if notification already exists for this installer and job
    IF EXISTS (
      SELECT 1 FROM public.notifications 
      WHERE user_id = installer_record.user_id 
        AND type = 'job_opportunity' 
        AND reference_id = NEW.id
    ) THEN
      CONTINUE;
    END IF;

    -- Create immediate notification for premium installer
    PERFORM public.create_notification(
      installer_record.user_id,
      'job_opportunity',
      'New Job Opportunity (Premium)',
      'PRIORITY: ' || NEW.sign_type || ' ' || NEW.order_type || ' job available at ' || NEW.property_address || ' - $' || NEW.payment_amount,
      jsonb_build_object(
        'job_id', NEW.id,
        'property_address', NEW.property_address,
        'sign_type', NEW.sign_type,
        'order_type', NEW.order_type,
        'payment_amount', NEW.payment_amount,
        'priority', NEW.priority,
        'deadline', NEW.deadline,
        'is_premium', true,
        'installer_tier', installer_record.tier,
        'notification_type', 'immediate'
      ),
      NEW.id,
      'job'
    );

    -- Log the immediate notification creation
    RAISE LOG 'Created IMMEDIATE notification for premium installer % for job %', installer_record.name, NEW.id;
  END LOOP;

  RETURN NEW;
END;
$function$;