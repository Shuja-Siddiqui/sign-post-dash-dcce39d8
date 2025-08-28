-- Enable required extensions for cron
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Set up cron job to run notification scheduler every 5 minutes
SELECT cron.schedule(
  'notification-scheduler',
  '*/5 * * * *', -- every 5 minutes
  $$
  SELECT
    net.http_post(
        url:='https://xzcyttshifqjpxigstxt.supabase.co/functions/v1/notification-scheduler',
        headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh6Y3l0dHNoaWZxanB4aWdzdHh0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTM0MDQ0NTAsImV4cCI6MjA2ODk4MDQ1MH0.Up6xdJmbbikY61ItSLi2sK799YdrJ_RRFPDYtcupTRg"}'::jsonb,
        body:=concat('{"scheduled_at": "', now(), '"}')::jsonb
    ) as request_id;
  $$
);