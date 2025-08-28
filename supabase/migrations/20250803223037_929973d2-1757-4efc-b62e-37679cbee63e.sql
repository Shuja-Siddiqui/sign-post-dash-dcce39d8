-- Fix notification trigger functions to handle job claiming properly

-- Drop all existing triggers that depend on the functions
DROP TRIGGER IF EXISTS notify_admins_on_job_created ON available_jobs;
DROP TRIGGER IF EXISTS notify_admins_on_job_claimed ON available_jobs;
DROP TRIGGER IF EXISTS notify_admins_on_job_status_change ON accepted_jobs;
DROP TRIGGER IF EXISTS notify_admins_on_job_event ON available_jobs;
DROP TRIGGER IF EXISTS notify_admins_on_accepted_job_event ON accepted_jobs;
DROP TRIGGER IF EXISTS notify_agent_on_job_event ON accepted_jobs;

-- Now drop the functions
DROP FUNCTION IF EXISTS public.notify_admins_job_event() CASCADE;
DROP FUNCTION IF EXISTS public.notify_agent_job_event() CASCADE;

-- Create improved notification function for admin events
CREATE OR REPLACE FUNCTION public.notify_admins_job_event()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  admin_user RECORD;
  notification_title TEXT;
  notification_message TEXT;
  event_type TEXT;
BEGIN
  -- Handle available_jobs events
  IF TG_TABLE_NAME = 'available_jobs' THEN
    IF TG_OP = 'INSERT' THEN
      event_type := 'job_created';
      notification_title := 'New Job Created';
      notification_message := 'Agent ' || NEW.agent_name || ' created a ' || NEW.sign_type || ' ' || NEW.order_type || ' job at ' || NEW.property_address;
    ELSIF TG_OP = 'UPDATE' AND OLD.status = 'available' AND NEW.status = 'claimed' THEN
      event_type := 'job_claimed';
      notification_title := 'Job Claimed';
      notification_message := 'A ' || NEW.sign_type || ' ' || NEW.order_type || ' job at ' || NEW.property_address || ' has been claimed';
    END IF;
    
    -- Notify all active admins except the agent who created the job
    IF event_type IS NOT NULL THEN
      FOR admin_user IN 
        SELECT user_id FROM public.profiles 
        WHERE role = 'admin' 
        AND is_active = true
        AND user_id != NEW.agent_id
      LOOP
        PERFORM public.create_notification(
          admin_user.user_id,
          event_type,
          notification_title,
          notification_message,
          jsonb_build_object(
            'job_id', NEW.id,
            'property_address', NEW.property_address,
            'sign_type', NEW.sign_type,
            'order_type', NEW.order_type,
            'agent_name', NEW.agent_name
          ),
          NEW.id,
          'job'
        );
      END LOOP;
    END IF;
  END IF;

  -- Handle accepted_jobs events
  IF TG_TABLE_NAME = 'accepted_jobs' THEN
    IF TG_OP = 'UPDATE' THEN
      IF OLD.status = 'pending' AND NEW.status = 'in_progress' THEN
        event_type := 'job_started';
        notification_title := 'Job Started';
        notification_message := 'Installer started a ' || NEW.sign_type || ' ' || NEW.order_type || ' job at ' || NEW.property_address;
      ELSIF OLD.status = 'in_progress' AND NEW.status = 'completed' THEN
        event_type := 'job_completed';
        notification_title := 'Job Completed';
        notification_message := 'Installer completed a ' || NEW.sign_type || ' ' || NEW.order_type || ' job at ' || NEW.property_address;
      END IF;
    END IF;

    -- Notify all active admins
    IF event_type IS NOT NULL THEN
      FOR admin_user IN 
        SELECT user_id FROM public.profiles 
        WHERE role = 'admin' 
        AND is_active = true
      LOOP
        PERFORM public.create_notification(
          admin_user.user_id,
          event_type,
          notification_title,
          notification_message,
          jsonb_build_object(
            'job_id', NEW.id,
            'property_address', NEW.property_address,
            'sign_type', NEW.sign_type,
            'order_type', NEW.order_type
          ),
          NEW.id,
          'job'
        );
      END LOOP;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Create improved notification function for agent events
CREATE OR REPLACE FUNCTION public.notify_agent_job_event()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  installer_name TEXT;
  agent_id UUID;
  notification_title TEXT;
  notification_message TEXT;
  event_type TEXT;
BEGIN
  -- Only handle accepted_jobs events
  IF TG_TABLE_NAME = 'accepted_jobs' THEN
    -- Get installer name
    SELECT name INTO installer_name 
    FROM public.profiles 
    WHERE user_id = NEW.user_id;
    
    -- Get agent_id from the related available_job
    IF NEW.available_job_id IS NOT NULL THEN
      SELECT aj.agent_id INTO agent_id 
      FROM public.available_jobs aj 
      WHERE aj.id = NEW.available_job_id;
    END IF;
    
    -- Determine event type and messages
    IF TG_OP = 'INSERT' THEN
      event_type := 'job_claimed';
      notification_title := 'Your Job Claimed';
      notification_message := 'Installer ' || COALESCE(installer_name, 'Unknown') || ' claimed your ' || NEW.sign_type || ' ' || NEW.order_type || ' job at ' || NEW.property_address;
    ELSIF TG_OP = 'UPDATE' THEN
      IF OLD.status = 'pending' AND NEW.status = 'in_progress' THEN
        event_type := 'job_started';
        notification_title := 'Your Job Started';
        notification_message := 'Installer ' || COALESCE(installer_name, 'Unknown') || ' started your ' || NEW.sign_type || ' ' || NEW.order_type || ' job at ' || NEW.property_address;
      ELSIF OLD.status = 'in_progress' AND NEW.status = 'completed' THEN
        event_type := 'job_completed';
        notification_title := 'Your Job Completed';
        notification_message := 'Installer ' || COALESCE(installer_name, 'Unknown') || ' completed your ' || NEW.sign_type || ' ' || NEW.order_type || ' job at ' || NEW.property_address;
      END IF;
    END IF;

    -- Send notification to agent if we have all required data
    IF agent_id IS NOT NULL AND event_type IS NOT NULL THEN
      PERFORM public.create_notification(
        agent_id,
        event_type,
        notification_title,
        notification_message,
        jsonb_build_object(
          'job_id', NEW.id,
          'installer_name', COALESCE(installer_name, 'Unknown'),
          'property_address', NEW.property_address,
          'sign_type', NEW.sign_type,
          'order_type', NEW.order_type,
          'payment_amount', NEW.payment_amount
        ),
        NEW.id,
        'job'
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Create triggers with proper timing
CREATE TRIGGER notify_admins_on_job_event
  AFTER INSERT OR UPDATE ON public.available_jobs
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_admins_job_event();

CREATE TRIGGER notify_admins_on_accepted_job_event
  AFTER UPDATE ON public.accepted_jobs
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_admins_job_event();

CREATE TRIGGER notify_agent_on_job_event
  AFTER INSERT OR UPDATE ON public.accepted_jobs
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_agent_job_event();