-- Fix notification system for installer tier-based notifications

-- First, ensure the trigger is properly attached to available_jobs table
DROP TRIGGER IF EXISTS notify_premium_installers_immediately_trigger ON public.available_jobs;

-- Create the trigger properly
CREATE TRIGGER notify_premium_installers_immediately_trigger
  AFTER INSERT ON public.available_jobs
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_premium_installers_immediately();

-- Update the edge function scheduler to create notifications for basic installers after 15 minutes
-- We need to also check that the notification function is working properly

-- Test that notifications table has proper RLS and indexes
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Ensure proper index for notifications performance
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(user_id, read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON public.notifications(created_at DESC);

-- Enable realtime for notifications table
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;

-- Add trigger to enable realtime updates on notifications
ALTER TABLE public.notifications REPLICA IDENTITY FULL;