-- Fix notification system for installer tier-based notifications

-- First, ensure the trigger is properly attached to available_jobs table
DROP TRIGGER IF EXISTS notify_premium_installers_immediately_trigger ON public.available_jobs;

-- Create the trigger properly
CREATE TRIGGER notify_premium_installers_immediately_trigger
  AFTER INSERT ON public.available_jobs
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_premium_installers_immediately();

-- Ensure proper index for notifications performance
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(user_id, read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON public.notifications(created_at DESC);

-- Add trigger to enable realtime updates on notifications
ALTER TABLE public.notifications REPLICA IDENTITY FULL;