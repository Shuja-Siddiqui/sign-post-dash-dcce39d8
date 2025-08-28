-- Fix security issues from the linter warnings

-- Enable RLS on tables that have policies but RLS is disabled
ALTER TABLE public.accepted_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.available_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.installation_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.installer_territories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.territories ENABLE ROW LEVEL SECURITY;

-- Set search_path for functions to fix function security warnings
CREATE OR REPLACE FUNCTION public.sync_job_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Update the available_jobs status when accepted_jobs status changes
  IF NEW.available_job_id IS NOT NULL THEN
    UPDATE available_jobs 
    SET status = CASE 
      WHEN NEW.status = 'completed' THEN 'completed'
      WHEN NEW.status = 'in_progress' THEN 'in_progress'
      WHEN NEW.status = 'scheduled' THEN 'claimed'
      WHEN NEW.status = 'pending' THEN 'claimed'
      ELSE 'claimed'
    END,
    updated_at = now()
    WHERE id = NEW.available_job_id;
  END IF;
  
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.notify_admins_job_event()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  admin_user RECORD;
  job_data RECORD;
  notification_title TEXT;
  notification_message TEXT;
  event_type TEXT;
BEGIN
  -- Get job details for context
  IF TG_TABLE_NAME = 'available_jobs' THEN
    SELECT * INTO job_data FROM public.available_jobs WHERE id = NEW.id;
    
    IF TG_OP = 'INSERT' THEN
      event_type := 'job_created';
      notification_title := 'New Job Created';
      notification_message := 'Agent ' || job_data.agent_name || ' created a ' || job_data.sign_type || ' ' || job_data.order_type || ' job at ' || job_data.property_address;
    ELSIF OLD.status = 'available' AND NEW.status = 'claimed' THEN
      event_type := 'job_claimed';
      notification_title := 'Job Claimed';
      notification_message := 'A ' || job_data.sign_type || ' ' || job_data.order_type || ' job at ' || job_data.property_address || ' has been claimed';
    END IF;
  ELSIF TG_TABLE_NAME = 'accepted_jobs' THEN
    SELECT * INTO job_data FROM public.accepted_jobs WHERE id = NEW.id;
    
    IF OLD.status = 'pending' AND NEW.status = 'in_progress' THEN
      event_type := 'job_started';
      notification_title := 'Job Started';
      notification_message := 'Installer started a ' || job_data.sign_type || ' ' || job_data.order_type || ' job at ' || job_data.property_address;
    ELSIF OLD.status = 'in_progress' AND NEW.status = 'completed' THEN
      event_type := 'job_completed';
      notification_title := 'Job Completed';
      notification_message := 'Installer completed a ' || job_data.sign_type || ' ' || job_data.order_type || ' job at ' || job_data.property_address;
    END IF;
  END IF;

  -- Notify all admins except the one who created the job (if applicable)
  FOR admin_user IN 
    SELECT user_id FROM public.profiles 
    WHERE role = 'admin' 
    AND is_active = true
    AND (TG_TABLE_NAME != 'available_jobs' OR user_id != job_data.agent_id)
  LOOP
    PERFORM public.create_notification(
      admin_user.user_id,
      event_type,
      notification_title,
      notification_message,
      jsonb_build_object(
        'job_id', job_data.id,
        'property_address', job_data.property_address,
        'sign_type', job_data.sign_type,
        'order_type', job_data.order_type
      ),
      job_data.id,
      'job'
    );
  END LOOP;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.notify_agent_job_event()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  job_data RECORD;
  installer_name TEXT;
  notification_title TEXT;
  notification_message TEXT;
  event_type TEXT;
BEGIN
  SELECT * INTO job_data FROM public.accepted_jobs WHERE id = NEW.id;
  
  -- Get installer name
  SELECT name INTO installer_name FROM public.profiles WHERE user_id = NEW.user_id;
  
  IF OLD.status = 'pending' AND NEW.status = 'in_progress' THEN
    event_type := 'job_started';
    notification_title := 'Your Job Started';
    notification_message := 'Installer ' || installer_name || ' started your ' || job_data.sign_type || ' ' || job_data.order_type || ' job at ' || job_data.property_address;
  ELSIF OLD.status = 'in_progress' AND NEW.status = 'completed' THEN
    event_type := 'job_completed';
    notification_title := 'Your Job Completed';
    notification_message := 'Installer ' || installer_name || ' completed your ' || job_data.sign_type || ' ' || job_data.order_type || ' job at ' || job_data.property_address;
  ELSIF TG_OP = 'INSERT' THEN
    event_type := 'job_claimed';
    notification_title := 'Your Job Claimed';
    notification_message := 'Installer ' || installer_name || ' claimed your ' || job_data.sign_type || ' ' || job_data.order_type || ' job at ' || job_data.property_address;
  END IF;

  -- Get agent_id from available_jobs
  DECLARE
    agent_id UUID;
  BEGIN
    SELECT aj.agent_id INTO agent_id 
    FROM public.available_jobs aj 
    WHERE aj.id = job_data.available_job_id;
    
    IF agent_id IS NOT NULL THEN
      PERFORM public.create_notification(
        agent_id,
        event_type,
        notification_title,
        notification_message,
        jsonb_build_object(
          'job_id', job_data.id,
          'installer_name', installer_name,
          'property_address', job_data.property_address,
          'sign_type', job_data.sign_type,
          'order_type', job_data.order_type
        ),
        job_data.id,
        'job'
      );
    END IF;
  END;

  RETURN NEW;
END;
$function$;