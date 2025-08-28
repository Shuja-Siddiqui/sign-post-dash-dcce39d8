-- Create trigger function for immediate premium installer notifications
CREATE OR REPLACE FUNCTION public.notify_premium_installers_immediately()
RETURNS TRIGGER AS $$
DECLARE
  installer_record RECORD;
  has_territory_access BOOLEAN;
BEGIN
  -- Only process available jobs
  IF NEW.status != 'available' THEN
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for immediate premium notifications
CREATE TRIGGER notify_premium_installers_on_job_created
  AFTER INSERT ON public.available_jobs
  FOR EACH ROW 
  EXECUTE FUNCTION public.notify_premium_installers_immediately();

-- Update the notification scheduler to skip jobs that already have immediate notifications for premium users
-- This prevents duplicate notifications while keeping the 30-minute delay for basic users