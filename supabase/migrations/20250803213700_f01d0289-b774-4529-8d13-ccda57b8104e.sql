-- Create notifications table
CREATE TABLE public.notifications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  data JSONB DEFAULT '{}',
  read BOOLEAN NOT NULL DEFAULT false,
  reference_id UUID,
  reference_type TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Create policies for notifications
CREATE POLICY "Users can view their own notifications" 
ON public.notifications 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "System can insert notifications" 
ON public.notifications 
FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Users can update their own notifications" 
ON public.notifications 
FOR UPDATE 
USING (auth.uid() = user_id);

-- Create function to create notifications
CREATE OR REPLACE FUNCTION public.create_notification(
  p_user_id UUID,
  p_type TEXT,
  p_title TEXT,
  p_message TEXT,
  p_data JSONB DEFAULT '{}',
  p_reference_id UUID DEFAULT NULL,
  p_reference_type TEXT DEFAULT NULL
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  notification_id UUID;
BEGIN
  INSERT INTO public.notifications (
    user_id, type, title, message, data, reference_id, reference_type
  ) VALUES (
    p_user_id, p_type, p_title, p_message, p_data, p_reference_id, p_reference_type
  ) RETURNING id INTO notification_id;
  
  RETURN notification_id;
END;
$$;

-- Create function to notify admins about job events
CREATE OR REPLACE FUNCTION public.notify_admins_job_event()
RETURNS TRIGGER AS $$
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create function to notify agents about their job events
CREATE OR REPLACE FUNCTION public.notify_agent_job_event()
RETURNS TRIGGER AS $$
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create triggers for job notifications
CREATE TRIGGER notify_admins_on_job_created
  AFTER INSERT ON public.available_jobs
  FOR EACH ROW EXECUTE FUNCTION public.notify_admins_job_event();

CREATE TRIGGER notify_admins_on_job_claimed
  AFTER UPDATE ON public.available_jobs
  FOR EACH ROW EXECUTE FUNCTION public.notify_admins_job_event();

CREATE TRIGGER notify_admins_on_job_status_change
  AFTER UPDATE ON public.accepted_jobs
  FOR EACH ROW EXECUTE FUNCTION public.notify_admins_job_event();

CREATE TRIGGER notify_agent_on_job_claimed
  AFTER INSERT ON public.accepted_jobs
  FOR EACH ROW EXECUTE FUNCTION public.notify_agent_job_event();

CREATE TRIGGER notify_agent_on_job_status_change
  AFTER UPDATE ON public.accepted_jobs
  FOR EACH ROW EXECUTE FUNCTION public.notify_agent_job_event();

-- Create function to get user notifications with unread count
CREATE OR REPLACE FUNCTION public.get_user_notifications(p_user_id UUID, p_limit INTEGER DEFAULT 20)
RETURNS TABLE(
  id UUID,
  type TEXT,
  title TEXT,
  message TEXT,
  data JSONB,
  read BOOLEAN,
  reference_id UUID,
  reference_type TEXT,
  created_at TIMESTAMP WITH TIME ZONE,
  unread_count BIGINT
) 
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  WITH user_notifications AS (
    SELECT n.id, n.type, n.title, n.message, n.data, n.read, 
           n.reference_id, n.reference_type, n.created_at
    FROM public.notifications n
    WHERE n.user_id = p_user_id
    ORDER BY n.created_at DESC
    LIMIT p_limit
  ),
  unread_count AS (
    SELECT COUNT(*) as count
    FROM public.notifications n
    WHERE n.user_id = p_user_id AND n.read = false
  )
  SELECT un.*, uc.count as unread_count
  FROM user_notifications un
  CROSS JOIN unread_count uc;
$$;

-- Create function to mark notification as read
CREATE OR REPLACE FUNCTION public.mark_notification_read(p_notification_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  UPDATE public.notifications 
  SET read = true, updated_at = now()
  WHERE id = p_notification_id AND user_id = p_user_id;
  
  RETURN FOUND;
END;
$$;

-- Create function to mark all notifications as read
CREATE OR REPLACE FUNCTION public.mark_all_notifications_read(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  UPDATE public.notifications 
  SET read = true, updated_at = now()
  WHERE user_id = p_user_id AND read = false;
  
  RETURN FOUND;
END;
$$;